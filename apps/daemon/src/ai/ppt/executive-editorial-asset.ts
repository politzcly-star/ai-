import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const expectedHash = 'c28625a7183724ed5320ab03d2cca7b6b6b72ce9cbb217fdf5963cddd5e83533';
const here = path.dirname(fileURLToPath(import.meta.url));
export const EXECUTIVE_EDITORIAL_HERO_ASSET = path.resolve(here, '../../../../../evals/ppt-agent/fixtures/v2-a/assets/hero-architectural-facade.jpg');

export function executiveEditorialHeroPhotoDataUri(): string {
  if (!existsSync(EXECUTIVE_EDITORIAL_HERO_ASSET)) throw new Error('V2-A hero fixture asset is missing');
  const bytes = readFileSync(EXECUTIVE_EDITORIAL_HERO_ASSET);
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== expectedHash) throw new Error('V2-A hero fixture asset hash mismatch');
  return `data:image/jpeg;base64,${bytes.toString('base64')}`;
}
