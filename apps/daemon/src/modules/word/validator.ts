import JSZip from 'jszip';
import type { WordArtifacts } from './definition.js';

export type WordValidation = { ok: true } | { ok: false; reason: string };

export async function validateWordArtifacts(artifacts: WordArtifacts): Promise<WordValidation> {
  if (typeof artifacts.preview.content !== 'string' || !/^<!doctype html>/i.test(artifacts.preview.content.trim())) {
    return { ok: false, reason: 'preview is not a complete HTML document' };
  }
  if (!artifacts.preview.content.includes('data-word-preview')) return { ok: false, reason: 'preview is missing its document marker' };
  if (!Buffer.isBuffer(artifacts.document.content) || artifacts.document.content.length === 0) return { ok: false, reason: 'document is empty' };
  const zip = await JSZip.loadAsync(artifacts.document.content);
  const required = ['[Content_Types].xml', '_rels/.rels', 'word/document.xml'];
  if (required.some((name) => !zip.file(name))) return { ok: false, reason: 'document is missing required OOXML parts' };
  const [types, relationships, document] = await Promise.all(required.map((name) => zip.file(name)!.async('string')));
  if (!types.includes('wordprocessingml.document.main+xml')) return { ok: false, reason: 'document has an invalid content type' };
  if (!relationships.includes('/officeDocument/2006/relationships/officeDocument')) return { ok: false, reason: 'document has no office document relationship' };
  if (!document.includes('<w:document') || !document.includes('<w:body>')) return { ok: false, reason: 'document XML is invalid' };
  const headings = (document.match(/w:pStyle w:val="Heading1"/g) ?? []).length;
  return headings >= 2 ? { ok: true } : { ok: false, reason: 'document needs at least two body sections' };
}
