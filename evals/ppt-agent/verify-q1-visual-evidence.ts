import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { readPngProof, sha256File } from './q1/visual-evidence.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const baselineDir = path.join(here, '.artifacts', 'q1', 'Q1-FIXTURE-v1', 'baseline');
const proofPath = path.join(baselineDir, 'visual-evidence', 'png-proof.json');

interface ProofRecord {
  pageId: string;
  kind: 'first' | 'second';
  sourceFile: string;
  sourceSha256: string;
  pngFile: string;
  png: { width: number; height: number; bytes: number; sha256: string };
}

interface PngProofDocument {
  generatedAt: string;
  viewport: { width: number; height: number; deviceScaleFactor: number };
  server: { scheme: string; host: string; temporary: boolean; externalNetworkBlocked: boolean };
  captureProtocol: { directProxyDisabled: boolean; temporaryProfile: boolean; command: string[] };
  records: ProofRecord[];
  reconciliationKey: string;
}

function insideBaseline(relativeFile: string): string {
  const target = path.resolve(baselineDir, relativeFile);
  if (!target.startsWith(`${baselineDir}${path.sep}`)) throw new Error(`proof path escapes baseline directory: ${relativeFile}`);
  return target;
}

function main(): void {
  const proof = JSON.parse(readFileSync(proofPath, 'utf8')) as PngProofDocument;
  if (!Number.isFinite(Date.parse(proof.generatedAt))) throw new Error('proof has no valid generatedAt timestamp');
  if (proof.viewport.width !== 1920 || proof.viewport.height !== 1080 || proof.viewport.deviceScaleFactor !== 1) throw new Error('proof viewport is not 1920x1080 at scale 1');
  if (proof.server.scheme !== 'http' || proof.server.host !== '127.0.0.1' || !proof.server.temporary || !proof.server.externalNetworkBlocked) throw new Error('proof does not declare the loopback-only server contract');
  if (!proof.captureProtocol?.directProxyDisabled || !proof.captureProtocol.temporaryProfile) throw new Error('proof does not declare direct proxy disable and a temporary profile');
  for (const expected of ['--proxy-server=direct://', '--proxy-bypass-list=*', '--host-resolver-rules=MAP * 0.0.0.0, EXCLUDE 127.0.0.1']) {
    if (!proof.captureProtocol.command.includes(expected)) throw new Error(`proof command is missing ${expected}`);
  }
  if (!proof.reconciliationKey || !existsSync(insideBaseline(proof.reconciliationKey))) throw new Error('proof has no existing root-level reconciliationKey');
  if (proof.records.length !== 100) throw new Error(`proof must contain 100 capture records, got ${proof.records.length}`);

  const byKind = { first: 0, second: 0 };
  const seen = new Set<string>();
  for (const record of proof.records) {
    if (record.kind !== 'first' && record.kind !== 'second') throw new Error(`invalid capture kind for ${record.pageId}`);
    if (!/^[A-Z]\d{2}-\d{2}$/.test(record.pageId) || seen.has(`${record.pageId}:${record.kind}`)) throw new Error(`duplicate or invalid capture record: ${record.pageId}:${record.kind}`);
    seen.add(`${record.pageId}:${record.kind}`); byKind[record.kind] += 1;
    if (sha256File(insideBaseline(record.sourceFile)) !== record.sourceSha256) throw new Error(`source hash mismatch: ${record.sourceFile}`);
    const actualPng = readPngProof(insideBaseline(record.pngFile));
    if (actualPng.width !== record.png.width || actualPng.height !== record.png.height || actualPng.bytes !== record.png.bytes || actualPng.sha256 !== record.png.sha256) throw new Error(`PNG proof mismatch: ${record.pngFile}`);
  }
  if (byKind.first !== 50 || byKind.second !== 50 || seen.size !== 100) throw new Error(`capture distribution must be 50/50 unique, got first=${byKind.first} second=${byKind.second} unique=${seen.size}`);
  console.log(JSON.stringify({
    proofPath: path.relative(here, proofPath).replace(/\\/g, '/'),
    generatedAt: proof.generatedAt,
    verifiedRecords: proof.records.length,
    verifiedSources: proof.records.length,
    verifiedPngs: proof.records.length,
    viewport: proof.viewport,
    kinds: byKind,
    reconciliationKey: proof.reconciliationKey,
  }, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
