import { SCENARIO_PERSONAS, TEMPLATE_PACKS, compositionProfileFor, templatePackFor } from './catalog.js';
import { chartSet } from './content-library.js';
import { deriveContentStrategy } from './content-strategy.js';
import { isDarkSlide } from './slide-theme.js';
import { createSlidePlan } from './quality-plan.js';
import { EXECUTIVE_EDITORIAL_TOKENS, EXECUTIVE_EDITORIAL_VISUAL_CONTENT, isExecutiveEditorial } from './design-compiler.js';
import { executiveHeroVisualSvg } from './executive-editorial-visual.js';
import { executiveEditorialHeroPhotoDataUri } from './executive-editorial-asset.js';
import { EXECUTIVE_EDITORIAL_GEOMETRY, executivePercent } from './executive-editorial-geometry.js';
import { isExecutiveEditorialV2B } from './executive-editorial-v2b.js';
import { createV2B2RenderPlan } from './executive-editorial-v2b2-render-plan.js';
import { isExecutiveEditorialV3 } from './executive-editorial-v3.js';
import { createV3RenderPlan } from './executive-editorial-v3-render-plan.js';
import { isExecutiveEditorialV4 } from './executive-editorial-v4.js';
import { createV4RenderPlan } from './executive-editorial-v4-render-plan.js';
import { createR10Ledger, isCleanGeometricR10, R10_TABLER_CHART_LINE_SVG, type R10Item, type R10Ledger } from './clean-geometric-r10.js';
import { createR11Ledger, isCleanGeometricR11, R11_BLUEPRINT_IDS, type R11Item, type R11NewLedger } from './clean-geometric-r11.js';
import { createProductionR11Ledger } from './production-visual-compiler.js';
import { cleanText, cssFont, escapeHtml } from './text-utils.js';
import type { SlideContentStrategy, SlideSpec, SlideSpecSlide } from './types.js';
import { visualSystemFor } from './visual-system.js';

export function brandLabels(zh: boolean): string[] {
  return zh
    ? ['认知诊断', '定位主张', '视觉方向', '触点落地']
    : ['Perception', 'Positioning', 'Visual system', 'Touchpoints'];
}

export function brandItems(slide: SlideSpecSlide, zh: boolean): string[] {
  const fallback = brandLabels(zh);
  const items = (slide.bullets ?? []).map((item) => cleanText(item, '', 38)).filter(Boolean).slice(0, 4);
  while (items.length < 4) items.push(fallback[items.length] ?? fallback[0]!);
  return items;
}

