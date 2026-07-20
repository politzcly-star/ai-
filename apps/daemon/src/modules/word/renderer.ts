import JSZip from 'jszip';
import {
  WORD_DOCUMENT_ARTIFACT_NAME,
  WORD_PREVIEW_ARTIFACT_NAME,
  type WordArtifacts,
  type WordRequest,
} from './definition.js';

type WordContent = {
  title: string;
  summary: string;
  sections: Array<{ title: string; body: string }>;
};

function escapeXml(value: string): string {
  // XML 1.0 prohibits control characters and lone UTF-16 surrogates. Strip
  // them before escaping so a hostile requirement cannot become a fake-valid
  // DOCX ZIP with malformed document.xml.
  const xmlSafe = Array.from(value).filter((character) => {
    const codePoint = character.codePointAt(0)!;
    return codePoint === 0x9 || codePoint === 0xA || codePoint === 0xD
      || (codePoint >= 0x20 && codePoint <= 0xD7FF)
      || (codePoint >= 0xE000 && codePoint <= 0xFFFD)
      || (codePoint >= 0x10000 && codePoint <= 0x10FFFF);
  }).join('');
  return xmlSafe.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;',
  })[character] ?? character);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  })[character] ?? character);
}

function makeContent(request: WordRequest): WordContent {
  const title = request.projectName.trim() || 'Untitled document';
  const summary = request.requirement.trim() || 'A concise document prepared from the project requirement.';
  return {
    title,
    summary,
    sections: [
      { title: 'Overview', body: summary },
      { title: 'Key points', body: 'Clarify the intended audience, the expected outcome, and the next action.' },
    ],
  };
}

function paragraph(text: string, style?: string): string {
  const styleXml = style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : '';
  return `<w:p>${styleXml}<w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

export async function renderWordArtifacts(request: WordRequest): Promise<WordArtifacts> {
  const content = makeContent(request);
  const body = [
    paragraph(content.title, 'Title'),
    paragraph(`Summary: ${content.summary}`),
    ...content.sections.flatMap((section) => [paragraph(section.title, 'Heading1'), paragraph(section.body)]),
  ].join('');
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(content.title)}</dc:title><dc:creator>Taolong AI</dc:creator></cp:coreProperties>`);
  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`);
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`);
  const document = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const preview = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(content.title)}</title><style>body{margin:0;background:#f5f6f8;color:#1d2433;font:16px/1.65 Inter,system-ui,sans-serif}.page{box-sizing:border-box;max-width:820px;min-height:100vh;margin:auto;padding:72px 64px;background:#fff;box-shadow:0 1px 10px #18233b12}h1{font-size:32px;line-height:1.25;margin:0 0 24px}h2{font-size:20px;margin:34px 0 8px}.summary{padding:16px 18px;background:#f1f5ff;border-left:4px solid #4f6ff0;border-radius:4px}p{margin:0 0 14px}@media(max-width:500px){.page{padding:34px 22px}h1{font-size:27px}}</style></head><body><main class="page" data-word-preview><h1>${escapeHtml(content.title)}</h1><p class="summary"><strong>Summary.</strong> ${escapeHtml(content.summary)}</p>${content.sections.map((section) => `<section><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p></section>`).join('')}</main></body></html>`;
  return {
    document: { name: WORD_DOCUMENT_ARTIFACT_NAME, content: document },
    preview: { name: WORD_PREVIEW_ARTIFACT_NAME, content: preview },
  };
}
