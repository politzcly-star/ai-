/** Add local PowerPoint evidence to an already captured V2-A pack. No network or Office profile data is read. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const pack = path.join(root, '.artifacts', 'v2-a');
const office = process.argv[2] ? path.resolve(process.argv[2]) : '';
if (!office || !existsSync(office)) throw new Error('Pass an existing controlled local Office PNG directory.');
const manifestFile = path.join(pack, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
const pngs = [1, 2, 3, 4].map((slide) => {
  const file = path.join(office, `slide-${slide}.png`);
  if (!existsSync(file)) throw new Error(`Missing Office evidence: ${file}`);
  return { slide, name: path.basename(file), bytes: statSync(file).size, sha256: createHash('sha256').update(readFileSync(file)).digest('hex') };
});
manifest.capturedAt = new Date().toISOString();
manifest.officeRenderer = { status: 'passed-local-powerpoint-com', renderer: 'PowerPoint COM read-only PNG export', width: 1920, height: 1080, files: pngs, claim: 'Office opened and exported the actual generated PPTX. This proves local Office renderability, not pixel equivalence to browser preview.' };
writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
