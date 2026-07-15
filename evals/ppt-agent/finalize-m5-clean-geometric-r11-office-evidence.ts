import { createHash } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const pack = path.join(root, '.artifacts', 'm5-clean-geometric-r11-r5');
const priorPack = path.join(root, '.artifacts', 'm5-clean-geometric-r11-r4');
const manifestFile = path.join(pack, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
const files = Array.from({ length: 10 }, (_, index) => {
  const slide = index + 1; const file = path.join(pack, 'office-png', `slide-${slide}.png`);
  return { slide, name: path.basename(file), bytes: statSync(file).size, sha256: createHash('sha256').update(readFileSync(file)).digest('hex') };
});
const priorFiles = Array.from({ length: 10 }, (_, index) => {
  const slide = index + 1; const file = path.join(priorPack, 'office-png', `slide-${slide}.png`);
  return { slide, sha256: createHash('sha256').update(readFileSync(file)).digest('hex') };
});
const unchangedFromR4 = files.map((file, index) => file.sha256 === priorFiles[index]!.sha256);
if (!unchangedFromR4.every(Boolean)) throw new Error('R11-R5 Office output diverged from Human-approved R11-R4');
manifest.officeRenderer = { status: 'passed-local-powerpoint-com', renderer: 'PowerPoint COM read-only PNG export', width: 1920, height: 1080, files };
manifest.officeRenderer.regression = { baseline: 'm5-clean-geometric-r11-r4', allTenHashesMatch: true };
manifest.frozenAccepted.officeHashMatch = {
  opener: files[1].sha256 === manifest.frozenAccepted.opener.officePng,
  comparison: files[5].sha256 === manifest.frozenAccepted.comparison.officePng,
  capabilityMatrix: files[7].sha256 === manifest.frozenAccepted.capabilityMatrix.officePng,
};
if (!Object.values(manifest.frozenAccepted.officeHashMatch).every(Boolean)) throw new Error('an accepted R10 Office page changed during R11');
writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