export function brandPreviewVisual(slide: SlideSpecSlide, spec: SlideSpec): string {
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh);
  if (slide.type === 'comparison') {
    const labels = zh ? ['旧认知', '新定位', '记忆锚点'] : ['Old perception', 'New position', 'Memory cue'];
    return `<div class="comparison-preview brand-positioning-preview" data-brand-visual="positioning">${items.slice(0, 3).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'matrix') {
    const labels = zh ? ['色彩', '字形', '语气', '画面'] : ['Color', 'Type', 'Voice', 'Image'];
    return `<div class="matrix-preview brand-moodboard-preview" data-brand-visual="moodboard"><div class="brand-swatch-stack"><i></i><i></i><i></i><i></i></div>${items.slice(0, 4).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'process') {
    const labels = zh ? ['产品', '场景', '人群', '一句话'] : ['Product', 'Scene', 'Audience', 'Claim'];
    return `<div class="process-preview brand-message-preview" data-brand-visual="message">${items.slice(0, 4).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'timeline' || slide.type === 'roadmap') {
    const labels = zh ? ['官网', '销售材料', '社媒内容', '客户案例'] : ['Website', 'Sales', 'Social', 'Cases'];
    return `<div class="timeline-preview brand-touchpoint-preview" data-brand-visual="touchpoints">${items.slice(0, 4).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'quote') {
    return `<div class="brand-claim-preview" data-brand-visual="claim"><strong>“</strong><span>${escapeHtml(items[0] || slide.title)}</span><em>${escapeHtml(zh ? '一句话能穿透官网、物料、案例与社媒' : 'One line built for website, deck, cases, and social')}</em></div>`;
  }
  return '';
}

export function previewVisual(slide: SlideSpecSlide, spec: SlideSpec): string {
  if (spec.scenario === 'brand') {
    const brandVisual = brandPreviewVisual(slide, spec);
    if (brandVisual) return brandVisual;
  }
  if (slide.type === 'chart') {
    const chart = slide.chart ?? chartSet(spec.scenario, spec.language === 'zh-CN');
    const max = Math.max(...chart.values, 1);
    return `<div class="chart-preview" aria-label="${escapeHtml(chart.title)}"><b>${escapeHtml(chart.title)}</b><div class="bars">${chart.labels.slice(0, 5).map((label, i) => {
      const value = chart.values[i] ?? 0;
      return `<span style="--h:${Math.max(8, Math.round((value / max) * 100))}%"><i>${escapeHtml(String(value))}%</i><em>${escapeHtml(label)}</em></span>`;
    }).join('')}</div></div>`;
  }
  if (slide.type === 'matrix') {
    return `<div class="matrix-preview">${(slide.bullets ?? []).slice(0, 4).map((item, i) => `<div><strong>Q${i + 1}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'process') {
    return `<div class="process-preview">${(slide.bullets ?? []).slice(0, 4).map((item, i) => `<div><strong>${i + 1}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'timeline' || slide.type === 'roadmap') {
    return `<div class="timeline-preview">${(slide.bullets ?? []).slice(0, 5).map((item, i) => `<div><strong>${i + 1}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'case-study') {
    const labels = spec.language === 'zh-CN' ? ['场景', '动作', '结果'] : ['Scenario', 'Action', 'Result'];
    if (spec.language === 'zh-CN') labels.splice(0, labels.length, '\u573a\u666f', '\u52a8\u4f5c', '\u7ed3\u679c');
    return `<div class="case-study-preview">${(slide.bullets ?? []).slice(0, 3).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'comparison') {
    const labels = spec.language === 'zh-CN' ? ['现状', '改进', '推荐'] : ['Current', 'Better', 'Recommended'];
    if (spec.language === 'zh-CN') labels.splice(0, labels.length, '\u73b0\u72b6', '\u6539\u8fdb', '\u63a8\u8350');
    return `<div class="comparison-preview">${(slide.bullets ?? []).slice(0, 3).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  return '';
}

export function templateVisualLayer(spec: SlideSpec, slide: SlideSpecSlide, index: number): string {
  const pack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const motif = TEMPLATE_PACKS[spec.scenario].visualMotif;
  const proof = escapeHtml(pack.proofPattern);
  const rhythm = escapeHtml(pack.rhythm);
  const preferred = pack.preferredTypes.slice(0, 5).map((type) => `<i>${escapeHtml(type)}</i>`).join('');
  if (slide.type === 'cover') {
    return `<div class="template-hero template-hero-${motif}" data-template-visual="${motif}"><strong>${escapeHtml(pack.name)}</strong><span>${rhythm}</span><em>${proof}</em></div>`;
  }
  if (slide.type === 'agenda' || slide.type === 'section') {
    return `<div class="template-ribbon template-ribbon-${motif}" data-template-visual="${motif}"><span>${rhythm}</span>${preferred}</div>`;
  }
  if (slide.type === 'timeline' || slide.type === 'roadmap' || slide.type === 'process') {
    return `<div class="template-timeline template-timeline-${motif}" data-template-visual="${motif}">${[0, 1, 2, 3].map((i) => `<b style="--step:${i + 1}"></b>`).join('')}<span>${rhythm}</span></div>`;
  }
  if (slide.type === 'chart' || slide.type === 'big-number' || slide.type === 'comparison') {
    return `<div class="template-proof template-proof-${motif}" data-template-visual="${motif}"><strong>${index + 1}</strong><span>${proof}</span></div>`;
  }
  return `<div class="template-panel template-panel-${motif}" data-template-visual="${motif}"><span>${escapeHtml(pack.name)}</span><b>${preferred}</b></div>`;
}

export function visualUsabilityLayer(spec: SlideSpec, slide: SlideSpecSlide, strategy: SlideContentStrategy): string {
  return `<div class="visual-usability-rail" data-usability-layer="phase4-reading-spine" aria-hidden="true"><span data-usability-part="role">${escapeHtml(strategy.role)}</span><b data-usability-part="decision">${escapeHtml(strategy.decisionQuestion)}</b><em data-usability-part="takeaway">${escapeHtml(strategy.takeaway || slide.visualIntent || slide.title)}</em></div>`;
}

function qualityPreview(spec: SlideSpec, slide: SlideSpecSlide, index: number): string {
  const plan = createSlidePlan(spec, slide, index);
  const items = (slide.bullets ?? []).filter(Boolean);
  const copy = (slot: number, fallback: string) => escapeHtml(items[slot] || fallback);
  if (plan.family === 'comparison') return `<div class="q1-family q1-comparison" data-q1-family="comparison"><div>${copy(0, 'Current state')}</div><div>${copy(1, 'The shift')}</div><div>${copy(2, 'Recommended move')}</div></div>`;
  if (plan.family === 'path') return `<div class="q1-family q1-path" data-q1-family="path">${[0, 1, 2, 3, 4].map((i) => `<div><b>${String(i + 1).padStart(2, '0')}</b><span>${copy(i, `Step ${i + 1}`)}</span></div>`).join('')}</div>`;
  if (plan.family === 'ecosystem') return `<div class="q1-family q1-ecosystem" data-q1-family="ecosystem"><div class="core">${escapeHtml(slide.title)}</div>${[0, 1, 2, 3].map((i) => `<div class="orbit orbit-${i + 1}">${copy(i, `Capability ${i + 1}`)}</div>`).join('')}</div>`;
  if (plan.family === 'data') return `<div class="q1-family q1-data" data-q1-family="data"><div class="signal">${escapeHtml(slide.metrics?.[0]?.value || '10×')}</div><div class="bars">${[0, 1, 2, 3, 4].map((i) => `<i style="--q1-h:${42 + i * 11}%"></i>`).join('')}</div><span>${copy(0, 'The signal changes the next decision')}</span></div>`;
  return `<div class="q1-family q1-focus" data-q1-family="focus"><div class="focus-hero">${copy(0, slide.subtitle || slide.title)}</div><div>${copy(1, 'Evidence')}</div><div>${copy(2, 'Next action')}</div></div>`;
}

export function renderPreview(spec: SlideSpec): string {
  if (isCleanGeometricR11(spec)) return renderCleanGeometricR11Preview(spec);
  if (isCleanGeometricR10(spec)) return renderCleanGeometricR10Preview(spec);
  if (isExecutiveEditorialV4(spec)) return renderExecutiveEditorialV3Preview(spec);
  if (isExecutiveEditorialV3(spec)) return renderExecutiveEditorialV3Preview(spec);
  if (isExecutiveEditorialV2B(spec)) return renderExecutiveEditorialV2BPreview(spec);
  if (isExecutiveEditorial(spec)) return renderExecutiveEditorialPreview(spec);
  const lang = spec.language === 'zh-CN' ? 'zh-CN' : 'en';
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const templatePack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const compositionProfile = compositionProfileFor(spec.scenario);
  const visual = visualSystemFor(spec.scenario, spec.language);
  const personaLabel = spec.language === 'zh-CN' ? persona.zhLabel : persona.enLabel;
  const personaFrame = spec.language === 'zh-CN' ? persona.zhFrame : persona.enFrame;
  const motif = `<div class="motif motif-${spec.scenario}" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i style="--i:${i}"></i>`).join('')}</div>`;
  const slides = spec.slides.map((slide, index) => {
    const darkPreview = isDarkSlide(spec, slide.type, index);
    const strategy = slide.contentStrategy ?? deriveContentStrategy(slide, index, spec, { templatePack });
    return `
    <section class="slide ${slide.type} ${darkPreview ? 'is-dark' : 'is-light'} composition-${compositionProfile}" data-layout="${slide.type}" data-scenario="${spec.scenario}" data-visual-system="${spec.scenario}" data-template-pack="${templatePack.id}" data-composition="${compositionProfile}" data-polish="phase18" data-template-polish="phase110" data-content-phase="phase111" data-visual-usability="phase4" data-narrative-role="${escapeHtml(strategy.role)}" data-has-notes="${slide.speakerNotes ? 'true' : 'false'}">
      <div class="slide-index">${index + 1}/${spec.slides.length}</div>
      <div class="scenario-badge">${escapeHtml(personaLabel)}</div>
      <div class="master-frame"><span>SCENE</span><b>${escapeHtml(personaLabel)}</b><em>${escapeHtml(templatePack.name)}</em></div>
      <div class="template-pack"><span>${escapeHtml(templatePack.name)}</span><b>${escapeHtml(templatePack.rhythm)}</b></div>
      ${templateVisualLayer(spec, slide, index)}
      ${visualUsabilityLayer(spec, slide, strategy)}
      ${motif}
      <small>${escapeHtml(slide.type)}</small>
      <h2>${escapeHtml(slide.title)}</h2>
      ${slide.subtitle ? `<p class="subtitle">${escapeHtml(slide.subtitle)}</p>` : ''}
      ${slide.metrics?.length ? `<div class="metrics">${slide.metrics.map((m) => `<strong>${escapeHtml(m.value)}</strong><span>${escapeHtml(m.label)}</span>`).join('')}</div>` : ''}
      <div class="q1-render" data-q1-plan="${createSlidePlan(spec, slide, index).family}">${qualityPreview(spec, slide, index)}</div>
      <div class="q1-legacy-compat" aria-hidden="true">${previewVisual(slide, spec)}</div>
      <div class="insight-strip"><span>${spec.language === 'zh-CN' ? '\u4e3b\u5f20' : 'Message'}</span><span>${spec.language === 'zh-CN' ? '\u8bc1\u636e' : 'Evidence'}</span><span>${spec.language === 'zh-CN' ? '\u7ed3\u8bba' : 'Takeaway'}</span></div>
      <div class="narrative-strip" data-content-strategy="message-evidence-takeaway"><span>${escapeHtml(strategy.decisionQuestion)}</span><b>${escapeHtml(strategy.message)}</b><em>${escapeHtml(strategy.takeaway)}</em></div>
      ${slide.speakerNotes ? `<aside class="speaker-note">${escapeHtml(slide.speakerNotes)}</aside>` : ''}
    </section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(spec.title)} - PPT Preview</title>
  <style>
    :root { --orange:#${visual.primary}; --ink:#${visual.text}; --soft:#${visual.background}; --accent:#${visual.accent}; --dark:#${visual.dark}; --surface:#${visual.surface}; --line:#${visual.line}; --muted:#${visual.muted}; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:${cssFont(spec.theme.fontFamily)}, sans-serif; background:#eef2f7; color:var(--ink); -webkit-font-smoothing:antialiased; text-rendering:geometricPrecision; }
    main { display:grid; gap:22px; padding:24px; max-width:1180px; margin:0 auto; }
    .slide { position:relative; aspect-ratio:16/9; overflow:hidden; border-radius:8px; background:var(--soft); border:1px solid var(--line); padding:6.2% 7.5% 10.8%; box-shadow:0 18px 60px rgba(15,23,42,.14); isolation:isolate; }
    .slide.is-dark { background:var(--dark); color:white; }
    .slide:before { content:""; position:absolute; left:0; top:0; right:0; height:8px; background:var(--orange); }
    .slide:after { content:"${escapeHtml(personaFrame)}"; position:absolute; right:32px; top:28px; max-width:360px; color:#94a3b8; text-align:right; font-size:12px; font-weight:600; }
    small { color:var(--orange); text-transform:uppercase; font-weight:700; }
    .scenario-badge { position:absolute; right:32px; top:56px; color:var(--orange); font-size:12px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
    .master-frame { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .master-frame span { color:var(--orange); font-size:10px; font-weight:900; letter-spacing:.16em; }
    .master-frame b { color:inherit; font-size:12px; max-height:210px; overflow:hidden; }
    .master-frame em { color:#94a3b8; font-size:10px; font-style:normal; max-height:210px; overflow:hidden; }
    .template-pack { position:absolute; left:7.5%; right:21%; top:5.2%; display:flex; gap:10px; align-items:center; color:#64748b; font-size:12px; font-weight:800; }
    .template-pack span { color:var(--orange); text-transform:uppercase; }
    .template-pack b { color:inherit; font-size:11px; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .template-hero,.template-ribbon,.template-panel,.template-proof,.template-timeline { position:absolute; pointer-events:none; z-index:1; }
    .template-hero { right:7.7%; top:19%; width:25%; min-height:38%; border:1px solid rgba(251,146,60,.28); border-radius:8px; padding:22px; background:rgba(255,255,255,.12); display:grid; align-content:center; gap:14px; }
    .template-hero strong { color:var(--orange); font-size:13px; text-transform:uppercase; }
    .template-hero span { font-size:18px; line-height:1.28; font-weight:900; color:inherit; }
    .template-hero em { font-style:normal; color:#cbd5e1; font-size:12px; line-height:1.4; }
    .template-ribbon { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .template-ribbon i { font-style:normal; color:var(--orange); border:1px solid rgba(249,115,22,.24); border-radius:999px; padding:3px 8px; background:rgba(255,247,237,.7); }
    .template-proof { right:7.8%; top:25%; width:22%; border-left:4px solid var(--orange); padding:12px 14px; background:rgba(255,255,255,.68); color:#334155; box-shadow:0 12px 30px rgba(15,23,42,.08); }
    .template-proof strong { color:var(--orange); font-size:26px; display:block; }
    .template-proof span { font-size:12px; line-height:1.4; font-weight:700; }
    .template-panel { right:8%; top:24%; width:20%; min-height:86px; border:1px solid rgba(251,146,60,.22); border-radius:8px; padding:14px; background:rgba(255,255,255,.68); color:#334155; display:grid; gap:10px; }
    .template-panel span { color:var(--orange); font-weight:900; font-size:12px; }
    .template-panel b { display:flex; flex-wrap:wrap; gap:5px; font-size:0; }
    .template-panel i { font-style:normal; color:#64748b; font-size:10px; border:1px solid rgba(148,163,184,.28); border-radius:999px; padding:2px 6px; background:white; }
    .template-timeline { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .template-timeline b { width:18px; height:18px; border-radius:50%; background:var(--orange); box-shadow:calc(var(--step) * 21px) 0 0 rgba(249,115,22,.16); }
    .template-timeline span { font-size:12px; font-weight:900; }
    .template-hero-dashboard,.template-panel-dashboard,.template-proof-dashboard { background:linear-gradient(135deg, rgba(255,255,255,.78), rgba(239,246,255,.72)); }
    .template-hero-stage,.template-ribbon-stage { transform:skewX(-4deg); }
    .template-hero-workshop,.template-panel-workshop { border-style:dashed; }
    .template-proof-funnel,.template-panel-funnel { clip-path:polygon(0 0,100% 10%,92% 100%,0 88%); }
    .template-panel-system i:nth-child(odd),.template-ribbon-system i:nth-child(odd) { background:#fff7ed; color:var(--orange); }
    .visual-usability-rail { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .visual-usability-rail span,.visual-usability-rail b,.visual-usability-rail em { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-style:normal; overflow-wrap:anywhere; }
    .motif { position:absolute; right:90px; bottom:86px; width:190px; height:116px; pointer-events:none; opacity:.58; z-index:0; }
    .motif i { position:absolute; display:block; border-radius:999px; border:1px solid rgba(249,115,22,.5); background:rgba(249,115,22,.12); }
    .motif-pitch i { width:18px; height:18px; }
    .motif-pitch i:nth-child(1) { left:0; bottom:0; }
    .motif-pitch i:nth-child(2) { left:48px; bottom:20px; }
    .motif-pitch i:nth-child(3) { left:96px; bottom:40px; }
    .motif-pitch i:nth-child(4) { left:144px; bottom:60px; }
    .motif-annual i { width:32px; height:22px; border-radius:5px; }
    .motif-annual i:nth-child(1) { left:0; bottom:0; }
    .motif-annual i:nth-child(2) { left:48px; bottom:22px; }
    .motif-annual i:nth-child(3) { left:0; bottom:44px; }
    .motif-annual i:nth-child(4) { left:48px; bottom:66px; }
    .motif-launch i { width:26px; bottom:0; border-radius:6px 6px 0 0; }
    .motif-launch i:nth-child(1) { left:0; height:34px; }
    .motif-launch i:nth-child(2) { left:38px; height:50px; }
    .motif-launch i:nth-child(3) { left:76px; height:66px; }
    .motif-launch i:nth-child(4) { left:114px; height:82px; }
    .motif-training i { width:58px; height:14px; border-radius:5px; }
    .motif-training i:nth-child(1) { right:0; bottom:0; }
    .motif-training i:nth-child(2) { right:24px; bottom:18px; }
    .motif-training i:nth-child(3) { right:48px; bottom:36px; }
    .motif-training i:nth-child(4) { right:72px; bottom:54px; }
    .motif-franchise i { height:13px; right:0; border-radius:4px; }
    .motif-franchise i:nth-child(1) { width:90px; bottom:0; }
    .motif-franchise i:nth-child(2) { width:74px; bottom:24px; }
    .motif-franchise i:nth-child(3) { width:58px; bottom:48px; }
    .motif-franchise i:nth-child(4) { width:42px; bottom:72px; }
    .motif-product i { width:42px; height:28px; border-radius:6px; }
    .motif-product i:nth-child(1) { left:0; bottom:38px; }
    .motif-product i:nth-child(2) { left:50px; bottom:38px; }
    .motif-product i:nth-child(3) { left:0; bottom:0; }
    .motif-product i:nth-child(4) { left:50px; bottom:0; }
    .motif-finance i { width:26px; border-radius:5px 5px 0 0; bottom:0; }
    .motif-finance i:nth-child(1) { left:0; height:36px; }
    .motif-finance i:nth-child(2) { left:38px; height:54px; }
    .motif-finance i:nth-child(3) { left:76px; height:44px; }
    .motif-finance i:nth-child(4) { left:114px; height:76px; }
    .motif-healthcare i { border-radius:3px; background:rgba(37,99,235,.14); border-color:rgba(37,99,235,.48); }
    .motif-healthcare i:nth-child(1) { left:64px; bottom:8px; width:28px; height:82px; }
    .motif-healthcare i:nth-child(2) { left:37px; bottom:35px; width:82px; height:28px; }
    .motif-healthcare i:nth-child(3) { left:0; bottom:10px; width:22px; height:22px; border-radius:999px; }
    .motif-healthcare i:nth-child(4) { left:134px; bottom:70px; width:22px; height:22px; border-radius:999px; }
    .motif-government i { border-radius:2px; background:rgba(37,99,235,.14); border-color:rgba(37,99,235,.48); }
    .motif-government i:nth-child(1) { left:0; bottom:82px; width:148px; height:18px; transform:skewX(-18deg); }
    .motif-government i:nth-child(2) { left:18px; bottom:18px; width:22px; height:58px; }
    .motif-government i:nth-child(3) { left:64px; bottom:18px; width:22px; height:58px; }
    .motif-government i:nth-child(4) { left:110px; bottom:18px; width:22px; height:58px; }
    .motif-event i { border-radius:999px; }
    .motif-event i:nth-child(1) { left:0; bottom:20px; width:24px; height:24px; }
    .motif-event i:nth-child(2) { left:44px; bottom:58px; width:24px; height:24px; }
    .motif-event i:nth-child(3) { left:90px; bottom:32px; width:24px; height:24px; }
    .motif-event i:nth-child(4) { left:138px; bottom:78px; width:34px; height:34px; }
    .motif-brand i { width:38px; height:38px; border-radius:8px; }
    .motif-brand i:nth-child(1) { left:0; bottom:54px; background:rgba(249,115,22,.28); }
    .motif-brand i:nth-child(2) { left:48px; bottom:54px; }
    .motif-brand i:nth-child(3) { left:0; bottom:6px; }
    .motif-brand i:nth-child(4) { left:48px; bottom:6px; background:rgba(15,23,42,.22); }
    .slide-index { position:absolute; right:24px; bottom:18px; color:#94a3b8; font-size:13px; }
    h2 { margin:14px 0 16px; font-size:clamp(28px,4vw,50px); line-height:1.08; max-width:min(860px,74%); letter-spacing:0; position:relative; z-index:3; }
    .subtitle { color:#fb923c; font-size:clamp(15px,2vw,22px); }
    ul { margin:24px 0 0; padding:0; display:grid; gap:12px; max-width:min(780px,70%); list-style:none; position:relative; z-index:3; }
    li { font-size:clamp(16px,1.8vw,23px); line-height:1.35; padding-left:24px; position:relative; }
    li:before { content:""; position:absolute; left:0; top:.58em; width:9px; height:9px; border-radius:999px; background:var(--orange); }
    .metrics { display:flex; gap:18px; margin-top:24px; }
    .metrics strong { font-size:34px; color:var(--orange); display:block; }
    .metrics span { color:#667085; display:block; }
    .chart-preview,.matrix-preview,.process-preview,.timeline-preview,.comparison-preview,.case-study-preview { margin-top:22px; max-width:860px; }
    .chart-preview { border:1px solid #fed7aa; border-radius:8px; padding:18px; background:rgba(255,255,255,.72); }
    .chart-preview b { display:block; margin-bottom:14px; color:var(--ink); }
    .bars { height:190px; display:flex; align-items:end; gap:18px; border-bottom:1px solid #cbd5e1; padding:0 14px 22px; }
    .bars span { flex:1; height:var(--h); min-height:24px; background:var(--orange); position:relative; border-radius:7px 7px 0 0; }
    .bars i { position:absolute; left:0; right:0; top:-24px; font-style:normal; font-weight:700; text-align:center; }
    .bars em { position:absolute; left:-10px; right:-10px; bottom:-28px; font-style:normal; color:#667085; text-align:center; font-size:13px; }
    .matrix-preview { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
    .matrix-preview div,.comparison-preview div,.case-study-preview div { border:1px solid #fed7aa; background:rgba(255,255,255,.76); border-radius:8px; padding:16px; }
    .matrix-preview strong,.comparison-preview strong,.case-study-preview strong { color:var(--orange); display:block; margin-bottom:8px; }
    .process-preview,.timeline-preview,.comparison-preview,.case-study-preview { display:flex; gap:12px; }
    .process-preview div,.timeline-preview div { flex:1; border:1px solid #fed7aa; border-radius:8px; padding:14px; background:rgba(255,255,255,.76); }
    .process-preview strong,.timeline-preview strong { width:28px; height:28px; display:grid; place-items:center; border-radius:999px; color:white; background:var(--orange); margin-bottom:10px; }
    .case-study-preview div { flex:1; min-height:92px; }
    .brand-positioning-preview { display:grid; grid-template-columns:1fr 1.25fr .9fr; max-width:880px; gap:0; border:1px solid #fed7aa; background:#fff7ed; box-shadow:0 18px 44px rgba(15,23,42,.1); }
    .brand-positioning-preview div { border:0; border-right:1px solid #fed7aa; border-radius:0; min-height:138px; padding:20px; display:grid; align-content:center; }
    .brand-positioning-preview div:nth-child(2) { background:#172033; color:white; }
    .brand-positioning-preview div:nth-child(2) strong { color:#fed7aa; }
    .brand-positioning-preview div:last-child { border-right:0; background:white; }
    .brand-positioning-preview span { font-size:clamp(17px,2vw,25px); line-height:1.18; font-weight:900; }
    .brand-moodboard-preview { grid-template-columns:1.05fr repeat(2,1fr); max-width:900px; align-items:stretch; }
    .brand-moodboard-preview div { min-height:112px; }
    .brand-moodboard-preview .brand-swatch-stack { grid-row:span 2; display:grid; grid-template-columns:repeat(2,1fr); gap:8px; border:0; background:transparent; padding:0; }
    .brand-swatch-stack i { display:block; min-height:80px; border:1px solid #fed7aa; }
    .brand-swatch-stack i:nth-child(1) { background:var(--orange); }
    .brand-swatch-stack i:nth-child(2) { background:#172033; }
    .brand-swatch-stack i:nth-child(3) { background:#fed7aa; }
    .brand-swatch-stack i:nth-child(4) { background:white; }
    .brand-message-preview { max-width:900px; align-items:stretch; }
    .brand-message-preview div { border-radius:0; min-height:132px; display:grid; align-content:center; }
    .brand-message-preview div:nth-child(2) { background:var(--orange); color:white; border-color:var(--orange); transform:translateY(-12px); box-shadow:0 18px 36px rgba(249,115,22,.22); }
    .brand-message-preview div:nth-child(2) strong { color:white; }
    .brand-touchpoint-preview { max-width:920px; gap:0; border:1px solid #fed7aa; background:white; }
    .brand-touchpoint-preview div { border:0; border-right:1px solid #fed7aa; border-radius:0; min-height:150px; padding:18px; display:grid; align-content:space-between; }
    .brand-touchpoint-preview div:nth-child(odd) { background:#172033; color:white; }
    .brand-touchpoint-preview div:nth-child(odd) strong { color:#fed7aa; }
    .brand-touchpoint-preview div:last-child { border-right:0; }
    .brand-claim-preview { margin-top:22px; max-width:840px; min-height:210px; display:grid; grid-template-columns:88px 1fr; gap:12px; align-items:center; padding:20px 26px; background:#172033; color:white; border:1px solid rgba(251,146,60,.42); box-shadow:0 22px 56px rgba(15,23,42,.18); }
    .brand-claim-preview strong { color:var(--orange); font-family:Georgia,serif; font-size:88px; line-height:1; }
    .brand-claim-preview span { font-size:clamp(26px,3.4vw,44px); line-height:1.08; font-weight:900; }
    .brand-claim-preview em { grid-column:2; color:#cbd5e1; font-style:normal; font-size:15px; }
    .slide[data-scenario="brand"] .template-pack { color:#94a3b8; }
    .slide[data-scenario="brand"] .template-pack b { opacity:.68; }
    .slide[data-scenario="brand"] h2 { max-width:min(820px,68%); }
    .slide[data-scenario="brand"] ul { max-width:min(690px,62%); }
    .insight-strip { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .insight-strip span:before { content:""; display:inline-block; width:7px; height:7px; border-radius:999px; background:var(--orange); margin-right:8px; vertical-align:1px; }
    .narrative-strip { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .narrative-strip span,.narrative-strip b,.narrative-strip em { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; border:1px solid rgba(148,163,184,.24); border-radius:8px; padding:7px 9px; background:rgba(255,255,255,.52); font-style:normal; }
    .narrative-strip b { color:var(--orange); }
    .speaker-note { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .slide.cover .speaker-note,.slide.section .speaker-note,.slide.quote .speaker-note,.slide.closing .speaker-note { color:#cbd5e1; }
    .composition-investor-cinema.cover h2 { max-width:72%; font-size:clamp(34px,4.3vw,54px); }
    .composition-operating-report .template-hero,.composition-operating-report .template-panel,.composition-operating-report .template-proof { border-radius:4px; background:rgba(255,255,255,.82); }
    .composition-operating-report h2 { max-width:78%; }
    .composition-launch-keynote.cover h2 { max-width:68%; font-size:clamp(36px,4.6vw,58px); }
    .composition-learning-playbook .template-ribbon,.composition-learning-playbook .template-panel { border-style:dashed; }
    .composition-partner-board .template-proof,.composition-partner-board .template-panel { background:rgba(255,247,237,.82); }
    .composition-product-system .template-panel i,.composition-product-system .template-ribbon i { border-radius:4px; }
    .q1-render { position:relative; z-index:3; margin-top:22px; max-width:88%; }
    .q1-legacy-compat { display:none; }
    .q1-family { min-height:230px; font-weight:800; }
    .q1-comparison { display:grid; grid-template-columns:1fr 1fr 1.18fr; gap:14px; }
    .q1-comparison div { display:grid; place-items:center; text-align:center; padding:20px; background:#fff7ed; border:1px solid #fed7aa; font-size:clamp(16px,2vw,25px); }
    .q1-comparison div:nth-child(2) { background:var(--orange); color:white; border-color:var(--orange); transform:translateY(-12px); }
    .q1-comparison div:nth-child(3) { background:var(--dark); color:white; border-color:var(--dark); }
    .q1-path { display:grid; grid-template-columns:repeat(5,1fr); gap:8px; align-items:center; min-height:250px; background:linear-gradient(transparent 48%,var(--orange) 48%,var(--orange) 49%,transparent 49%); }
    .q1-path div { min-height:115px; padding:12px; border-radius:8px; background:#fff; border:1px solid #fed7aa; display:grid; align-content:center; gap:8px; }
    .q1-path div:nth-child(odd) { transform:translateY(-32px); }.q1-path div:nth-child(even) { transform:translateY(32px); background:#172033; color:white; border-color:#172033; }
    .q1-path b { color:var(--orange); font-size:12px; }.q1-path div:nth-child(even) b { color:#fed7aa; }
    .q1-ecosystem { position:relative; min-height:270px; display:grid; place-items:center; }
    .q1-ecosystem:before,.q1-ecosystem:after { content:""; position:absolute; width:58%; height:1px; background:#cbd5e1; transform:rotate(25deg); }.q1-ecosystem:after { transform:rotate(-25deg); }
    .q1-ecosystem > div { position:absolute; z-index:1; padding:12px; text-align:center; background:#fff7ed; border:1px solid #fed7aa; border-radius:8px; max-width:170px; }
    .q1-ecosystem .core { position:relative; background:var(--dark); color:white; border-color:var(--dark); font-size:22px; min-width:230px; }.orbit-1 { left:0; top:5px; }.orbit-2 { right:0; top:5px; }.orbit-3 { left:10%; bottom:6px; }.orbit-4 { right:10%; bottom:6px; }
    .q1-data { display:grid; grid-template-columns:1fr 2fr; gap:16px; min-height:240px; }.q1-data .signal { display:grid; place-items:center; background:var(--dark); color:white; font-size:clamp(42px,6vw,82px); }.q1-data .bars { display:flex; align-items:end; gap:10px; padding:20px; border:1px solid #fed7aa; background:white; }.q1-data .bars i { flex:1; height:var(--q1-h); background:var(--orange); border-radius:5px 5px 0 0; }.q1-data > span { grid-column:1/-1; padding:12px 16px; background:var(--orange); color:white; }
    .q1-focus { display:grid; grid-template-columns:1.55fr 1fr; gap:14px; }.q1-focus > div { padding:18px; background:#fff7ed; border:1px solid #fed7aa; min-height:100px; }.q1-focus .focus-hero { grid-row:span 2; display:grid; place-items:center; background:var(--dark); color:white; border-color:var(--dark); font-size:clamp(22px,3vw,42px); text-align:center; }
    @media (max-width:720px) {
      main { padding:12px; gap:14px; }
      .slide { border-radius:6px; padding:7.2% 6.6% 14%; }
      .slide:after,.scenario-badge,.template-pack { display:none; }
      h2 { max-width:100%; font-size:clamp(22px,7vw,34px); }
      ul { max-width:100%; gap:8px; margin-top:14px; }
      li { font-size:clamp(13px,4vw,18px); }
      .template-hero,.template-proof,.template-panel { opacity:.28; right:5%; top:22%; width:28%; min-height:0; padding:10px; }
      .motif { right:26px; bottom:54px; transform:scale(.72); transform-origin:right bottom; }
      .brand-positioning-preview,.brand-moodboard-preview,.brand-message-preview,.brand-touchpoint-preview { grid-template-columns:1fr; display:grid; gap:8px; border:0; background:transparent; }
      .brand-positioning-preview div,.brand-touchpoint-preview div,.brand-message-preview div { min-height:82px; border:1px solid #fed7aa; }
      .brand-moodboard-preview .brand-swatch-stack { grid-row:auto; grid-template-columns:repeat(4,1fr); }
      .brand-swatch-stack i { min-height:34px; }
      .brand-claim-preview { min-height:150px; grid-template-columns:44px 1fr; padding:14px; }
      .brand-claim-preview strong { font-size:50px; }
      .q1-render { max-width:100%; }.q1-path { grid-template-columns:1fr; background:none; }.q1-path div,.q1-path div:nth-child(even),.q1-path div:nth-child(odd) { transform:none; }.q1-comparison,.q1-data { grid-template-columns:1fr; }.q1-data > span { grid-column:auto; }.q1-ecosystem { min-height:360px; }
    }
  </style>
</head>
<body><main>${slides}</main></body>
</html>`;
}

function r11RectStyle(item: { rect: { x: number; y: number; w: number; h: number }; fontPt?: number; z: number }): string {
  return `left:${item.rect.x/13.333*100}%;top:${item.rect.y/7.5*100}%;width:${item.rect.w/13.333*100}%;height:${item.rect.h/7.5*100}%;font-size:${item.fontPt??16}pt;z-index:${item.z}`;
}

function renderCleanGeometricR11Preview(spec: SlideSpec): string {
  const esc = escapeHtml;
  const renderR10 = (item: R10Item, matrix?: ReturnType<typeof createR10Ledger>['matrix']) => {
    const s = r11RectStyle(item);
    if (item.primitive === 'text' || item.primitive === 'annotation') return `<span class="r11-text r10-text" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" style="${s}">${esc(item.text ?? '')}</span>`;
    if (item.primitive === 'table' && matrix) return `<table class="r10-table" data-slot="${item.slot}" aria-label="${esc(matrix.accessibleName)}" data-source="${esc(matrix.source)}" style="${s}"><caption>${esc(matrix.disclaimer)}</caption><thead><tr>${matrix.headers.map(x => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${matrix.rows.map((row, rowIndex) => `<tr>${row.map((x, i) => i === 0 ? `<th scope="row">${esc(x)}</th>` : `<td class="${rowIndex === 1 && i === 1 ? 'r10-hot-cell' : ''}">${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    if (item.primitive === 'icon') return `<i class="r10-icon" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" style="${s}">${R10_TABLER_CHART_LINE_SVG}</i>`;
    if (item.primitive === 'connector') { const points = item.lineDirection === 'up' ? ['0', '100', '100', '0'] : item.lineDirection === 'down' ? ['0', '0', '100', '100'] : ['0', '50', '100', '50']; return `<svg class="r11-connector" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" viewBox="0 0 100 100" preserveAspectRatio="none" style="${s}"><line x1="${points[0]}" y1="${points[1]}" x2="${points[2]}" y2="${points[3]}" stroke="#${item.strokeColor ?? '38BDF8'}" stroke-width="${item.strokePt ?? 1.6}" vector-effect="non-scaling-stroke"/></svg>`; }
    return `<i class="r11-shape r10-${item.slot}" data-slot="${item.slot}" style="${s}"></i>`;
  };
  const renderNew = (item: R11Item, ledger: R11NewLedger) => {
    const s = r11RectStyle(item); const style = item.style ?? {};
    if (item.primitive === 'text' || item.primitive === 'annotation') return `<span class="r11-text" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" style="${s};color:#${style.color ?? '10213E'};font-weight:${style.bold ? 800 : 400};text-align:${style.align ?? 'left'}">${esc(item.text ?? '')}</span>`;
    if (item.primitive === 'connector') { const points = style.lineDirection === 'up' ? ['0', '100', '100', '0'] : style.lineDirection === 'down' ? ['0', '0', '100', '100'] : ['0', '50', '100', '50']; return `<svg class="r11-connector" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" viewBox="0 0 100 100" preserveAspectRatio="none" style="${s}"><line x1="${points[0]}" y1="${points[1]}" x2="${points[2]}" y2="${points[3]}" stroke="#${style.line ?? '38BDF8'}" stroke-width="${style.lineWidth ?? 1.6}" vector-effect="non-scaling-stroke"/></svg>`; }
    if (item.primitive === 'chart' && item.chartRef) { const chart = ledger.charts![item.chartRef]!; const series = chart.series[0]!; return `<div class="r11-chart" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" style="${s}"><div class="r11-chart-bars">${chart.categories.map((category, index) => { const value = series.values[index]!; const height = (value - chart.min) / (chart.max - chart.min) * 100; return `<div class="r11-chart-column"><strong style="font-size:${chart.dataLabelFontPt}pt">${value}</strong><i><em style="height:${height}%"></em></i><b style="font-size:${chart.axisLabelFontPt}pt">${esc(category)}</b></div>`; }).join('')}</div></div>`; }
    const shapeClass = style.shape === 'parallelogram' ? 'r11-parallelogram' : style.shape === 'diamond' ? 'r11-diamond' : '';
    return `<i class="r11-shape ${shapeClass}" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" style="${s};background:#${style.fill ?? 'EAF2FF'};border:${style.lineWidth ?? .7}px solid #${style.line ?? style.fill ?? 'B9CCEF'};opacity:${style.transparency ? 1 - style.transparency / 100 : 1}"></i>`;
  };
  const slides = R11_BLUEPRINT_IDS.map((id, index) => {
    const ledger = spec.visualSystemId === 'clean-geometric' ? createProductionR11Ledger(id, spec.slides[index]!) : createR11Ledger(id);
    const accepted = ledger.blueprint === 'opener' || ledger.blueprint === 'comparison' || ledger.blueprint === 'capability-matrix';
    const background = accepted ? 'FFFFFF' : (ledger as R11NewLedger).background;
    const items = [...ledger.items].sort((a, b) => a.z - b.z).map(item => accepted ? renderR10(item as R10Item, (ledger as R10Ledger).matrix) : renderNew(item as R11Item, ledger as R11NewLedger)).join('');
    return `<section class="r11-slide ${accepted ? 'r11-accepted' : ''}" data-blueprint="${id}" style="background:#${background}">${items}</section>`;
  }).join('');
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#dfe9fb;font-family:Aptos,"Microsoft YaHei",sans-serif}main{display:grid;gap:20px;padding:20px}.r11-slide{position:relative;width:1280px;height:720px;margin:auto;color:#10213e;overflow:hidden;box-shadow:0 16px 36px #10213e28}.r11-text,.r11-shape,.r11-connector,.r11-chart,.r10-table,.r10-icon{position:absolute;box-sizing:border-box}.r11-text{line-height:1.2;white-space:pre-line;overflow:hidden}.r11-parallelogram{clip-path:polygon(11% 0,100% 0,89% 100%,0 100%)}.r11-diamond{transform:rotate(45deg)}.r11-chart{padding:18px 10px}.r11-chart-bars{display:flex;align-items:stretch;gap:18px;height:100%;border-bottom:1px solid #dce7f7}.r11-chart-column{display:grid;grid-template-rows:24px 1fr 42px;align-items:end;justify-items:center;flex:1;min-width:0}.r11-chart-column i{display:flex;align-items:flex-end;width:52%;height:100%;background:#eaf2ff}.r11-chart-column em{display:block;width:100%;background:#0b5fff}.r11-chart-column strong{color:#0b5fff}.r11-chart-column b{text-align:center;line-height:1.1}.r10-text[data-slot=title]{font-weight:800;letter-spacing:-.05em}.r10-text[data-slot*=head],.r10-text[data-slot=signal-value],.r10-text[data-slot=interpretation-metric],.r10-text[data-slot=decision-count],.r10-text[data-slot=decision-claim]{font-weight:800}.r10-text[data-slot^=decision-]{color:#fff!important}.r10-decision-plane{background:#0b5fff!important;border:0!important;clip-path:polygon(10% 0,100% 0,90% 100%,0 100%)}.r10-option-b-rail,.r10-interpretation-bar-value,.r10-takeaway{background:#0b5fff!important;border-color:#0b5fff!important}.r10-row-one-rule,.r10-row-two-rule,.r10-row-three-rule{background:#b9ccef!important;border:0!important}.r10-interpretation-bar-track{background:#fff!important;border-color:#b9ccef!important}.r10-icon svg{width:100%;height:100%}.r10-table{border-collapse:collapse;font-size:16pt}.r10-table caption{caption-side:bottom;font-size:0}.r10-table th{background:#0b5fff;color:#fff;font-weight:700}.r10-table td,.r10-table th{border:1px solid #b9ccef;padding:9px;text-align:left}.r10-table tbody th{background:#eaf2ff;color:#10213e}.r10-table tr:nth-child(even) td{background:#eaf2ff}.r10-table .r10-hot-cell{background:#d8e6ff!important;font-weight:800}</style><body><main>${slides}</main></body></html>`;
}

function renderCleanGeometricR10Preview(spec: SlideSpec): string {
  const esc=escapeHtml; const ids=['opener','comparison','capability-matrix'] as const;
  const render=(item:R10Item, matrix?:ReturnType<typeof createR10Ledger>['matrix'])=>{const s=`left:${item.rect.x/13.333*100}%;top:${item.rect.y/7.5*100}%;width:${item.rect.w/13.333*100}%;height:${item.rect.h/7.5*100}%;font-size:${item.fontPt??16}pt;z-index:${item.z}`; if(item.primitive==='text'||item.primitive==='annotation')return `<span class="r10-text" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" style="${s}">${esc(item.text??'')}</span>`;if(item.primitive==='table'&&matrix)return `<table class="r10-table" data-slot="${item.slot}" aria-label="${esc(matrix.accessibleName)}" data-source="${esc(matrix.source)}" style="${s}"><caption>${esc(matrix.disclaimer)}</caption><thead><tr>${matrix.headers.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${matrix.rows.map((row,rowIndex)=>`<tr>${row.map((x,i)=>i===0?`<th scope="row">${esc(x)}</th>`:`<td class="${rowIndex===1&&i===1?'r10-hot-cell':''}">${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;if(item.primitive==='icon')return `<i class="r10-icon" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" style="${s}">${R10_TABLER_CHART_LINE_SVG}</i>`;if(item.primitive==='connector'){const points=item.lineDirection==='up'?['0','100','100','0']:item.lineDirection==='down'?['0','0','100','100']:['0','50','100','50'];return `<svg class="r10-connector" data-slot="${item.slot}" aria-label="${esc(item.accessibleName)}" viewBox="0 0 100 100" preserveAspectRatio="none" style="${s}"><line x1="${points[0]}" y1="${points[1]}" x2="${points[2]}" y2="${points[3]}" stroke="#${item.strokeColor??'38BDF8'}" stroke-width="${item.strokePt??1.6}" vector-effect="non-scaling-stroke"/></svg>`;}return `<i class="r10-shape r10-${item.slot}" data-slot="${item.slot}" style="${s}"></i>`};
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>body{margin:0;background:#dfe9fb;font-family:Aptos,"Microsoft YaHei",sans-serif}.r10-slide{position:relative;width:1280px;height:720px;margin:20px auto;background:#fff;color:#10213e;overflow:hidden}.r10-text,.r10-shape,.r10-table,.r10-icon,.r10-connector{position:absolute;box-sizing:border-box}.r10-text{line-height:1.2}.r10-text[data-slot=title]{font-weight:800;letter-spacing:-.05em}.r10-text[data-slot*=head],.r10-text[data-slot=claim],.r10-text[data-slot=signal-value],.r10-text[data-slot=interpretation-metric],.r10-text[data-slot=decision-count],.r10-text[data-slot=decision-claim]{font-weight:800}.r10-text[data-slot^=decision-]{color:#fff}.r10-shape{background:#eaf2ff;border:1px solid #b9ccef}.r10-decision-plane{background:#0b5fff;border:0;clip-path:polygon(10% 0,100% 0,90% 100%,0 100%)}.r10-option-b-rail,.r10-interpretation-bar-value,.r10-takeaway{background:#0b5fff;border-color:#0b5fff}.r10-row-one-rule,.r10-row-two-rule,.r10-row-three-rule{background:#b9ccef;border:0}.r10-interpretation-bar-track{background:#fff;border-color:#b9ccef}.r10-icon{color:#0b5fff}.r10-icon svg{width:100%;height:100%}.r10-table{border-collapse:collapse;font-size:16pt}.r10-table caption{caption-side:bottom;font-size:0}.r10-table th{background:#0b5fff;color:#fff;font-weight:700}.r10-table td,.r10-table th{border:1px solid #b9ccef;padding:9px;text-align:left}.r10-table tbody th{background:#eaf2ff;color:#10213e}.r10-table tr:nth-child(even) td{background:#eaf2ff}.r10-table .r10-hot-cell{background:#d8e6ff!important;font-weight:800}</style>${ids.map(id=>{const l=createR10Ledger(id);return `<section class="r10-slide" data-blueprint="${id}">${[...l.items].sort((a,b)=>a.z-b.z).map(item=>render(item,l.matrix)).join('')}</section>`}).join('')}`;
}

function renderExecutiveEditorialV2BPreview(spec: SlideSpec): string {
  return renderV2B2LedgerPreview(spec);
  /* v2-b2-legacy-preview-unreachable
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette; const esc = escapeHtml;
  const roles = spec.designCompiler!.pages.map((page) => page.role);
  const dark = new Set(['hero-cover', 'narrative-core-claim', 'comparison', 'capability-matrix', 'roadmap', 'closing']);
  const copy = (role: string, slide: SlideSpecSlide, i: number) => {
    if (role === 'data-evidence') return `<div class="metric">${esc(slide.metrics?.[0]?.value ?? '3.2×')}</div><div class="chain">${['统一判断','沉淀规则','复用组件','形成系统'].map((x,n)=>`<div><b>0${n+1}</b><strong>${x}</strong><span>${['同一语言理解取舍','经验成为可调用规则','模块减少重复决策','效率沉淀为壁垒'][n]}</span></div>`).join('')}</div>`;
    if (role === 'comparison') return `<div class="compare"><section><b>一次性制作</b><p>经验在个人</p><p>每次重新判断</p><p>交付不可预测</p></section><i></i><section><b>可复用系统</b><p>规则进入团队</p><p>组件可被调用</p><p>质量可被审阅</p></section></div>`;
    if (role === 'capability-matrix') return `<div class="matrix"><span></span>${['品牌策略','网格工程','场景适配'].map(x=>`<b>${x}</b>`).join('')}${['洞察判断','规范自动化','效果归因'].flatMap((r,ri)=>[`<b>${r}</b>`,...['定义方向','建立规则','形成场景'].map((x,ci)=>`<i class="${ri===1&&ci===1?'hot':''}">${x}</i>`)]).join('')}</div>`;
    if (role === 'process-architecture') return `<div class="process" style="left:5.5%;top:40%;width:89%;display:grid;grid-template-columns:repeat(4,1fr);gap:2.2%;align-items:stretch">${[['输入','问题 / 材料 / 限制','明确边界'],['判断门','目标 / 证据 / 风险','决定是否继续'],['规则与组件','规则 / 组件 / 资产','可被下一次调用'],['输出与交付','PPTX / 预览 / 审阅','留下复盘依据']].map((x,n)=>`<div style="width:auto;aspect-ratio:auto;display:block;min-height:142px;padding:16px;border-radius:0;background:${n===1?'var(--lime)':'#fcfbf7'};color:${n===1?'var(--ink)':'var(--moss)'}"><i style="display:block;font-size:10px;color:var(--coral);font-style:normal">0${n+1}</i><b style="display:block;margin-top:12px;font-size:19px">${x[0]}</b><span style="display:block;margin-top:14px;font-size:13px">${x[1]}</span><strong style="display:block;margin-top:13px;font-size:12px;color:var(--coral)">${x[2]}</strong></div>`).join('')}</div>`;
    if (role === 'roadmap') return `<div class="roadmap">${['定义','试点','规模化'].map((x,n)=>`<div><i>0${n+1}</i><b>${x}</b><span>${['明确语言与边界','验证模板与协作','形成组织资产'][n]}</span></div>`).join('')}</div>`;
    if (role === 'visual-synthesis') return `<div class="synthesis" style="position:absolute;left:6%;top:39%;width:87%;display:grid;gap:16px">${[['01 共同语言','定义：让判断、层级和信号被团队共同理解','减少解释成本'],['02 可复用资产','规则、组件、示例与版式可被下一次调用','缩短交付时间'],['03 组织结果','质量、效率与复盘依据形成可度量的改进','持续校正投入']].map((x,n)=>`<div style="display:grid;grid-template-columns:22% 52% 26%;align-items:center;min-height:58px;padding:12px 16px;border:1px solid var(--line);background:${n===1?'#e7f0da':'#fcfbf7'}"><b style="font-size:16px;color:var(--moss)">${x[0]}</b><span style="font-size:13px">${x[1]}</span><strong style="font-size:13px;color:var(--coral)">${x[2]}</strong></div>`).join('')}</div>`;
    if (role === 'hero-cover') return `<div class="photo" style="background-image:linear-gradient(90deg,#102a2866,#102a2811),url('${executiveEditorialHeroPhotoDataUri()}')"></div><div class="hero-shape">${executiveHeroVisualSvg()}</div><p class="takeaway">${esc(spec.designCompiler!.pages[i]!.takeaway)}</p>`;
    if (role === 'narrative-opening' || role === 'narrative-core-claim') return `<div class="prose"><p>${esc(slide.editorialText?.body ?? '当判断被共同理解，视觉不再是最后一步的装饰，而是让团队把注意力放回真正重要的问题。')}</p><q>${esc(slide.editorialText?.pullQuote ?? '“经验必须能够被下一次调用。”')}</q></div>`;
    if (role === 'closing') return `<div class="next">NEXT<br>MOVE</div><p class="takeaway">从一个清晰的问题开始。</p>`;
    return '';
  };
  const slides = spec.slides.map((slide, i) => { const role = roles[i]!; return `<section class="slide ${dark.has(role)?'dark':'light'} role-${role}" data-style="executive-editorial" data-role="${role}" data-wireframe="${esc(spec.designCompiler!.pages[i]!.wireframe.id)}"><em>${esc(role.replaceAll('-', ' / ').toUpperCase())}</em><small>${String(i+1).padStart(2,'0')} / 10</small><h1>${esc(slide.title)}</h1><h2>${esc(slide.subtitle ?? '')}</h2>${copy(role,slide,i)}<footer>TL / EDITORIAL</footer></section>`; }).join('');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(spec.title)} - V2-B review</title></head><body>${slides}</body></html>`;
  */
}

function renderV2B2LedgerPreview(spec: SlideSpec): string {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  const esc = escapeHtml;
  const dark = new Set(['hero-cover', 'narrative-core-claim', 'comparison', 'capability-matrix', 'roadmap', 'closing']);
  const slides = spec.slides.map((slide, index) => {
    const page = spec.designCompiler!.pages[index]!;
    const plan = createV2B2RenderPlan(page, slide);
    const nodes = plan.nodes.map((node) => {
      const style = `left:${node.rect.x / 13.333 * 100}%;top:${node.rect.y / 7.5 * 100}%;width:${node.rect.w / 13.333 * 100}%;height:${node.rect.h / 7.5 * 100}%;font-size:${node.fontPt ?? 8}pt`;
      if (node.kind === 'container' || node.kind === 'node') return `<i class="ledger-box ${node.shape === 'chevron' ? 'ledger-chevron' : ''} ${node.shape === 'focus' ? 'ledger-focus' : ''}" data-node="${node.id}" style="${style}"></i>`;
      if (node.kind === 'connector') return `<i class="ledger-connector" data-node="${node.id}" style="${style}"></i>`;
      const text = node.id === 'chrome-number' ? `${String(index + 1).padStart(2, '0')} / 10` : node.text ?? '';
      return `<span class="ledger-text ${node.semantic ? 'semantic' : 'chrome'}" data-node="${node.id}" style="${style}">${esc(text)}</span>`;
    }).join('');
    const track = ['narrative-core-claim', 'comparison', 'capability-matrix', 'process-architecture', 'visual-synthesis'].includes(page.role) ? 'text' : 'showcase';
    return `<section class="slide ${dark.has(page.role) ? 'dark' : 'light'} track-${track} role-${page.role}" data-style="executive-editorial" data-track="${track}" data-role="${page.role}">${nodes}<footer>TL / EDITORIAL</footer></section>`;
  }).join('');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(spec.title)} - V2-C review</title><style>:root{--ink:#${t.ink};--paper:#${t.paper};--moss:#${t.moss};--lime:#${t.lime};--coral:#${t.coral};--mist:#${t.mist};--line:#${t.line}}*{box-sizing:border-box}body{margin:0;background:#dce3dd;font-family:"Microsoft YaHei",Arial,sans-serif}main{display:grid;gap:22px;max-width:1280px;margin:auto;padding:22px}.slide{position:relative;aspect-ratio:16/9;overflow:hidden;box-shadow:0 18px 46px #102a2840}.dark{background:var(--ink);color:var(--paper)}.light{background:var(--paper);color:var(--ink)}.ledger-text,.ledger-box,.ledger-connector{position:absolute}.ledger-text{line-height:1.2;overflow:hidden}.ledger-text.semantic{font-family:"Microsoft YaHei",Arial,sans-serif}.ledger-text[data-node="title"]{font-weight:800;letter-spacing:-.06em}.ledger-text[data-node$="-claim"],.ledger-text[data-node$="-title"]{font-weight:800}.chrome{font-size:8pt!important;letter-spacing:.14em;font-weight:800;color:var(--mist)}.light .chrome{color:var(--moss)}.ledger-box{border:1px solid var(--line);background:#fcfbf7}.dark .ledger-box{background:#183c36;border-color:#75a18e}.ledger-focus{background:var(--lime)!important;border-color:var(--lime)!important}.ledger-connector{background:var(--coral)}.ledger-chevron{clip-path:polygon(0 0,88% 0,100% 50%,88% 100%,0 100%,8% 50%)}.track-text .ledger-box{background:transparent;border-width:1px}.track-text .ledger-text[data-node$="-action"]{font-weight:700;letter-spacing:.04em}.track-text[data-role="comparison"] .ledger-box{background:transparent}.track-text[data-role="capability-matrix"] .ledger-box{background:#fcfbf7}.track-text[data-role="capability-matrix"] .ledger-focus{background:var(--lime)!important}.track-showcase .ledger-box{border-radius:0;background:transparent;border:1px solid var(--line)}.track-showcase .ledger-text[data-node="showcase-takeaway"]{font-weight:800;letter-spacing:-.035em}.track-showcase .ledger-box[data-node="showcase-anchor"]{background:#e7f0da}.dark.track-showcase .ledger-box[data-node="showcase-anchor"]{background:#2c6758}footer{position:absolute;left:5.25%;bottom:5%;font-size:8pt;letter-spacing:.14em;font-weight:800;color:var(--mist)}.light footer{color:var(--moss)}@media(max-width:720px){main{padding:0;gap:8px}.slide{box-shadow:none}}</style></head><body><main>${slides}</main></body></html>`;
}

/** V3 consumes the same exact geometry ledger as the native PPTX path. */
function renderExecutiveEditorialV3Preview(spec: SlideSpec): string {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  const esc = escapeHtml;
  const slides = spec.slides.map((slide, index) => {
    const page = spec.designCompiler!.pages[index]!;
    const v4 = isExecutiveEditorialV4(spec); const plan = v4 ? createV4RenderPlan(page, slide) : createV3RenderPlan(page, slide);
    const dark = ['decision-editorial-split', 'process-evidence-rail', 'case-bento', 'photo-overlay-hero', 'restrained-closing'].includes(page.pageDesignBrief!.composition);
    const nodes = plan.nodes.map((node) => {
      const style = `left:${node.rect.x / 13.333 * 100}%;top:${node.rect.y / 7.5 * 100}%;width:${node.rect.w / 13.333 * 100}%;height:${node.rect.h / 7.5 * 100}%;font-size:${node.fontPt ?? 8}pt`;
      if (v4 && node.id === 'photo-anchor') return '';
      if (node.kind === 'container' || node.kind === 'node') return `<i class="v3-box ${node.shape === 'chevron' ? 'v3-chevron' : ''} ${node.shape === 'focus' ? 'v3-focus' : ''}" data-node="${node.id}" style="${style}"></i>`;
      if (node.kind === 'connector') return `<i class="v3-connector" data-node="${node.id}" style="${style}"></i>`;
      const value = node.id === 'chrome-number' ? `${String(index + 1).padStart(2, '0')} / ${v4 ? '10' : '06'}` : node.text ?? '';
      return `<span class="v3-text ${node.semantic ? 'semantic' : 'chrome'}" data-node="${node.id}" style="${style}">${esc(value)}</span>`;
    }).join('');
    const photoComposition = page.pageDesignBrief!.composition === 'photo-insight-split' || page.pageDesignBrief!.composition === 'photo-overlay-hero';
    const anchor = plan.nodes.find((node) => node.id === 'photo-anchor')?.rect;
    const photo = photoComposition && anchor
      ? `<i class="v3-photo" style="left:${anchor.x / 13.333 * 100}%;top:${anchor.y / 7.5 * 100}%;width:${anchor.w / 13.333 * 100}%;height:${anchor.h / 7.5 * 100}%;background-image:linear-gradient(0deg,#102a2877,#102a2800),url('${executiveEditorialHeroPhotoDataUri()}')"></i>` : '';
    return `<section class="slide ${dark ? 'dark' : 'light'} v3 ${page.pageDesignBrief!.track}" data-style="executive-editorial" data-track="${page.pageDesignBrief!.track}" data-composition="${page.pageDesignBrief!.composition}" data-role="${page.role}">${photo}${nodes}<footer>TL / EDITORIAL</footer></section>`;
  }).join('');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(spec.title)} - V3 proof</title><style>:root{--ink:#${t.ink};--paper:#${t.paper};--moss:#${t.moss};--lime:#${t.lime};--coral:#${t.coral};--mist:#${t.mist};--line:#${t.line}}*{box-sizing:border-box}body{margin:0;background:#dce3dd;font-family:"Microsoft YaHei",Arial,sans-serif}main{display:grid;gap:22px;max-width:1280px;margin:auto;padding:22px}.slide{position:relative;aspect-ratio:16/9;overflow:hidden;box-shadow:0 18px 46px #102a2840}.dark{background:var(--ink);color:var(--paper)}.light{background:var(--paper);color:var(--ink)}.v3-text,.v3-box,.v3-connector,.v3-photo{position:absolute}.v3-text{line-height:1.2;overflow:hidden;z-index:2}.v3-text[data-node="title"]{font-weight:800;letter-spacing:-.06em}.v3-text[data-node$="-claim"],.v3-text[data-node$="-label"]{font-weight:800}.chrome{font-size:8pt!important;letter-spacing:.14em;font-weight:800;color:var(--mist)}.light .chrome{color:var(--moss)}.v3-box{z-index:1;border:1px solid var(--line);background:#fcfbf7}.dark .v3-box{background:#183c36;border-color:#75a18e}.v3-focus{background:var(--lime)!important;border-color:var(--lime)!important}.v3-chevron{clip-path:polygon(0 0,86% 0,100% 50%,86% 100%,0 100%,8% 50%)}.v3-connector{background:var(--coral);z-index:0}.v3-photo{z-index:1;background-size:cover;background-position:center}.v3[data-composition="photo-insight-split"] .v3-box[data-node="photo-anchor"]{background:transparent;border:0;z-index:1}.v3[data-composition="photo-insight-split"] .v3-text[data-node="photo-anchor-overlay"]{color:var(--paper);font-weight:800}.v3[data-composition="data-narrative"] .v3-box[data-node^="data-bar"]{background:var(--moss)}.v3[data-composition="data-narrative"] .v3-focus[data-node="data-bar-4"]{background:var(--coral)!important}.v3[data-composition="case-bento"] .v3-box[data-node="case-main"]{background:var(--moss);border-color:var(--moss)}.v3[data-composition="case-bento"] .v3-box[data-node="case-main"]~.v3-text{color:inherit}footer{position:absolute;left:5.25%;bottom:5%;font-size:8pt;letter-spacing:.14em;font-weight:800;color:var(--mist)}.light footer{color:var(--moss)}@media(max-width:720px){main{padding:0;gap:8px}.slide{box-shadow:none}}</style></head><body><main>${slides}</main></body></html>`;
}

function renderExecutiveEditorialPreview(spec: SlideSpec): string {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  const c = EXECUTIVE_EDITORIAL_VISUAL_CONTENT;
  const esc = escapeHtml;
  const { hero, evidence } = EXECUTIVE_EDITORIAL_GEOMETRY;
  const signalPanel = `left:${executivePercent(evidence.panel.x, 'x')}%;top:${executivePercent(evidence.panel.y, 'y')}%;width:${executivePercent(evidence.panel.w, 'x')}%;height:${executivePercent(evidence.panel.h, 'y')}%`;
  const heroPhotoStyle = `left:${executivePercent(hero.photo.x, 'x')}%;top:${executivePercent(hero.photo.y, 'y')}%;width:${executivePercent(hero.photo.w, 'x')}%;height:${executivePercent(hero.photo.h, 'y')}%`;
  const heroOverlayStyle = `left:${executivePercent(hero.overlay.x, 'x')}%;top:${executivePercent(hero.overlay.y, 'y')}%;width:${executivePercent(hero.overlay.w, 'x')}%;height:${executivePercent(hero.overlay.h, 'y')}%`;
  const heroCreditStyle = `left:${executivePercent(hero.credit.x, 'x')}%;top:${executivePercent(hero.credit.y, 'y')}%;width:${executivePercent(hero.credit.w, 'x')}%;height:${executivePercent(hero.credit.h, 'y')}%`;
  const matrix = c.matrix.cells.map((cell, index) => `<span class="m-${index + 1}"><i>${String(index + 1).padStart(2, '0')}</i>${esc(cell)}</span>`).join('');
  const pages = spec.designCompiler!.pages;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(spec.title)} - V2-A review</title><style>
  :root{--ink:#${t.ink};--paper:#${t.paper};--moss:#${t.moss};--lime:#${t.lime};--coral:#${t.coral};--mist:#${t.mist};--line:#${t.line}}*{box-sizing:border-box}body{margin:0;background:#dce3dd;color:var(--ink);font-family:"Microsoft YaHei",Arial,sans-serif}main{display:grid;gap:22px;max-width:1280px;margin:auto;padding:22px}.slide{position:relative;aspect-ratio:16/9;overflow:hidden;box-shadow:0 18px 46px #102a2840}.eyebrow,.foot{position:absolute;font-size:10px;letter-spacing:.16em;font-weight:800}.foot{bottom:4.7%;left:5%;color:var(--mist)}.no{position:absolute;right:5%;bottom:4.6%;font-size:11px;font-weight:800}.hero{background:var(--ink);color:var(--paper);padding:9% 5%}.hero-photo{position:absolute;background-position:center;background-size:cover}.hero h1{position:relative;z-index:2;margin:5% 0 2%;max-width:58%;font-size:clamp(31px,4vw,66px);line-height:1.12;letter-spacing:-.06em}.hero .sub{max-width:45%;font-size:17px;color:var(--mist)}.hero .claim{margin-top:6%;width:43%;font-size:21px;font-weight:800;line-height:1.45}.hero .shape{position:absolute;z-index:1}.hero .credit{position:absolute;z-index:2;text-align:center;font-size:9px;color:var(--mist)}.evidence{background:var(--paper);padding:7% 5%}.evidence h2,.matrix h2{margin:4% 0 1%;font-size:clamp(26px,3vw,46px);letter-spacing:-.06em}.sub{font-size:13px;color:var(--moss)}.metric{position:absolute;left:5%;top:41%;font-size:clamp(48px,6vw,96px);font-weight:900;color:var(--moss);letter-spacing:-.09em}.metric-label{position:absolute;left:5%;top:60%;width:19%;font-size:14px;font-weight:800}.takeaway{position:absolute;left:5%;top:74%;width:22%;font-size:16px;line-height:1.45;font-weight:800}.signal-rule{position:absolute;left:5%;top:63%;height:4px;width:17%;background:var(--coral)}.signal{position:absolute;padding:3.2%;background:#fcfbf7;border:1px solid #9db7aa80}.signal .kicker{font-size:9px;letter-spacing:.14em;font-weight:800;color:var(--coral)}.signal .chain-title{display:block;margin-top:8px;font-size:18px;line-height:1.25}.signal .chain{margin-top:22px}.signal .chain-row{display:grid;grid-template-columns:42px 132px 1fr;align-items:center;min-height:36px;border-bottom:1px solid #9db7aa78;font-size:12px}.signal .chain-row:last-child{border-bottom:3px solid var(--lime)}.signal .chain-no{font-size:10px;font-weight:800;color:var(--coral)}.signal .chain-key{font-weight:800}.signal .chain-copy{color:var(--moss)}.matrix{background:var(--moss);color:var(--paper);padding:7% 5%}.matrix .sub{color:var(--mist)}.matrix .map-mark{position:absolute;left:5%;top:35%;font-size:clamp(28px,3vw,44px);font-weight:900;color:var(--lime);letter-spacing:-.08em}.matrix .map-caption{position:absolute;left:5%;top:48%;font-size:10px;letter-spacing:.16em;color:var(--mist);font-weight:800;line-height:1.55}.matrix .axis{position:absolute;left:28.6%;top:32%;height:46%;width:2px;background:var(--lime)}.matrix .heads{position:absolute;left:31%;top:29%;width:61%;display:grid;grid-template-columns:2.17fr 1.82fr 2.86fr;color:var(--lime);font-size:12px;font-weight:800}.matrix .heads span:not(:first-child){text-align:center}.matrix .rows{position:absolute;left:15.5%;top:34%;height:38%;display:grid;grid-template-rows:.86fr 1.24fr .98fr;align-items:center;width:12%;font-weight:800;text-align:right}.matrix .grid{position:absolute;left:31%;top:34%;width:61%;height:38%;display:grid;grid-template-columns:2.17fr 1.82fr 2.86fr;grid-template-rows:.86fr 1.24fr .98fr;gap:6px}.matrix .grid span{display:flex;align-items:center;gap:8px;padding:10px;background:#2c6758c7;border:1px solid #75a18e;color:var(--paper);font-size:12px;font-weight:700}.matrix .grid i{font-style:normal;color:var(--lime);font-size:9px}.matrix .grid .m-5{background:var(--lime);color:var(--ink);font-weight:900}.matrix .grid .m-5 i{color:var(--moss)}.matrix .baseline{position:absolute;left:31%;top:79%;width:51%;height:1px;background:var(--line)}.matrix .matrix-takeaway{position:absolute;left:5%;top:82%;font-size:18px;font-weight:800;max-width:68%}.narrative{background:var(--ink);color:var(--paper);padding:9% 5%}.narrative h2{margin:6% 0 2%;width:74%;font-size:clamp(32px,4vw,58px);letter-spacing:-.06em}.narrative .rule{width:11%;height:4px;background:var(--coral)}.narrative .claim{margin-top:6%;width:54%;font-size:19px;line-height:1.52;font-weight:700}.narrative .pull-quote{position:absolute;left:69%;top:46%;width:25%;border-left:2px solid var(--lime);padding-left:28px;color:var(--lime);font-size:22px;line-height:1.35;font-weight:800;font-style:italic}.narrative .marginalia{position:absolute;left:71%;top:73%;width:21%;font-size:11px;line-height:1.45;color:var(--mist)}.light-foot{color:var(--moss)}.hero .eyebrow,.matrix .eyebrow,.narrative .eyebrow{color:var(--lime)}.evidence .eyebrow{color:var(--coral)}.hero .no,.matrix .no,.narrative .no{color:var(--lime)}.evidence .no{color:var(--moss)}@media(max-width:720px){main{padding:0;gap:8px}.slide{box-shadow:none}.hero h1{font-size:30px}.signal{font-size:9px}.metric{font-size:45px}.matrix h2,.evidence h2{font-size:23px}.narrative .pull-quote{font-size:15px}}
  </style></head><body><main><style>.evidence-note{position:absolute;left:5%;bottom:5.7%;font-size:8px;color:var(--moss)}</style>
  <section class="slide hero" data-style="executive-editorial" data-role="hero-cover" data-wireframe="${esc(pages[0]!.wireframe.id)}"><div class="hero-photo" style="${heroPhotoStyle};background-image:linear-gradient(90deg,#102a284d 0%,#102a284d 100%),url('${executiveEditorialHeroPhotoDataUri()}')"></div><div class="shape" style="${heroOverlayStyle}">${executiveHeroVisualSvg()}</div><div class="eyebrow">STRATEGY / DESIGN SYSTEM</div><h1>${esc(spec.slides[0]!.title)}</h1><p class="sub">${esc(spec.slides[0]!.subtitle ?? '')}</p><p class="claim">${esc(pages[0]!.takeaway)}</p><div class="credit" style="${heroCreditStyle}">${esc(c.heroPhotoCredit)}</div><div class="foot">TL / EDITORIAL</div><div class="no">01 / 03</div></section>
  <section class="slide evidence" data-style="executive-editorial" data-role="data-evidence" data-wireframe="${esc(pages[1]!.wireframe.id)}"><div class="eyebrow">证据 / 示例基准</div><h2>${esc(spec.slides[1]!.title)}</h2><p class="sub">${esc(spec.slides[1]!.subtitle ?? '')}</p><div class="metric">${esc(spec.slides[1]!.metrics![0]!.value)}</div><div class="metric-label">${esc(spec.slides[1]!.metrics![0]!.label)}</div><div class="signal-rule"></div><p class="takeaway">${esc(c.evidence.annotation)}</p><div class="signal" style="${signalPanel}"><div class="kicker">${esc(c.evidence.kicker)}</div><b class="chain-title">增长不是一张趋势图，而是一条被团队复用的工作链。</b><div class="chain">${c.evidence.stages.map((stage,i)=>`<div class="chain-row"><span class="chain-no">${String(i + 1).padStart(2, '0')}</span><span class="chain-key">${esc(stage)}</span><span class="chain-copy">${esc(['让目标与取舍被同一种语言理解', '把一次经验转成可调用的规则', '让成熟模块减少重复决策', '将交付效率沉淀为竞争壁垒'][i]!)}</span></div>`).join('')}</div></div><div class="evidence-note">示例数据仅用于版式与叙事测试，不构成业务事实。</div><div class="no">02 / 03</div></section>
  <section class="slide matrix" data-style="executive-editorial" data-role="capability-matrix" data-wireframe="${esc(pages[2]!.wireframe.id)}"><div class="eyebrow">CAPABILITY MAP / 3 × 3</div><h2>${esc(spec.slides[2]!.title)}</h2><p class="sub">${esc(spec.slides[2]!.subtitle ?? '')}</p><div class="map-mark">03 × 03</div><div class="map-caption">CAPABILITY<br>MAP</div><div class="axis"></div><div class="heads">${c.matrix.columns.map(column=>`<span>${esc(column)}</span>`).join('')}</div><div class="rows">${c.matrix.rows.map(row=>`<span>${esc(row)}</span>`).join('')}</div><div class="grid">${matrix}</div><div class="baseline"></div><p class="matrix-takeaway">${esc(pages[2]!.takeaway)}</p><div class="foot">TL / EDITORIAL</div><div class="no">03 / 03</div></section>
  <section class="slide narrative" data-style="executive-editorial" data-role="narrative-core-claim" data-wireframe="${esc(pages[3]!.wireframe.id)}"><div class="eyebrow">叙事样板 / 纯文字页面</div><div class="rule"></div><h2>${esc(spec.slides[3]!.title)}</h2><p class="sub">${esc(spec.slides[3]!.subtitle ?? '')}</p><p class="claim">${esc(spec.slides[3]!.editorialText!.body)}</p><div class="pull-quote">${esc(spec.slides[3]!.editorialText!.pullQuote)}</div><aside class="marginalia">${esc(spec.slides[3]!.editorialText!.marginalia)}</aside><div class="foot">TL / EDITORIAL</div><div class="no">附页 / 文本样板</div></section>
  </main></body></html>`;
}
