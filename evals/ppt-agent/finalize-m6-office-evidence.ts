/** Finalize additive M6 evidence after the local PowerPoint COM export. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const evidence = path.join(root, '.artifacts', 'm6-production-integration-r12');
const manifestPath = path.join(evidence, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
  milestone: string;
  decks: Array<{ style: string; officeRenderer: unknown }>;
};

if (manifest.milestone !== 'm6-production-integration-r12') {
  throw new Error(`Refusing to finalize unexpected milestone: ${manifest.milestone}`);
}

const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
for (const deck of manifest.decks) {
  if (!['clean-geometric', 'executive-editorial'].includes(deck.style)) {
    throw new Error(`Unexpected style in M6 evidence: ${deck.style}`);
  }
  const office = path.join(evidence, deck.style, 'office-png');
  const names = readdirSync(office)
    .filter(name => /^slide-(?:[1-9]|10)\.png$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  if (names.length !== 10) throw new Error(`${deck.style}: expected 10 Office PNGs, received ${names.length}`);
  const files = names.map((name, index) => {
    const file = path.join(office, name);
    const png = readFileSync(file);
    if (png.subarray(1, 4).toString('ascii') !== 'PNG') throw new Error(`${name}: invalid PNG signature`);
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    if (width !== 1920 || height !== 1080) throw new Error(`${name}: expected 1920x1080, received ${width}x${height}`);
    return { slide: index + 1, name, bytes: statSync(file).size, width, height, sha256: sha256(file) };
  });
  deck.officeRenderer = {
    status: 'passed-local-powerpoint-export',
    application: 'Microsoft PowerPoint COM',
    slideCount: files.length,
    width: 1920,
    height: 1080,
    cleanup: true,
    outputProfileOrLog: false,
    files,
  };
}

writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
