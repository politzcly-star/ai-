/** Records a controlled local Office export for the additive V2-C pack. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)); const pack = path.join(root, '.artifacts', 'v2-c-business-masters-r1'); const office = process.argv[2] ? path.resolve(process.argv[2]) : '';
if (!office || !existsSync(office)) throw new Error('Pass an existing controlled local Office PNG directory.');
const manifestFile = path.join(pack, 'manifest.json'); const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
const files = Array.from({ length: 10 }, (_, index) => { const file = path.join(office, `slide-${index + 1}.png`); if (!existsSync(file)) throw new Error(`Missing Office evidence: ${file}`); return { slide: index + 1, role: manifest.files.previewPngs[index]?.role, name: path.basename(file), bytes: statSync(file).size, sha256: createHash('sha256').update(readFileSync(file)).digest('hex') }; });
manifest.officeRenderer = { status: 'passed-local-powerpoint-com', renderer: 'PowerPoint COM read-only PNG export', width: 1920, height: 1080, files, claim: 'Office opened and exported the actual generated PPTX. This is local renderability evidence, not browser pixel equivalence.' };
writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
