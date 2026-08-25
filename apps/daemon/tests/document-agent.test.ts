import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import { buildDocumentPreview } from '../src/document-preview.js';
import {
  createDocumentAgentDelivery,
  validateDocumentSpec,
  type DocumentSpec,
} from '../src/document-agent.js';

async function loadDocxXml(buffer: Buffer) {
  const zip = await JSZip.loadAsync(buffer);
  return {
    zip,
    documentXml: await zip.file('word/document.xml')!.async('text'),
    stylesXml: await zip.file('word/styles.xml')!.async('text'),
    numberingXml: await zip.file('word/numbering.xml')!.async('text'),
    headerXml: await zip.file('word/header1.xml')!.async('text'),
    footerXml: await zip.file('word/footer1.xml')!.async('text'),
    relsXml: await zip.file('word/_rels/document.xml.rels')!.async('text'),
  };
}

describe('document-agent', () => {
  it('generates a Chinese consulting report DOCX with business document structure', async () => {
    const delivery = await createDocumentAgentDelivery({
      prompt: '生成一份关于淘龙 AI 平台数字化增长的咨询报告，包含封面、目录、执行摘要、市场洞察、策略建议、路线图、风险和附录。',
      projectName: '淘龙 AI',
      now: new Date('2026-07-06T00:00:00Z'),
    });

    expect(delivery.spec.language).toBe('zh-CN');
    expect(delivery.spec.documentType).toBe('consulting-report');
    expect(delivery.spec.sections.length).toBeGreaterThanOrEqual(4);
    expect(delivery.spec.appendices.length).toBeGreaterThanOrEqual(1);
    expect(delivery.checks.hasCover).toBe(true);
    expect(delivery.checks.hasToc).toBe(true);
    expect(delivery.checks.hasHeaderFooter).toBe(true);
    expect(delivery.checks.hasAppendix).toBe(true);
    expect(delivery.checks.chineseFontReady).toBe(true);
    expect(delivery.checks.tableCount).toBeGreaterThanOrEqual(3);
    expect(delivery.docxBuffer.length).toBeGreaterThan(5_000);
    expect(delivery.previewHtml).toContain('data-document-agent="mvp"');
    expect(delivery.previewHtml).toContain('data-document-type="consulting-report"');
    expect(delivery.message).toContain('Word 文档草稿');

    const { zip, documentXml, stylesXml, numberingXml, headerXml, footerXml, relsXml } = await loadDocxXml(delivery.docxBuffer);
    expect(Object.keys(zip.files)).toEqual(expect.arrayContaining([
      '[Content_Types].xml',
      '_rels/.rels',
      'docProps/core.xml',
      'word/document.xml',
      'word/styles.xml',
      'word/numbering.xml',
      'word/settings.xml',
      'word/header1.xml',
      'word/footer1.xml',
      'word/_rels/document.xml.rels',
    ]));
    expect(documentXml).toContain('w:pStyle w:val="Title"');
    expect(documentXml).toContain('目录');
    expect(documentXml).toContain('执行摘要');
    expect(documentXml).toContain('市场洞察');
    expect(documentXml).toContain('策略建议');
    expect(documentXml).toContain('表 1 策略优先级');
    expect(documentXml).toContain('<w:tbl>');
    expect(documentXml).toContain('<w:headerReference w:type="default" r:id="rIdHeader1"/>');
    expect(documentXml).toContain('<w:footerReference w:type="default" r:id="rIdFooter1"/>');
    expect(stylesXml).toContain('Microsoft YaHei');
    expect(stylesXml).toContain('TaolongBusinessTable');
    expect(numberingXml).toContain('<w:numbering');
    expect(headerXml).toContain('淘龙 AI');
    expect(footerXml).toContain('PAGE');
    expect(relsXml).toContain('relationships/header');
    expect(relsXml).toContain('relationships/footer');
  });

  it('creates DOCX output that the existing document preview can read', async () => {
    const delivery = await createDocumentAgentDelivery({
      prompt: '写一份企业知识库建设项目方案书，包含背景、目标、范围、实施计划、预算、交付物、验收标准。',
      projectName: '淘龙 AI',
      now: new Date('2026-07-06T00:00:00Z'),
    });

    const preview = await buildDocumentPreview({
      name: 'knowledge-base-plan.docx',
      buffer: delivery.docxBuffer,
    });

    expect(preview.kind).toBe('document');
    expect(preview.title).toBe('knowledge-base-plan.docx');
    expect(preview.sections[0]?.title).toBe('Document');
    expect(preview.sections[0]?.lines.join('\n')).toContain('项目方案书');
    expect(preview.sections[0]?.lines.join('\n')).toContain('验收标准');
  });

  it('classifies government service briefs and includes a materials table', async () => {
    const delivery = await createDocumentAgentDelivery({
      prompt: '生成一份政务事项办理说明文档，包含办理条件、材料清单、流程、时限、咨询方式和附录表格。',
      projectName: '政务服务中心',
      now: new Date('2026-07-06T00:00:00Z'),
    });

    const { documentXml } = await loadDocxXml(delivery.docxBuffer);
    expect(delivery.spec.documentType).toBe('government-brief');
    expect(delivery.spec.title).toContain('政务事项办理说明');
    expect(documentXml).toContain('材料清单');
    expect(documentXml).toContain('身份证明');
    expect(documentXml).toContain('办理流程与时限');
  });

  it('uses planner output when it passes validation and repair', async () => {
    const delivery = await createDocumentAgentDelivery({
      prompt: 'Create a financial analysis report for Taolong AI.',
      projectName: 'Taolong AI',
      now: new Date('2026-07-06T00:00:00Z'),
      planner: async () => ({
        title: 'Taolong AI Quarterly Finance Memo',
        language: 'en-US',
        documentType: 'financial-analysis',
        audience: 'Finance leadership',
        metadata: {
          organization: 'Taolong AI',
          author: 'Finance PM',
          date: '2026-07-06',
        },
        executiveSummary: [
          'The quarter should be reviewed through revenue quality, gross margin, and cash timing.',
          'The next review must replace placeholder figures with verified finance data.',
        ],
        sections: [
          {
            title: 'Financial Overview',
            level: 1,
            paragraphs: ['Revenue, cost, and margin require a shared review frame.'],
            tables: [{
              caption: 'Table 1 Financial Snapshot',
              headers: ['Metric', 'Current', 'Comment'],
              rows: [['Revenue', 'To verify', 'Pending finance data']],
            }],
          },
          { title: 'Cash Flow', level: 1, paragraphs: ['Cash timing should be reviewed against payment cycles.'] },
          { title: 'Risks', level: 1, paragraphs: ['Monitor delayed collection and cost variance.'] },
        ],
        references: ['Finance data pending verification'],
        appendices: [{ title: 'Appendix A', level: 2, paragraphs: ['Assumptions pending review.'] }],
      }),
    });

    expect(delivery.spec.title).toBe('Taolong AI Quarterly Finance Memo');
    expect(delivery.spec.language).toBe('en-US');
    expect(delivery.spec.documentType).toBe('financial-analysis');
    expect(delivery.checks.tableCount).toBeGreaterThanOrEqual(1);
    expect(delivery.message).toContain('Done.');
  });

  it('rejects flat or incomplete document specs', () => {
    const invalid = {
      title: 'Flat memo',
      language: 'zh-CN',
      documentType: 'consulting-report',
      audience: '业务负责人',
      metadata: {
        organization: '淘龙 AI',
        author: '淘龙 AI 文档助手',
        date: '2026-07-06',
      },
      executiveSummary: ['只有一段摘要'],
      sections: [
        { title: '一页清单', level: 1, paragraphs: ['缺少文档层级'] },
      ],
      references: [],
      appendices: [],
      style: {
        bodyFont: 'Microsoft YaHei',
        headingFont: 'Microsoft YaHei',
        tableStyle: 'TaolongBusinessTable',
      },
    } satisfies DocumentSpec;

    expect(() => validateDocumentSpec(invalid)).toThrow(/executive summary/i);
  });
});
