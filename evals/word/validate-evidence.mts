import { readFile } from 'node:fs/promises';
import { validateWordArtifacts } from '../../apps/daemon/src/modules/word/validator.js';

const artifactPath = process.argv[2];
if (!artifactPath) throw new Error('usage: validate-evidence.mts <document.docx>');

const document = await readFile(artifactPath);
const preview = `${String.fromCharCode(60, 33)}doctype html><html><body><main data-word-preview></main></body></html>`;
const validation = await validateWordArtifacts({
  document: { name: 'document.docx', content: document },
  preview: { name: 'document.html', content: preview },
});
if (!validation.ok) throw new Error(`DOCX validation failed: ${validation.reason}`);

console.log(JSON.stringify({
  bytes: document.length,
  validation,
}));
