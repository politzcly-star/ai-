import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { BLIND_REVIEW_CONTRACT } from './contract.js';

export interface PngProof {
  width: number;
  height: number;
  bytes: number;
  sha256: string;
}

export interface ReviewPairInput {
  pageId: string;
  firstPath: string;
  secondPath: string;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const REVIEWER_FORBIDDEN_LABELS = /candidate|baseline|reference|version|model|round|old|new/i;

export const sha256File = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');

export function readPngProof(file: string): PngProof {
  const bytes = readFileSync(file);
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE) || bytes.subarray(12, 16).toString('ascii') !== 'IHDR') {
    throw new Error(`not a PNG: ${file}`);
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width !== 1920 || height !== 1080 || statSync(file).size < 1024) throw new Error(`PNG proof must be a non-empty 1920x1080 file: ${file}`);
  return { width, height, bytes: statSync(file).size, sha256: createHash('sha256').update(bytes).digest('hex') };
}

export function anonymousPairId(pageId: string): string {
  return `P-${createHash('sha256').update(`Q1-C:${pageId}`).digest('hex').slice(0, 12).toUpperCase()}`;
}

export function firstOnLeft(pageId: string): boolean {
  return Number.parseInt(createHash('sha256').update(`Q1-C:left:${pageId}`).digest('hex').slice(0, 2), 16) % 2 === 0;
}

/**
 * The public review directory deliberately contains only neutral pair IDs and
 * left/right filenames. The reconciliation key stays outside that directory
 * so a reviewer cannot infer which render is being evaluated.
 */
export function writeAnonymousComparisonPack(outputDir: string, pairs: readonly ReviewPairInput[]): { manifestPath: string; rubricPath: string; reconciliationKeyPath: string } {
  if (pairs.length !== 50) throw new Error(`Q1-C requires exactly 50 comparison pairs, got ${pairs.length}`);
  mkdirSync(outputDir, { recursive: true });
  const reviewPairs: Array<{ pairId: string; files: { left: string; right: string } }> = [];
  const reconciliation: Array<{ pairId: string; first: 'left' | 'right'; second: 'left' | 'right' }> = [];
  for (const pair of pairs) {
    const pairId = anonymousPairId(pair.pageId);
    const dir = path.join(outputDir, 'pairs', pairId);
    mkdirSync(dir, { recursive: true });
    const firstLeft = firstOnLeft(pair.pageId);
    copyFileSync(firstLeft ? pair.firstPath : pair.secondPath, path.join(dir, 'left.png'));
    copyFileSync(firstLeft ? pair.secondPath : pair.firstPath, path.join(dir, 'right.png'));
    reviewPairs.push({ pairId, files: { left: `pairs/${pairId}/left.png`, right: `pairs/${pairId}/right.png` } });
    reconciliation.push({ pairId, first: firstLeft ? 'left' : 'right', second: firstLeft ? 'right' : 'left' });
  }
  const manifest = {
    instruction: 'Review each left/right pair independently. Do not infer source, chronology, or implementation from filenames.',
    pairs: reviewPairs,
    response: { scoreRange: [1, 2, 3, 4, 5, 6, 7], choice: ['left-better', 'tie', 'right-better'], tieDefinition: BLIND_REVIEW_CONTRACT.forcedChoice.tieDefinition },
  };
  const rubric = {
    reviewers: '3+ non-implementer reviewers',
    dimensions: BLIND_REVIEW_CONTRACT.dimensions,
    scale: { 1: 'not presentation-ready', 4: 'adequate professional draft', 7: 'excellent formal-presentation quality' },
    collection: 'not collected by Q1-C',
  };
  const manifestText = JSON.stringify(manifest, null, 2);
  const rubricText = JSON.stringify(rubric, null, 2);
  if (REVIEWER_FORBIDDEN_LABELS.test(manifestText) || REVIEWER_FORBIDDEN_LABELS.test(rubricText)) throw new Error('reviewer package leaked a forbidden label');
  const manifestPath = path.join(outputDir, 'review-manifest.json');
  const rubricPath = path.join(outputDir, 'review-rubric.json');
  writeFileSync(manifestPath, manifestText);
  writeFileSync(rubricPath, rubricText);
  const reconciliationKeyPath = path.join(path.dirname(outputDir), 'internal-reconciliation-key.json');
  writeFileSync(reconciliationKeyPath, JSON.stringify({ handling: 'Do not share this file with reviewers.', pairs: reconciliation }, null, 2));
  return { manifestPath, rubricPath, reconciliationKeyPath };
}

export function assertReviewerPackageIsAnonymous(outputDir: string): void {
  for (const file of ['review-manifest.json', 'review-rubric.json']) {
    const content = readFileSync(path.join(outputDir, file), 'utf8');
    if (REVIEWER_FORBIDDEN_LABELS.test(content)) throw new Error(`forbidden label in reviewer package: ${file}`);
  }
  const pairsDir = path.join(outputDir, 'pairs');
  if (!existsSync(pairsDir)) throw new Error('reviewer package is missing pairs');
}
