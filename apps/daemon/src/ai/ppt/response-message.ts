import type { detectLanguageAndOutputPolicy } from './intent.js';
import type { PptAgentDelivery, SlideSpec } from './types.js';

export function finalResponse(
  spec: SlideSpec,
  policy: ReturnType<typeof detectLanguageAndOutputPolicy>,
  checks: PptAgentDelivery['checks'],
  modelEnhanced: boolean,
): string {
  if (policy.responseLanguage === 'en-US') {
    const mode = modelEnhanced ? 'model-planned' : 'structured fallback';
    return `Done. I generated a ${checks.slideCount}-slide ${mode} PowerPoint deck with ${checks.layoutVariety} layout types, plus a browser preview. Download the .pptx for PowerPoint or WPS.`;
  }
  const langNote = spec.language === 'en-US' ? 'PPT 内容为英文。' : 'PPT 内容为中文。';
  const mode = modelEnhanced ? '已使用平台模型完成内容策划和版式编排' : '已使用结构化兜底编排';
  return `${mode}，生成 ${checks.slideCount} 页 PPT，包含 ${checks.layoutVariety} 种版式，并同步保存浏览器预览和 .pptx 文件。${langNote} 你可以先打开预览确认结构，再下载到 PowerPoint 或 WPS。`;
}
