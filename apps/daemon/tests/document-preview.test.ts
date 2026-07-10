import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import { buildDocumentPreview } from '../src/document-preview.js';

async function zipBuffer(entries: Record<string, string>): Promise<Buffer> {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(entries)) {
    zip.file(name, content);
  }
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('buildDocumentPreview', () => {
  it('extracts readable text from a docx document', async () => {
    const buffer = await zipBuffer({
      'word/document.xml': `
        <?xml version="1.0" encoding="UTF-8"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p><w:r><w:t>Hello</w:t></w:r><w:r><w:t>document</w:t></w:r></w:p>
            <w:p><w:r><w:t>Second paragraph</w:t></w:r></w:p>
          </w:body>
        </w:document>
      `,
    });

    await expect(buildDocumentPreview({ name: 'sample.docx', buffer })).resolves.toEqual({
      kind: 'document',
      title: 'sample.docx',
      sections: [
        {
          title: 'Document',
          lines: ['Hello document', 'Second paragraph'],
        },
      ],
    });
  });

  it('extracts readable text from pptx slides', async () => {
    const buffer = await zipBuffer({
      'ppt/slides/slide2.xml': `
        <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
          xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
          <a:t>Second slide</a:t>
        </p:sld>
      `,
      'ppt/slides/slide1.xml': `
        <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
          xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
          <a:t>Title slide</a:t><a:t>Subtitle</a:t>
        </p:sld>
      `,
    });

    await expect(buildDocumentPreview({ name: 'deck.pptx', buffer })).resolves.toEqual({
      kind: 'presentation',
      title: 'deck.pptx',
      sections: [
        { title: 'Slide 1', lines: ['Title slide', 'Subtitle'] },
        { title: 'Slide 2', lines: ['Second slide'] },
      ],
    });
  });

  it('extracts readable values from xlsx sheets', async () => {
    const buffer = await zipBuffer({
      'xl/workbook.xml': `
        <workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
          <sheets><sheet name="Forecast" sheetId="1" r:id="rId1"/></sheets>
        </workbook>
      `,
      'xl/_rels/workbook.xml.rels': `
        <Relationships>
          <Relationship Id="rId1" Target="worksheets/sheet1.xml"/>
        </Relationships>
      `,
      'xl/sharedStrings.xml': `
        <sst><si><t>Region</t></si><si><t>North</t></si></sst>
      `,
      'xl/worksheets/sheet1.xml': `
        <worksheet>
          <sheetData>
            <row>
              <c t="s"><v>0</v></c>
              <c t="inlineStr"><is><t>Revenue</t></is></c>
              <c><v>42</v></c>
            </row>
            <row><c t="s"><v>1</v></c></row>
          </sheetData>
        </worksheet>
      `,
    });

    await expect(buildDocumentPreview({ name: 'book.xlsx', buffer })).resolves.toEqual({
      kind: 'spreadsheet',
      title: 'book.xlsx',
      sections: [
        {
          title: 'Forecast',
          lines: ['Region | Revenue | 42', 'North'],
        },
      ],
    });
  });

  it('rejects unsupported file kinds', async () => {
    await expect(
      buildDocumentPreview({ name: 'notes.txt', buffer: Buffer.from('hello') }),
    ).rejects.toMatchObject({
      statusCode: 415,
      message: 'unsupported preview type',
    });
  });

  it('rejects compressed preview inputs over the size limit before zip parsing', async () => {
    const overLimit = Buffer.alloc(10 * 1024 * 1024 + 1);

    await expect(
      buildDocumentPreview({ name: 'too-large.docx', buffer: overLimit }),
    ).rejects.toMatchObject({
      statusCode: 413,
      message: 'document too large to preview',
    });
  });
});
