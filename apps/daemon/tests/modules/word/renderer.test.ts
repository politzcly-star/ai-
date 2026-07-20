import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { renderWordArtifacts } from '../../../src/modules/word/renderer.js';
import { validateWordArtifacts } from '../../../src/modules/word/validator.js';

describe('Word MVP renderer', () => {
  it('emits a valid DOCX and a self-contained HTML preview with required content', async () => {
    const artifacts = await renderWordArtifacts({
      projectId: 'word-test',
      projectName: 'Launch brief',
      requirement: 'Explain the launch objective and the owner actions.',
    });
    expect(await validateWordArtifacts(artifacts)).toEqual({ ok: true });
    expect(artifacts.preview.name).toBe('document.html');
    expect(artifacts.preview.content).toContain('data-word-preview');
    const zip = await JSZip.loadAsync(artifacts.document.content as Buffer);
    expect(zip.file('[Content_Types].xml')).not.toBeNull();
    expect(zip.file('_rels/.rels')).not.toBeNull();
    const documentXml = await zip.file('word/document.xml')!.async('string');
    expect(documentXml).toContain('Launch brief');
    expect(documentXml).toContain('Explain the launch objective');
    expect((documentXml.match(/Heading1/g) ?? [])).toHaveLength(2);
  });

  it('rejects an incomplete OOXML package', async () => {
    const artifacts = await renderWordArtifacts({ projectId: 'word-test', projectName: 'Test', requirement: 'Requirement' });
    const invalid = { ...artifacts, document: { ...artifacts.document, content: Buffer.from('not a zip') } };
    await expect(validateWordArtifacts(invalid)).rejects.toThrow();
  });

  it('removes XML 1.0-invalid user input before writing document.xml', async () => {
    const artifacts = await renderWordArtifacts({
      projectId: 'word-test', projectName: 'Safe\u0000 title\uD800', requirement: 'Keep\u0001 the valid text',
    });
    const zip = await JSZip.loadAsync(artifacts.document.content as Buffer);
    const documentXml = await zip.file('word/document.xml')!.async('string');
    expect(documentXml).toContain('Safe title');
    expect(documentXml).toContain('Keep the valid text');
    expect(documentXml).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF]/);
    expect(await validateWordArtifacts(artifacts)).toEqual({ ok: true });
  });
});
