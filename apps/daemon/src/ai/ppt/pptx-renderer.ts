import { createRequire } from 'node:module';
import { SCENARIO_PERSONAS, TEMPLATE_PACKS, templatePackFor } from './catalog.js';
import { chartSet, metricSet } from './content-library.js';
import { brandItems, brandLabels } from './preview.js';
import { isDarkSlide, themedSpecForSlide } from './slide-theme.js';
import { createSlidePlan, isQualityFamilyRenderable } from './quality-plan.js';
import { EXECUTIVE_EDITORIAL_TOKENS, EXECUTIVE_EDITORIAL_VISUAL_CONTENT, isExecutiveEditorial } from './design-compiler.js';
import { executiveHeroVisualDataUri } from './executive-editorial-visual.js';
import { executiveEditorialHeroPhotoDataUri } from './executive-editorial-asset.js';
import { EXECUTIVE_EDITORIAL_GEOMETRY } from './executive-editorial-geometry.js';
import { isExecutiveEditorialV2B } from './executive-editorial-v2b.js';
import { createV2B2RenderPlan } from './executive-editorial-v2b2-render-plan.js';
import { isExecutiveEditorialV3 } from './executive-editorial-v3.js';
import { createV3RenderPlan } from './executive-editorial-v3-render-plan.js';
import { isExecutiveEditorialV4 } from './executive-editorial-v4.js';
import { createV4RenderPlan } from './executive-editorial-v4-render-plan.js';
import { createR10Ledger, isCleanGeometricR10, R10_TABLER_CHART_LINE_SVG, type R10Ledger } from './clean-geometric-r10.js';
import { createR11Ledger, isCleanGeometricR11, R11_BLUEPRINT_IDS, type R11NewLedger } from './clean-geometric-r11.js';
import { createProductionR11Ledger } from './production-visual-compiler.js';
import type { SlideSpec, SlideSpecSlide } from './types.js';

const require = createRequire(import.meta.url);
const PptxGenJS = require('pptxgenjs');

const WHITE = 'FFFFFF';
const MUTED = '667085';
const LINE = 'FED7AA';

export async function renderPptx(spec: SlideSpec): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.author = 'Taolong AI';
  pptx.company = 'Taolong';
  pptx.subject = spec.title;
  pptx.title = spec.title;
  pptx.lang = spec.language;
  pptx.theme = {
    headFontFace: spec.theme.fontFamily,
    bodyFontFace: spec.theme.fontFamily,
    lang: spec.language,
  };
  pptx.defineLayout({ name: 'TAOLONG_WIDE', width: 13.333, height: 7.5 });
  pptx.layout = 'TAOLONG_WIDE';
  spec.slides.forEach((slide, index) => renderSlide(pptx, spec, slide, index));
  const raw = await pptx.write({ outputType: 'nodebuffer' });
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw as ArrayBuffer);
}

function renderQualityFamily(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide, plan: ReturnType<typeof createSlidePlan>): boolean {
  if (!isQualityFamilyRenderable(slide, plan)) return false;
  const zh = spec.language === 'zh-CN';
  const copy = (slide.bullets ?? []).filter(Boolean);
  const addCell = (cell: typeof plan.cells[number], fill: string, text: string, options: { color?: string; size?: number; label?: string; bold?: boolean } = {}) => {
    page.addShape(pptx.ShapeType.roundRect, { x: cell.x, y: cell.y, w: cell.w, h: cell.h, rectRadius: 0.08, fill: { color: fill }, line: { color: fill } });
    if (options.label) page.addText(options.label, { x: cell.x + .24, y: cell.y + .22, w: cell.w - .48, h: .18, fontFace: spec.theme.fontFamily, fontSize: 9, bold: true, color: options.color ?? WHITE, margin: 0, fit: 'shrink' });
    page.addText(text, { x: cell.x + .28, y: cell.y + (options.label ? .62 : .34), w: cell.w - .56, h: cell.h - (options.label ? .86 : .64), fontFace: spec.theme.fontFamily, fontSize: options.size ?? 16, bold: options.bold ?? true, color: options.color ?? WHITE, align: 'center', valign: 'mid', fit: 'shrink' });
  };
  if (plan.family === 'comparison' && slide.type === 'comparison') {
    page.addText(slide.title, { x: .68, y: .62, w: 11.8, h: .56, fontFace: spec.theme.fontFamily, fontSize: 26, bold: true, color: spec.theme.textColor, fit: 'shrink' });
    const labels = zh ? ['现状', '改变', '推荐'] : ['CURRENT', 'SHIFT', 'RECOMMENDED'];
    plan.cells.forEach((cell, i) => addCell(cell, i === 2 ? spec.theme.textColor : i === 1 ? spec.theme.primaryColor : 'FFF7ED', copy[i] ?? slide.title, { label: labels[i], color: i === 0 ? spec.theme.textColor : WHITE, size: i === 2 ? 22 : 18 }));
    return true;
  }
  if (plan.family === 'path' && ['process', 'timeline', 'roadmap'].includes(slide.type)) {
    page.addText(slide.title, { x: .68, y: .62, w: 11.8, h: .56, fontFace: spec.theme.fontFamily, fontSize: 26, bold: true, color: spec.theme.textColor, fit: 'shrink' });
    page.addShape(pptx.ShapeType.line, { x: 1.55, y: 3.55, w: 10.25, h: 0, line: { color: spec.theme.primaryColor, width: 2 } });
    plan.cells.forEach((cell, i) => {
      const fill = i === 0 || i === plan.cells.length - 1 ? spec.theme.primaryColor : i % 2 ? spec.theme.textColor : 'FFF7ED';
      addCell(cell, fill, copy[i] ?? `${i + 1}`, { label: `${String(i + 1).padStart(2, '0')} / ${zh ? '节点' : 'NODE'}`, color: fill === 'FFF7ED' ? spec.theme.textColor : WHITE, size: i === 0 ? 18 : 13 });
    });
    return true;
  }
  if (plan.family === 'ecosystem' && ['matrix', 'case-study'].includes(slide.type)) {
    page.addText(slide.title, { x: .68, y: .62, w: 11.8, h: .56, fontFace: spec.theme.fontFamily, fontSize: 26, bold: true, color: spec.theme.textColor, fit: 'shrink' });
    const hero = plan.cells[0]!;
    plan.cells.slice(1).forEach((cell) => page.addShape(pptx.ShapeType.line, { x: hero.x + hero.w / 2, y: hero.y + hero.h / 2, w: cell.x + cell.w / 2 - (hero.x + hero.w / 2), h: cell.y + cell.h / 2 - (hero.y + hero.h / 2), line: { color: 'CBD5E1', width: 1.2 } }));
    plan.cells.forEach((cell, i) => addCell(cell, i === 0 ? spec.theme.textColor : i === plan.cells.length - 1 ? spec.theme.primaryColor : 'FFF7ED', copy[i] ?? (i === 0 ? slide.title : `${zh ? '能力' : 'Capability'} ${i}`), { label: i === 0 ? (zh ? '核心系统' : 'CORE SYSTEM') : undefined, color: i === 1 || i === 2 || i === 3 ? spec.theme.textColor : WHITE, size: i === 0 ? 22 : 13 }));
    return true;
  }
  if (plan.family === 'data' && (slide.type === 'chart' || slide.type === 'big-number')) {
    page.addText(slide.title, { x: .68, y: .62, w: 11.8, h: .56, fontFace: spec.theme.fontFamily, fontSize: 26, bold: true, color: spec.theme.textColor, fit: 'shrink' });
    const metrics = slide.metrics?.length ? slide.metrics : metricSet(spec.scenario, zh);
    const chart = slide.chart ?? chartSet(spec.scenario, zh);
    const hero = plan.cells[0]!;
    addCell(hero, spec.theme.textColor, metrics[0]?.value ?? `${Math.max(...chart.values, 1)}%`, { label: zh ? '关键读数' : 'KEY SIGNAL', size: 40 });
    const evidence = plan.cells[1]!;
    page.addShape(pptx.ShapeType.roundRect, { x: evidence.x, y: evidence.y, w: evidence.w, h: evidence.h, rectRadius: .08, fill: { color: WHITE }, line: { color: LINE } });
    const max = Math.max(...chart.values, 1);
    chart.values.slice(0, 5).forEach((value, i) => {
      const x = evidence.x + .45 + i * ((evidence.w - 1) / 5);
      const height = Math.max(.32, (evidence.h - 1.25) * value / max);
      page.addShape(pptx.ShapeType.rect, { x, y: evidence.y + evidence.h - .48 - height, w: .55, h: height, fill: { color: i === 0 ? spec.theme.primaryColor : 'FDBA74' }, line: { color: i === 0 ? spec.theme.primaryColor : 'FDBA74' } });
      page.addText(`${value}%`, { x: x - .18, y: evidence.y + evidence.h - .68 - height, w: .9, h: .16, fontFace: spec.theme.fontFamily, fontSize: 8.5, bold: true, color: spec.theme.textColor, align: 'center', margin: 0 });
    });
    addCell(plan.cells[2]!, spec.theme.primaryColor, copy[0] ?? slide.subtitle ?? (zh ? '用趋势数据支持下一步判断' : 'Use the signal to decide the next move'), { size: 13 });
    return true;
  }
  if (plan.family === 'focus' && (slide.type === 'content' || slide.type === 'agenda')) {
    page.addText(slide.title, { x: .68, y: .62, w: 11.8, h: .56, fontFace: spec.theme.fontFamily, fontSize: 26, bold: true, color: spec.theme.textColor, fit: 'shrink' });
    addCell(plan.cells[0]!, spec.theme.textColor, copy[0] ?? slide.subtitle ?? slide.title, { label: zh ? '本页主张' : 'THE POINT', size: 28 });
    addCell(plan.cells[1]!, 'FFF7ED', copy[1] ?? (zh ? '用一个证据强化判断' : 'One proof strengthens the case'), { color: spec.theme.textColor, label: zh ? '证据' : 'EVIDENCE', size: 15 });
    addCell(plan.cells[2]!, spec.theme.primaryColor, copy[2] ?? (zh ? '明确下一步行动' : 'Make the next action explicit'), { label: zh ? '下一步' : 'NEXT', size: 15 });
    return true;
  }
  return false;
}

function renderSlide(pptx: any, spec: SlideSpec, slide: SlideSpecSlide, index: number) {
  const page = pptx.addSlide();
  if (isCleanGeometricR11(spec)) { renderCleanGeometricR11Slide(pptx, page, spec, index); return; }
  if (isCleanGeometricR10(spec)) { renderCleanGeometricR10Slide(pptx,page,spec,index); return; }
  if (isExecutiveEditorialV4(spec)) {
    renderExecutiveEditorialV3Slide(pptx, page, spec, slide, index);
    return;
  }
  if (isExecutiveEditorialV3(spec)) {
    renderExecutiveEditorialV3Slide(pptx, page, spec, slide, index);
    return;
  }
  if (isExecutiveEditorialV2B(spec)) {
    renderExecutiveEditorialV2BSlide(pptx, page, spec, slide, index);
    return;
  }
  if (isExecutiveEditorial(spec)) {
    renderExecutiveEditorialSlide(pptx, page, spec, slide, index);
    return;
  }
  const layout = slide.type;
  const dark = isDarkSlide(spec, layout, index);
  const themedSpec = themedSpecForSlide(spec, dark);
  const theme = themedSpec.theme;
  page.background = { color: dark ? theme.textColor : theme.backgroundColor };
  drawBackdrop(pptx, page, themedSpec, dark);
  drawChrome(pptx, page, themedSpec, index, dark);
  drawMasterFrame(pptx, page, themedSpec, dark);
  if (slide.speakerNotes && typeof page.addNotes === 'function') {
    page.addNotes(slide.speakerNotes);
  }
  // Q1-B: a deterministic plan selects a visual family before the legacy
  // type renderer. This keeps the SlideSpec/API stable while making the
  // five information metaphors visibly distinct in the actual PPTX.
  const plan = createSlidePlan(themedSpec, slide, index);
  if (renderQualityFamily(pptx, page, themedSpec, slide, plan)) return;
  if (themedSpec.scenario === 'brand') {
    if (layout === 'cover') return renderBrandCover(pptx, page, themedSpec, slide);
    if (layout === 'comparison') return renderBrandPositioningSlide(pptx, page, themedSpec, slide);
    if (layout === 'matrix') return renderBrandMoodboardSlide(pptx, page, themedSpec, slide);
    if (layout === 'process') return renderBrandMessagingSlide(pptx, page, themedSpec, slide);
    if (layout === 'timeline' || layout === 'roadmap') return renderBrandRolloutSlide(pptx, page, themedSpec, slide);
    if (layout === 'quote') return renderBrandClaimSlide(pptx, page, themedSpec, slide);
  }
  if (layout === 'cover') return renderCover(pptx, page, themedSpec, slide);
  if (layout === 'section') return renderSection(pptx, page, themedSpec, slide, index);
  if (layout === 'agenda') return renderAgenda(pptx, page, themedSpec, slide);
  if (layout === 'big-number') return renderBigNumber(pptx, page, themedSpec, slide);
  if (layout === 'chart') return renderChartSlide(pptx, page, themedSpec, slide);
  if (layout === 'comparison') return renderComparisonSlide(pptx, page, themedSpec, slide);
  if (layout === 'timeline' || layout === 'roadmap') return renderTimelineSlide(pptx, page, themedSpec, slide);
  if (layout === 'matrix') return renderMatrixSlide(pptx, page, themedSpec, slide);
  if (layout === 'process') return renderProcessSlide(pptx, page, themedSpec, slide);
  if (layout === 'case-study') return renderCaseSlide(pptx, page, themedSpec, slide);
  if (layout === 'quote') return renderQuoteSlide(pptx, page, themedSpec, slide);
  if (layout === 'closing') return renderClosing(pptx, page, themedSpec, slide);
  return renderContentSlide(pptx, page, themedSpec, slide);
}

function renderCleanGeometricR10Slide(pptx:any,page:any,spec:SlideSpec,index:number){
  const id=(['opener','comparison','capability-matrix'] as const)[index]!; renderR10LedgerSlide(pptx,page,spec,createR10Ledger(id));
}

function renderR10LedgerSlide(pptx:any,page:any,spec:SlideSpec,ledger:R10Ledger){
  const t={blue:'0B5FFF',soft:'EAF2FF',ink:'10213E',line:'B9CCEF'}; page.background={color:'FFFFFF'}; page.addShape(pptx.ShapeType.rect,{x:0,y:0,w:13.333,h:7.5,fill:{color:'FFFFFF'},line:{color:'FFFFFF'}});
  for(const item of [...ledger.items].sort((a,b)=>a.z-b.z)){
    if(item.primitive==='table'&&ledger.matrix){const rows=[ledger.matrix.headers.map(text=>({text,options:{bold:true,color:'FFFFFF',fill:t.blue}})),...ledger.matrix.rows.map((row,rowIndex)=>row.map((text,columnIndex)=>({text,options:{bold:columnIndex===0||rowIndex===1&&columnIndex===1,color:t.ink,fill:rowIndex===1&&columnIndex===1?'D8E6FF':columnIndex===0?t.soft:'FFFFFF'}})))];page.addTable(rows,{x:item.rect.x,y:item.rect.y,w:item.rect.w,h:item.rect.h,border:{type:'solid',color:t.line,pt:.7},color:t.ink,fontFace:spec.theme.fontFamily,fontSize:16,margin:0.08,rowH:.72,autoFit:false,altText:ledger.matrix.accessibleName});continue;}
    if(item.primitive==='icon'){page.addImage({data:`data:image/svg+xml;base64,${Buffer.from(R10_TABLER_CHART_LINE_SVG).toString('base64')}`,...item.rect,altText:item.accessibleName});continue;}
    if(item.primitive==='connector'){const up=item.lineDirection==='up';const lineRect=item.lineDirection==='horizontal'?{x:item.rect.x,y:item.rect.y+item.rect.h/2,w:item.rect.w,h:0}:{...item.rect,flipV:up};page.addShape(pptx.ShapeType.line,{...lineRect,line:{color:item.strokeColor??'38BDF8',width:item.strokePt??1.6}});continue;}
    if(item.primitive==='shape'){const plane=item.shapeRole==='decision-plane';const focus=plane||item.slot==='takeaway'||item.slot==='interpretation-bar-value'||item.slot==='option-b-rail';const rule=item.slot.endsWith('-rule')||item.slot==='interpretation-bar-track';page.addShape(plane?pptx.ShapeType.parallelogram:pptx.ShapeType.rect,{...item.rect,fill:{color:focus?t.blue:rule?'FFFFFF':t.soft,transparency:rule?100:0},line:{color:focus?t.blue:rule?t.line:t.line,width:rule?.7:.7}});continue;}
    if(item.primitive==='text'||item.primitive==='annotation') page.addText(item.text,{...item.rect,fontFace:spec.theme.fontFamily,fontSize:item.fontPt,bold:item.slot==='title'||item.slot==='claim'||item.slot.endsWith('head')||item.slot==='interpretation-metric'||item.slot==='signal-value'||item.slot==='decision-count'||item.slot==='decision-claim',color:item.slot==='takeaway-copy'||item.slot.startsWith('decision-')?'FFFFFF':t.ink,margin:0,breakLine:false,altText:item.accessibleName});
  }
}

function renderCleanGeometricR11Slide(pptx:any,page:any,spec:SlideSpec,index:number){
  const id=R11_BLUEPRINT_IDS[index]!;
  const ledger=spec.visualSystemId==='clean-geometric'?createProductionR11Ledger(id,spec.slides[index]!):createR11Ledger(id);
  if(ledger.blueprint==='opener'||ledger.blueprint==='comparison'||ledger.blueprint==='capability-matrix'){renderR10LedgerSlide(pptx,page,spec,ledger);return;}
  renderR11NewLedgerSlide(pptx,page,spec,ledger as R11NewLedger);
}

function renderR11NewLedgerSlide(pptx:any,page:any,spec:SlideSpec,ledger:R11NewLedger){
  page.background={color:ledger.background}; page.addShape(pptx.ShapeType.rect,{x:0,y:0,w:13.333,h:7.5,fill:{color:ledger.background},line:{color:ledger.background}});
  for(const item of [...ledger.items].sort((a,b)=>a.z-b.z)){
    const style=item.style??{};
    if(item.primitive==='connector'){
      const up=style.lineDirection==='up'; const lineRect=style.lineDirection==='horizontal'?{x:item.rect.x,y:item.rect.y+item.rect.h/2,w:item.rect.w,h:0}:{...item.rect,flipV:up};
      page.addShape(pptx.ShapeType.line,{...lineRect,line:{color:style.line??'38BDF8',width:style.lineWidth??1.6}}); continue;
    }
    if(item.primitive==='shape'){
      const shapeType=style.shape==='parallelogram'?pptx.ShapeType.parallelogram:style.shape==='diamond'?pptx.ShapeType.diamond:pptx.ShapeType.rect;
      page.addShape(shapeType,{...item.rect,fill:{color:style.fill??'EAF2FF',transparency:style.transparency??0},line:{color:style.line??style.fill??'B9CCEF',width:style.lineWidth??.7},altText:item.accessibleName}); continue;
    }
    if(item.primitive==='chart'&&item.chartRef){
      const chart=ledger.charts![item.chartRef]!; const series=chart.series.map(entry=>({name:entry.name,labels:[...chart.categories],values:[...entry.values]}));
      page.addChart(pptx.ChartType.bar,series,{...item.rect,catAxisLabelFontFace:spec.theme.fontFamily,catAxisLabelFontSize:chart.axisLabelFontPt,valAxisLabelFontFace:spec.theme.fontFamily,valAxisLabelFontSize:chart.axisLabelFontPt,dataLabelFontFace:spec.theme.fontFamily,dataLabelFontSize:chart.dataLabelFontPt,valAxisMinVal:chart.min,valAxisMaxVal:chart.max,showLegend:false,showTitle:false,showValue:true,showCatName:false,chartColors:['0B5FFF'],showBorder:false,showValueAsLabel:true,showCategoryName:false,showSeriesName:false,showPercent:false,showLeaderLines:false,valGridLine:{color:'DCE7F7',width:.7},showCatAxisTitle:false,showValAxisTitle:false,altText:chart.accessibleName}); continue;
    }
    if(item.primitive==='text'||item.primitive==='annotation') page.addText(item.text,{...item.rect,fontFace:spec.theme.fontFamily,fontSize:item.fontPt,bold:style.bold??false,color:style.color??'10213E',align:style.align,margin:0,breakLine:false,altText:item.accessibleName});
  }
}

/** V2-B is intentionally native and role-specific. It shares text/shape data
 * with the preview, while retaining V2-A as its isolated compatibility path. */
function renderExecutiveEditorialV3Slide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide, index: number) {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  const intent = spec.designCompiler!.pages[index]!;
  const composition = intent.pageDesignBrief!.composition;
  const v4 = isExecutiveEditorialV4(spec);
  const dark = ['decision-editorial-split', 'process-evidence-rail', 'case-bento', 'photo-overlay-hero', 'restrained-closing'].includes(composition);
  const background = dark ? t.ink : t.paper;
  page.background = { color: background };
  page.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: background }, line: { color: background, transparency: 100 } });
  const plan = v4 ? createV4RenderPlan(intent, slide) : createV3RenderPlan(intent, slide);
  const fg = dark ? t.paper : t.ink;
  const muted = dark ? t.mist : t.moss;
  if (composition === 'photo-insight-split' || composition === 'photo-overlay-hero') {
    const anchor = plan.nodes.find((node) => node.id === 'photo-anchor')!.rect;
    page.addImage({ data: executiveEditorialHeroPhotoDataUri(), ...anchor, sizing: { type: 'cover', w: anchor.w, h: anchor.h } });
    page.addShape(pptx.ShapeType.rect, { ...anchor, fill: { color: t.ink, transparency: 38 }, line: { color: t.ink, transparency: 100 } });
  }
  for (const item of plan.nodes) {
    if (item.kind === 'container' || item.kind === 'node') {
      if (item.id === 'photo-anchor') continue;
      const shape = item.shape === 'chevron' ? pptx.ShapeType.chevron : pptx.ShapeType.rect;
      const focus = item.shape === 'focus';
      page.addShape(shape, { ...item.rect, fill: { color: focus ? t.lime : dark ? '183C36' : 'FCFBF7' }, line: { color: focus ? t.lime : dark ? '75A18E' : t.line, width: .65 } });
    }
    if (item.kind === 'connector') page.addShape(pptx.ShapeType.line, { ...item.rect, line: { color: t.coral, width: 1.25, endArrowType: 'triangle' } });
    if (item.kind === 'text' && (item.text || item.id === 'chrome-number')) {
      const chrome = item.id.startsWith('chrome-');
      const onFocus = ['decision-lead', 'decision-lead-note', 'data-number-value', 'data-number-label', 'case-main-label', 'case-main-claim', 'case-main-copy'].includes(item.id);
      const photoOverlay = item.id === 'photo-anchor-overlay';
      execText(page, item.id === 'chrome-number' ? `${String(index + 1).padStart(2, '0')} / ${v4 ? '10' : '06'}` : item.text!, { ...item.rect, fontSize: item.fontPt, bold: item.id === 'title' || item.id.endsWith('-claim') || item.id.endsWith('-label') || chrome, align: item.id === 'chrome-number' ? 'right' : undefined, color: chrome ? muted : photoOverlay ? t.paper : onFocus ? t.ink : item.id.endsWith('-action') || item.id.endsWith('-next') ? t.coral : fg, breakLine: false });
    }
  }
  execText(page, 'TL / EDITORIAL', { x: .7, y: 7.0, w: 2.0, h: .16, fontSize: 8, bold: true, charSpacing: 1.3, color: muted });
}

function renderExecutiveEditorialV2BSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide, index: number) {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  const role = spec.designCompiler!.pages[index]!.role;
  const dark = ['hero-cover', 'narrative-core-claim', 'comparison', 'capability-matrix', 'roadmap', 'closing'].includes(role);
  const bg = dark ? (role === 'capability-matrix' ? t.moss : t.ink) : t.paper;
  page.background = { color: bg };
  page.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: bg }, line: { color: bg, transparency: 100 } });
  // V2-B2 uses only this ledger renderer. The legacy body below is retained
  // temporarily for a narrow, reversible diff but is intentionally bypassed.
  return renderV2B2LedgerPptx(pptx, page, spec, slide, index, bg, dark);
  /* v2-b2-legacy-body-unreachable
  const fg = dark ? t.paper : t.ink;
  const muted = dark ? t.mist : t.moss;
  const accent = role === 'data-evidence' || role === 'visual-synthesis' ? t.coral : t.lime;
  const number = `${String(index + 1).padStart(2, '0')} / 10`;
  execText(page, role.replaceAll('-', ' / ').toUpperCase(), { x: .7, y: .62, w: 4.7, h: .14, fontSize: 7.2, bold: true, charSpacing: 1.4, color: accent });
  execText(page, number, { x: 11.05, y: .62, w: 1.55, h: .14, fontSize: 7.2, bold: true, align: 'right', color: muted });
  const titleSize = role === 'hero-cover' || role === 'closing' ? 35 : role === 'narrative-opening' || role === 'narrative-core-claim' ? 31 : 25;
  execText(page, slide.title, { x: .7, y: 1.18, w: role === 'hero-cover' ? 7.25 : 9.65, h: role === 'hero-cover' ? 1.55 : .72, fontSize: titleSize, bold: true, color: fg, breakLine: false, valign: 'mid' });
  execText(page, slide.subtitle ?? '', { x: .74, y: role === 'hero-cover' ? 3.1 : 2.02, w: 6.7, h: .26, fontSize: 10.5, color: muted });
  if (role === 'hero-cover') {
    const { photo, overlay, credit } = EXECUTIVE_EDITORIAL_GEOMETRY.hero;
    page.addImage({ data: executiveEditorialHeroPhotoDataUri(), ...photo, sizing: { type: 'cover', w: photo.w, h: photo.h } });
    page.addShape(pptx.ShapeType.rect, { ...photo, fill: { color: t.ink, transparency: 28 }, line: { color: t.ink, transparency: 100 } });
    page.addImage({ data: executiveHeroVisualDataUri(), ...overlay, transparency: 8 });
    execText(page, spec.designCompiler!.pages[index]!.takeaway, { x: .75, y: 4.3, w: 5.7, h: .65, fontSize: 15, bold: true, color: fg });
    execText(page, EXECUTIVE_EDITORIAL_VISUAL_CONTENT.heroPhotoCredit, { ...credit, fontSize: 6.1, color: t.mist, align: 'center' });
  } else if (role === 'narrative-opening' || role === 'narrative-core-claim') {
    page.addShape(pptx.ShapeType.line, { x: .74, y: 3.05, w: 1.2, h: 0, line: { color: accent, width: 2 } });
    const copy = slide.editorialText?.body ?? '当判断被共同理解，视觉不再是最后一步的装饰，而是让团队把注意力放回真正重要的问题。';
    execText(page, copy, { x: .75, y: 3.65, w: 6.25, h: 1.2, fontSize: 16, color: fg, breakLine: false });
    execText(page, slide.editorialText?.pullQuote ?? '“经验必须能够被下一次调用。”', { x: 8.0, y: 3.3, w: 3.7, h: 1.0, fontSize: 20, bold: true, italic: true, color: accent, breakLine: false });
    execText(page, slide.editorialText?.marginalia ?? '叙事开场 / 从共识开始。', { x: 8.05, y: 5.35, w: 3.3, h: .42, fontSize: 8.8, color: muted });
  } else if (role === 'data-evidence') {
    execText(page, slide.metrics?.[0]?.value ?? '3.2×', { x: .75, y: 3.05, w: 2.7, h: .78, fontSize: 50, bold: true, color: t.moss });
    execText(page, slide.metrics?.[0]?.label ?? '', { x: .78, y: 3.95, w: 2.5, h: .34, fontSize: 10.5, bold: true, color: t.ink });
    ['统一判断', '沉淀规则', '复用组件', '形成系统'].forEach((label, i) => { const y = 3.2 + i * .63; page.addShape(pptx.ShapeType.line, { x: 4.35, y: y + .18, w: 6.7, h: 0, line: { color: i === 3 ? t.lime : t.line, width: i === 3 ? 2 : .7 } }); execText(page, `0${i + 1}`, { x: 4.35, y, w: .35, h: .15, fontSize: 7.4, bold: true, color: t.coral }); execText(page, label, { x: 4.95, y: y - .02, w: 1.35, h: .18, fontSize: 10.5, bold: true, color: t.ink }); execText(page, ['同一语言理解取舍', '经验成为可调用规则', '模块减少重复决策', '效率沉淀为壁垒'][i]!, { x: 6.8, y: y - .02, w: 3.8, h: .18, fontSize: 9.2, color: t.moss }); });
  } else if (role === 'comparison') {
    const left = ['经验在个人', '每次重新判断', '交付不可预测']; const right = ['规则进入团队', '组件可被调用', '质量可被审阅'];
    page.addShape(pptx.ShapeType.line, { x: 6.65, y: 2.75, w: 0, h: 3.15, line: { color: t.lime, width: 1.25 } });
    execText(page, '一次性制作', { x: 1.05, y: 2.75, w: 3.6, h: .3, fontSize: 17, bold: true, color: t.mist }); execText(page, '可复用系统', { x: 7.3, y: 2.75, w: 3.6, h: .3, fontSize: 17, bold: true, color: t.lime });
    left.forEach((item, i) => execText(page, item, { x: 1.05, y: 3.45 + i * .65, w: 4.2, h: .25, fontSize: 15, color: t.paper })); right.forEach((item, i) => execText(page, item, { x: 7.3, y: 3.45 + i * .65, w: 4.2, h: .25, fontSize: 15, bold: true, color: t.paper }));
  } else if (role === 'capability-matrix') {
    const columns = ['品牌策略', '网格工程', '场景适配']; const rows = ['洞察判断', '规范自动化', '效果归因'];
    columns.forEach((label, c) => execText(page, label, { x: 4 + c * 2.45, y: 2.45, w: 2.1, h: .18, fontSize: 9.5, bold: true, align: 'center', color: t.lime }));
    rows.forEach((label, r) => { execText(page, label, { x: 1.35, y: 3 + r * .82, w: 1.8, h: .18, fontSize: 9.5, bold: true, align: 'right', color: t.paper }); columns.forEach((_, c) => { const hi = r === 1 && c === 1; page.addShape(pptx.ShapeType.rect, { x: 4 + c * 2.45, y: 2.85 + r * .82, w: 2.2, h: .65, fill: { color: hi ? t.lime : '2C6758' }, line: { color: hi ? t.lime : '75A18E', width: .6 } }); execText(page, ['定义方向','建立规则','形成场景','同步语言','系统交付','快速适配','验证认知','度量效率','沉淀资产'][r * 3 + c]!, { x: 4.17 + c * 2.45, y: 3.08 + r * .82, w: 1.85, h: .16, fontSize: 8.8, bold: hi, color: hi ? t.ink : t.paper }); }); });
  } else if (role === 'process-architecture') {
    const stages = [
      ['输入', '问题 / 材料 / 限制', '明确边界'],
      ['判断门', '目标 / 证据 / 风险', '决定是否继续'],
      ['规则与组件', '规则 / 组件 / 资产', '可被下一次调用'],
      ['输出与交付', 'PPTX / 预览 / 审阅', '留下复盘依据'],
    ];
    stages.forEach(([name, evidence, action], i) => {
      const x = .72 + i * 3.12;
      if (i) page.addShape(pptx.ShapeType.line, { x: x - .45, y: 4.28, w: .33, h: 0, line: { color: t.coral, width: 1.35, endArrowType: 'triangle' } });
      page.addShape(pptx.ShapeType.rect, { x, y: 3.05, w: 2.72, h: 2.1, fill: { color: i === 1 ? t.lime : 'FCFBF7' }, line: { color: i === 1 ? t.lime : t.line, width: .8 } });
      execText(page, `0${i + 1}`, { x: x + .2, y: 3.28, w: .36, h: .14, fontSize: 7.2, bold: true, color: t.coral });
      execText(page, name, { x: x + .2, y: 3.58, w: 2.25, h: .25, fontSize: 16, bold: true, color: i === 1 ? t.ink : t.moss });
      execText(page, evidence, { x: x + .2, y: 4.05, w: 2.25, h: .22, fontSize: 10.5, color: i === 1 ? t.ink : t.moss });
      execText(page, action, { x: x + .2, y: 4.54, w: 2.25, h: .18, fontSize: 9.5, bold: true, color: i === 1 ? t.ink : t.coral });
    });
  } else if (role === 'roadmap') {
    const phases = ['定义', '试点', '规模化']; page.addShape(pptx.ShapeType.line, { x: 1.15, y: 4.35, w: 10.7, h: 0, line: { color: t.lime, width: 1.25 } }); phases.forEach((phase, i) => { const x = 1.45 + i * 3.75; page.addShape(pptx.ShapeType.ellipse, { x, y: 4.05, w: .6, h: .6, fill: { color: t.lime }, line: { color: t.lime } }); execText(page, `0${i + 1}`, { x: x + .1, y: 4.23, w: .4, h: .12, fontSize: 7, bold: true, align: 'center', color: t.ink }); execText(page, phase, { x: x - .05, y: 3.25, w: 2.2, h: .25, fontSize: 17, bold: true, color: t.paper }); execText(page, ['明确语言与边界', '验证模板与协作', '形成组织资产'][i]!, { x: x - .05, y: 4.95, w: 2.35, h: .35, fontSize: 10, color: t.mist }); });
  } else if (role === 'visual-synthesis') {
    const layers = [
      ['01 共同语言', '定义：让判断、层级和信号被团队共同理解', '减少解释成本'],
      ['02 可复用资产', '规则、组件、示例与版式可被下一次调用', '缩短交付时间'],
      ['03 组织结果', '质量、效率与复盘依据形成可度量的改进', '持续校正投入'],
    ];
    layers.forEach(([name, evidence, action], i) => {
      const y = 2.82 + i * .98;
      page.addShape(pptx.ShapeType.rect, { x: .9, y, w: 11.45, h: .72, fill: { color: i === 1 ? 'E7F0DA' : 'FCFBF7' }, line: { color: i === 1 ? t.lime : t.line, width: .65 } });
      execText(page, name, { x: 1.18, y: y + .22, w: 1.85, h: .18, fontSize: 13.5, bold: true, color: t.moss });
      execText(page, evidence, { x: 3.38, y: y + .2, w: 5.45, h: .2, fontSize: 11.5, color: t.ink });
      execText(page, action, { x: 9.38, y: y + .2, w: 2.45, h: .2, fontSize: 11.5, bold: true, color: t.coral });
    });
  } else if (role === 'closing') {
    page.addShape(pptx.ShapeType.line, { x: .75, y: 3.25, w: 2.1, h: 0, line: { color: t.lime, width: 2 } });
    execText(page, '从一个清晰的问题开始。', { x: .75, y: 4.15, w: 6.4, h: .42, fontSize: 20, bold: true, color: t.lime });
    page.addShape(pptx.ShapeType.rect, { x: 9.1, y: 2.45, w: 2.7, h: 2.7, fill: { color: t.lime, transparency: 8 }, line: { color: t.lime, transparency: 100 } });
    execText(page, 'NEXT\nMOVE', { x: 9.45, y: 3.35, w: 2.0, h: .5, fontSize: 21, bold: true, align: 'center', color: t.ink });
  }
  execText(page, 'TL / EDITORIAL', { x: .7, y: 7.0, w: 2.0, h: .12, fontSize: 6.8, bold: true, charSpacing: 1.3, color: muted });
  */
}

function renderV2B2LedgerPptx(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide, index: number, _background: string, dark: boolean) {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  page.background = { color: dark ? t.ink : t.paper };
  const plan = createV2B2RenderPlan(spec.designCompiler!.pages[index]!, slide);
  const fg = dark ? t.paper : t.ink;
  const muted = dark ? t.mist : t.moss;
  const accent = plan.role === 'data-evidence' || plan.role === 'visual-synthesis' ? t.coral : t.lime;
  for (const item of plan.nodes) {
    // Comparison is an editorial two-column argument, not a pair of filled
    // cards. Its alignment is carried by the shared text ledger and rule.
    if (item.kind === 'container' || item.kind === 'node') {
      const shape = item.shape === 'chevron' ? pptx.ShapeType.chevron : pptx.ShapeType.rect;
      const focus = item.shape === 'focus';
      page.addShape(shape, { ...item.rect, fill: { color: focus ? t.lime : dark ? '2C6758' : 'FCFBF7' }, line: { color: focus ? t.lime : dark ? '75A18E' : t.line, width: .65 } });
    }
    if (item.kind === 'connector') page.addShape(pptx.ShapeType.line, { ...item.rect, line: { color: t.coral, width: 1.25, endArrowType: 'triangle' } });
    if (item.kind === 'text' && (item.text || item.id === 'chrome-number')) {
      const chrome = item.id.startsWith('chrome-');
      execText(page, item.id === 'chrome-number' ? `${String(index + 1).padStart(2, '0')} / 10` : item.text, { ...item.rect, fontSize: item.fontPt, bold: item.id === 'title' || item.id.endsWith('-claim') || chrome, align: item.id === 'chrome-number' ? 'right' : undefined, color: chrome ? muted : item.id.endsWith('-action') ? accent : fg, breakLine: false });
    }
  }
  if (plan.role === 'hero-cover') {
    const { photo, overlay, credit } = EXECUTIVE_EDITORIAL_GEOMETRY.hero;
    page.addImage({ data: executiveEditorialHeroPhotoDataUri(), ...photo, sizing: { type: 'cover', w: photo.w, h: photo.h } });
    page.addShape(pptx.ShapeType.rect, { ...photo, fill: { color: t.ink, transparency: 28 }, line: { color: t.ink, transparency: 100 } });
    page.addImage({ data: executiveHeroVisualDataUri(), ...overlay, transparency: 8 });
    execText(page, EXECUTIVE_EDITORIAL_VISUAL_CONTENT.heroPhotoCredit, { ...credit, fontSize: 8, color: t.mist, align: 'center' });
  }
  execText(page, 'TL / EDITORIAL', { x: .7, y: 7.0, w: 2.0, h: .16, fontSize: 8, bold: true, charSpacing: 1.3, color: muted });
}

function execText(page: any, text: string, options: Record<string, unknown>) {
  // V2-B2 must reject/reflow at planning time. Silently shrinking text makes
  // an unsafe page look acceptable while destroying the frozen hierarchy.
  page.addText(text, { fontFace: EXECUTIVE_EDITORIAL_TOKENS.typography.display, margin: 0, breakLine: false, ...options });
}

function execFooter(page: any, index: number, dark: boolean) {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  execText(page, 'TL / EDITORIAL', { x: .66, y: 7.02, w: 2.0, h: .12, fontSize: 6.8, bold: true, charSpacing: 1.4, color: dark ? t.mist : t.moss });
  execText(page, `0${index + 1} / 03`, { x: 11.55, y: 7.0, w: 1.08, h: .15, fontSize: 7.2, bold: true, align: 'right', color: dark ? t.lime : t.moss });
}

/** V2-A's three proof pages use native editable shapes/text and one disclosed licensed local photo fixture. */
function renderExecutiveEditorialSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide, index: number) {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  const pagePlan = spec.designCompiler!.pages[index]!;
  const dark = pagePlan.role !== 'data-evidence';
  const background = pagePlan.role === 'hero-cover' || pagePlan.role === 'narrative-core-claim' ? t.ink : pagePlan.role === 'data-evidence' ? t.paper : t.moss;
  page.background = { color: background };
  page.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: background }, line: { color: background, transparency: 100 } });
  if (pagePlan.role === 'hero-cover') return renderExecutiveHero(pptx, page, slide, index);
  if (pagePlan.role === 'data-evidence') return renderExecutiveEvidence(pptx, page, slide, index);
  if (pagePlan.role === 'narrative-core-claim') return renderExecutiveNarrative(pptx, page, slide);
  return renderExecutiveMatrix(pptx, page, slide, index);
}

function renderExecutiveHero(pptx: any, page: any, slide: SlideSpecSlide, index: number) {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  const { photo, overlay, credit } = EXECUTIVE_EDITORIAL_GEOMETRY.hero;
  page.addShape(pptx.ShapeType.rect, { ...photo, fill: { color: '173A35' }, line: { color: '173A35' } });
  // PptxGenJS `crop` coordinates are relative to the source image, not the
  // slide. Supplying slide coordinates here made the right crop negative
  // (`r="-198210"`) and PowerPoint dropped the JPEG. `cover` uses the same
  // target box without source-coordinate arithmetic, so its srcRect is valid
  // in both the browser-facing PPTX and PowerPoint's renderer.
  page.addImage({ data: executiveEditorialHeroPhotoDataUri(), ...photo, sizing: { type: 'cover', w: photo.w, h: photo.h } });
  page.addShape(pptx.ShapeType.rect, { ...photo, fill: { color: t.ink, transparency: 30 }, line: { color: t.ink, transparency: 100 } });
  page.addImage({ data: executiveHeroVisualDataUri(), ...overlay, transparency: 8 });
  execText(page, 'STRATEGY / DESIGN SYSTEM', { x: .68, y: .68, w: 3.3, h: .14, fontSize: 7.2, bold: true, charSpacing: 1.7, color: t.lime });
  execText(page, slide.title, { x: .68, y: 1.35, w: 7.6, h: 1.82, fontSize: 34, bold: true, breakLine: false, color: t.paper, valign: 'mid' });
  execText(page, slide.subtitle ?? '', { x: .72, y: 3.55, w: 5.95, h: .3, fontSize: 12, color: t.mist });
  page.addShape(pptx.ShapeType.line, { x: .72, y: 4.4, w: 1.1, h: 0, line: { color: t.lime, width: 2 } });
  execText(page, slide.visualIntent ?? '', { x: .72, y: 4.7, w: 5.8, h: .64, fontSize: 15.5, bold: true, color: t.paper, valign: 'mid' });
  // The JPEG is local and fully recorded in the fixture manifest. The slide
  // itself must not claim that no external photo is present.
  execText(page, EXECUTIVE_EDITORIAL_VISUAL_CONTENT.heroPhotoCredit, { ...credit, fontSize: 6.3, color: t.mist, align: 'center' });
  execFooter(page, index, true);
}

function renderExecutiveEvidence(pptx: any, page: any, slide: SlideSpecSlide, index: number) {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  execText(page, '证据 / 示例基准', { x: .68, y: .68, w: 4.2, h: .14, fontSize: 7.2, bold: true, charSpacing: 1.5, color: t.coral });
  execText(page, slide.title, { x: .68, y: 1.18, w: 8.15, h: .72, fontSize: 25, bold: true, color: t.ink });
  execText(page, slide.subtitle ?? '', { x: .72, y: 2.02, w: 6.8, h: .22, fontSize: 9.5, color: t.moss });
  execText(page, slide.metrics?.[0]?.value ?? '', { x: .7, y: 3.0, w: 2.75, h: .75, fontSize: 48, bold: true, color: t.moss });
  execText(page, slide.metrics?.[0]?.label ?? '', { x: .74, y: 3.9, w: 2.45, h: .38, fontSize: 10.5, bold: true, color: t.ink });
  page.addShape(pptx.ShapeType.rect, { x: .72, y: 4.73, w: 2.3, h: .09, fill: { color: t.coral }, line: { color: t.coral } });
  execText(page, EXECUTIVE_EDITORIAL_VISUAL_CONTENT.evidence.annotation, { x: .74, y: 5.16, w: 2.75, h: .82, fontSize: 12.5, bold: true, color: t.ink, valign: 'mid' });
  const { panel } = EXECUTIVE_EDITORIAL_GEOMETRY.evidence;
  page.addShape(pptx.ShapeType.rect, { ...panel, fill: { color: 'FCFBF7' }, line: { color: t.line, transparency: 30, width: .8 } });
  execText(page, EXECUTIVE_EDITORIAL_VISUAL_CONTENT.evidence.kicker, { x: 4.48, y: 3.06, w: 3.7, h: .15, fontSize: 7.3, bold: true, charSpacing: 1.25, color: t.coral });
  execText(page, '增长不是一张趋势图，而是一条被团队复用的工作链。', { x: 4.48, y: 3.42, w: 6.85, h: .3, fontSize: 16.5, bold: true, color: t.ink });
  EXECUTIVE_EDITORIAL_VISUAL_CONTENT.evidence.stages.forEach((step, i) => {
    const y = 4.12 + i * .46;
    page.addShape(pptx.ShapeType.line, { x: 4.5, y: y + .12, w: 6.9, h: 0, line: { color: i === 3 ? t.lime : t.line, transparency: i === 3 ? 0 : 42, width: i === 3 ? 2.1 : .65 } });
    execText(page, String(i + 1).padStart(2, '0'), { x: 4.5, y, w: .36, h: .16, fontSize: 7.4, bold: true, color: t.coral });
    execText(page, step, { x: 5.02, y: y - .02, w: 1.38, h: .2, fontSize: 10.4, bold: true, color: t.ink });
    execText(page, ['让目标与取舍被同一种语言理解', '把一次经验转成可调用的规则', '让成熟模块减少重复决策', '将交付效率沉淀为竞争壁垒'][i]!, { x: 6.67, y: y - .02, w: 4.35, h: .2, fontSize: 9.3, color: t.moss });
  });
  execText(page, '示例数据仅用于版式与叙事测试，不构成业务事实。', { x: .72, y: 6.94, w: 4.2, h: .12, fontSize: 6.4, color: t.moss });
  execText(page, '02 / 03', { x: 11.55, y: 7.0, w: 1.08, h: .15, fontSize: 7.2, bold: true, align: 'right', color: t.moss });
}

/** Supplementary V2-A close sample: no icon or chart, only editable native text. */
function renderExecutiveNarrative(pptx: any, page: any, slide: SlideSpecSlide) {
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  const copy = slide.editorialText!;
  execText(page, '叙事样板 / 纯文字页面', { x: .68, y: .68, w: 3.3, h: .14, fontSize: 7.2, bold: true, charSpacing: 1.55, color: t.lime });
  page.addShape(pptx.ShapeType.line, { x: .72, y: 1.2, w: 1.25, h: 0, line: { color: t.coral, width: 2 } });
  execText(page, slide.title, { x: .7, y: 1.58, w: 9.9, h: 1.05, fontSize: 33, bold: true, color: t.paper, breakLine: false, valign: 'mid' });
  execText(page, slide.subtitle ?? '', { x: .74, y: 2.9, w: 5.3, h: .2, fontSize: 10.5, color: t.mist });
  execText(page, copy.body, { x: .76, y: 3.6, w: 6.65, h: 1.05, fontSize: 15.2, color: t.paper, breakLine: false, valign: 'mid' });
  page.addShape(pptx.ShapeType.line, { x: 8.26, y: 3.35, w: 0, h: 2.4, line: { color: t.lime, transparency: 18, width: 1.1 } });
  execText(page, copy.pullQuote, { x: 8.75, y: 3.58, w: 3.55, h: .85, fontSize: 19.5, bold: true, italic: true, color: t.lime, breakLine: false, valign: 'mid' });
  execText(page, copy.marginalia, { x: 8.75, y: 5.25, w: 3.35, h: .55, fontSize: 8.7, color: t.mist, breakLine: false, valign: 'mid' });
  execText(page, 'TL / EDITORIAL', { x: .66, y: 7.02, w: 2.0, h: .12, fontSize: 6.8, bold: true, charSpacing: 1.4, color: t.mist });
  execText(page, '附页 / 文本样板', { x: 10.75, y: 7.0, w: 1.88, h: .15, fontSize: 7.2, bold: true, align: 'right', color: t.lime });
}

function renderExecutiveMatrix(pptx: any, page: any, slide: SlideSpecSlide, index: number) {
  /** A real 3×3 map with deliberately unequal visual weight, not a card table. */
  const t = EXECUTIVE_EDITORIAL_TOKENS.palette;
  const { columns, rows, cells } = EXECUTIVE_EDITORIAL_VISUAL_CONTENT.matrix;
  const x0 = 4.12, y0 = 2.62, widths = [2.17, 1.82, 2.86], heights = [.86, 1.24, .98];
  const xFor = (column: number) => x0 + widths.slice(0, column).reduce((sum, width) => sum + width, 0);
  const yFor = (row: number) => y0 + heights.slice(0, row).reduce((sum, height) => sum + height, 0);

  execText(page, 'CAPABILITY MAP / 3 × 3', { x: .68, y: .68, w: 3.1, h: .14, fontSize: 7.2, bold: true, charSpacing: 1.6, color: t.lime });
  execText(page, slide.title, { x: .68, y: 1.18, w: 7.75, h: .72, fontSize: 24, bold: true, color: t.paper });
  execText(page, slide.subtitle ?? '', { x: .72, y: 2.05, w: 4.2, h: .22, fontSize: 10, color: t.mist });
  execText(page, '03 × 03', { x: .77, y: 2.64, w: 2.45, h: .34, fontSize: 20, bold: true, color: t.lime });
  execText(page, 'CAPABILITY\nMAP', { x: .82, y: 3.15, w: 1.2, h: .45, fontSize: 8.5, bold: true, charSpacing: 1.4, color: t.mist });

  columns.forEach((label, column) => execText(page, label, { x: xFor(column), y: 2.25, w: widths[column]! - .1, h: .18, fontSize: 9, bold: true, align: column === 0 ? 'left' : 'center', color: t.lime }));
  rows.forEach((label, row) => {
    execText(page, label, { x: 2.05, y: yFor(row) + heights[row]! / 2 - .09, w: 1.68, h: .18, fontSize: 9.8, bold: true, color: t.paper, align: 'right' });
    columns.forEach((_, column) => {
      const highlighted = row === 1 && column === 1;
      const x = xFor(column), y = yFor(row), w = widths[column]!, h = heights[row]!;
      page.addShape(pptx.ShapeType.rect, { x, y, w: w - .1, h: h - .1, fill: { color: highlighted ? t.lime : '2C6758', transparency: highlighted ? 0 : 22 }, line: { color: highlighted ? t.lime : '75A18E', transparency: 18, width: .7 } });
      execText(page, `${String(row * 3 + column + 1).padStart(2, '0')}  ${highlighted ? '系统化交付' : cells[row * 3 + column]!}`, { x: x + .15, y: y + h / 2 - .09, w: w - .36, h: .18, fontSize: 8.9, bold: highlighted, align: 'left', color: highlighted ? t.ink : t.paper });
    });
  });
  page.addShape(pptx.ShapeType.line, { x: 3.82, y: 2.42, w: 0, h: 3.4, line: { color: t.lime, transparency: 22, width: 1.15 } });
  page.addShape(pptx.ShapeType.line, { x: 4.12, y: 5.92, w: 6.75, h: 0, line: { color: t.line, transparency: 42, width: .7 } });
  execText(page, slide.visualIntent ?? '', { x: .78, y: 6.15, w: 8.95, h: .3, fontSize: 12.6, bold: true, color: t.paper });
  execFooter(page, index, true);
}

function drawBackdrop(pptx: any, page: any, spec: SlideSpec, dark: boolean) {
  const base = dark ? spec.theme.textColor : spec.theme.backgroundColor;
  const soft = dark ? '0F172A' : 'FFFFFF';
  page.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: base }, line: { color: base, transparency: 100 } });
  page.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: soft, transparency: dark ? 92 : 72 }, line: { color: soft, transparency: 100 } });
  page.addShape(pptx.ShapeType.ellipse, { x: 8.95, y: -1.1, w: 4.9, h: 4.9, fill: { color: spec.theme.primaryColor, transparency: dark ? 78 : 84 }, line: { color: spec.theme.primaryColor, transparency: 100 } });
  page.addShape(pptx.ShapeType.ellipse, { x: -1.25, y: 4.95, w: 3.4, h: 3.4, fill: { color: spec.theme.accentColor, transparency: dark ? 86 : 80 }, line: { color: spec.theme.accentColor, transparency: 100 } });
  for (let i = 0; i < 5; i += 1) {
    page.addShape(pptx.ShapeType.line, { x: 8.2 + i * 0.62, y: 0.72, w: 2.4, h: 5.8, line: { color: dark ? '334155' : 'FED7AA', transparency: dark ? 68 : 58, width: 0.45 } });
  }
  drawScenarioSignature(pptx, page, spec, dark);
  drawTemplateAccent(pptx, page, spec, dark);
}

function drawTemplateAccent(pptx: any, page: any, spec: SlideSpec, dark: boolean) {
  const color = spec.theme.primaryColor;
  const soft = dark ? 'FFFFFF' : spec.theme.textColor;
  const line = dark ? 'FED7AA' : 'FDBA74';
  const motif = TEMPLATE_PACKS[spec.scenario].visualMotif;
  if (motif === 'trajectory') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.arc, { x: 8.55 + i * 0.52, y: 1.05 + i * 0.18, w: 2.8 - i * 0.18, h: 3.4 - i * 0.22, line: { color, transparency: 58 + i * 4, width: 1.1 } }));
    return;
  }
  if (motif === 'dashboard') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.0 + (i % 2) * 1.25, y: 1.1 + Math.floor(i / 2) * 0.74, w: 0.82, h: 0.42, rectRadius: 0.03, fill: { color: i === 0 ? color : soft, transparency: i === 0 ? 45 : 88 }, line: { color: line, transparency: 58 } }));
    return;
  }
  if (motif === 'stage') {
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.trapezoid, { x: 8.9 + i * 0.72, y: 1.05 + i * 0.36, w: 2.2 - i * 0.2, h: 0.62, fill: { color, transparency: 78 - i * 10 }, line: { color, transparency: 45 } }));
    return;
  }
  if (motif === 'workshop') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 8.85 + i * 0.52, y: 1.08 + i * 0.46, w: 1.35, h: 0.26, rectRadius: 0.03, fill: { color: i === 3 ? color : soft, transparency: i === 3 ? 45 : 88 }, line: { color: line, transparency: 48 } }));
    return;
  }
  if (motif === 'funnel') {
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.trapezoid, { x: 9.15 + i * 0.26, y: 1.0 + i * 0.58, w: 2.1 - i * 0.46, h: 0.4, fill: { color, transparency: 72 - i * 8 }, line: { color, transparency: 48 } }));
    return;
  }
  if (motif === 'care') {
    page.addShape(pptx.ShapeType.roundRect, { x: 9.35, y: 1.0, w: 2.05, h: 1.35, rectRadius: 0.05, fill: { color: soft, transparency: 86 }, line: { color: line, transparency: 50 } });
    page.addShape(pptx.ShapeType.rect, { x: 10.22, y: 1.22, w: 0.28, h: 0.9, fill: { color, transparency: 30 }, line: { color, transparency: 100 } });
    page.addShape(pptx.ShapeType.rect, { x: 9.9, y: 1.52, w: 0.92, h: 0.28, fill: { color, transparency: 30 }, line: { color, transparency: 100 } });
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 9.2 + i * 0.82, y: 2.58 + (i % 2) * 0.22, w: 0.18, h: 0.18, fill: { color, transparency: 10 }, line: { color, transparency: 35 } }));
    return;
  }
  if (motif === 'civic') {
    page.addShape(pptx.ShapeType.trapezoid, { x: 9.1, y: 0.98, w: 2.35, h: 0.32, fill: { color, transparency: 48 }, line: { color, transparency: 42 } });
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.28 + i * 0.44, y: 1.38, w: 0.22, h: 1.12, fill: { color: i % 2 ? soft : color, transparency: i % 2 ? 86 : 45 }, line: { color: line, transparency: 50 } }));
    page.addShape(pptx.ShapeType.rect, { x: 9.05, y: 2.62, w: 2.28, h: 0.18, fill: { color, transparency: 54 }, line: { color, transparency: 60 } });
    return;
  }
  if (motif === 'venue') {
    page.addShape(pptx.ShapeType.arc, { x: 9.08, y: 1.02, w: 2.1, h: 1.55, line: { color, transparency: 32, width: 1.2 } });
    page.addShape(pptx.ShapeType.arc, { x: 9.35, y: 1.26, w: 1.55, h: 1.08, line: { color, transparency: 46, width: 1.0 } });
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 9.1 + i * 0.74, y: 2.66, w: 0.28, h: 0.28, fill: { color, transparency: 12 + i * 8 }, line: { color, transparency: 35 } }));
    return;
  }
  if (motif === 'studio') {
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.1 + i * 0.58, y: 1.0 + i * 0.18, w: 0.78, h: 1.24, rectRadius: 0.04, fill: { color: i === 0 ? color : soft, transparency: i === 0 ? 38 : 84 }, line: { color: i === 0 ? color : line, transparency: 42 } }));
    page.addShape(pptx.ShapeType.line, { x: 9.08, y: 2.68, w: 2.35, h: 0, line: { color, transparency: 38, width: 1.1 } });
    return;
  }
  [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.1 + (i % 2) * 0.82, y: 1.05 + Math.floor(i / 2) * 0.62, w: 0.58, h: 0.4, rectRadius: 0.03, fill: { color: i === 0 ? color : soft, transparency: i === 0 ? 48 : 88 }, line: { color: line, transparency: 50 } }));
}

function drawScenarioSignature(pptx: any, page: any, spec: SlideSpec, dark: boolean) {
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const label = spec.language === 'zh-CN' ? persona.zhLabel : persona.enLabel;
  const frame = spec.language === 'zh-CN' ? persona.zhFrame : persona.enFrame;
  const mutedLine = dark ? '475569' : 'FDBA74';
  const mutedText = dark ? '94A3B8' : MUTED;
  page.addText(label, { x: 10.38, y: 0.34, w: 1.85, h: 0.16, fontFace: spec.theme.fontFamily, fontSize: 7.8, bold: true, color: dark ? 'FED7AA' : spec.theme.primaryColor, align: 'right', margin: 0, fit: 'shrink' });
  page.addText(frame, { x: 8.9, y: 0.58, w: 3.32, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 6.8, color: mutedText, align: 'right', margin: 0, fit: 'shrink' });
  if (spec.scenario === 'pitch') {
    page.addShape(pptx.ShapeType.line, { x: 10.12, y: 5.96, w: 1.78, h: -1.15, line: { color: spec.theme.primaryColor, transparency: 20, width: 1.3 } });
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 10.03 + i * 0.82, y: 5.82 - i * 0.52, w: 0.18, h: 0.18, fill: { color: spec.theme.primaryColor, transparency: 8 }, line: { color: spec.theme.primaryColor } }));
    return;
  }
  if (spec.scenario === 'annual') {
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        page.addShape(pptx.ShapeType.rect, { x: 9.9 + col * 0.52, y: 4.55 + row * 0.36, w: 0.28, h: 0.18, fill: { color: row === col ? spec.theme.primaryColor : mutedLine, transparency: row === col ? 18 : 72 }, line: { color: mutedLine, transparency: 70 } });
      }
    }
    return;
  }
  if (spec.scenario === 'launch') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.7 + i * 0.58, y: 5.45 - i * 0.18, w: 0.4, h: 0.72 + i * 0.18, fill: { color: spec.theme.primaryColor, transparency: 18 + i * 8 }, line: { color: spec.theme.primaryColor, transparency: 28 } }));
    return;
  }
  if (spec.scenario === 'training') {
    [0, 1, 2, 3].forEach((i) => {
      page.addShape(pptx.ShapeType.roundRect, { x: 9.72 + i * 0.5, y: 5.65 - i * 0.34, w: 0.68, h: 0.22, rectRadius: 0.04, fill: { color: i === 3 ? spec.theme.primaryColor : WHITE, transparency: i === 3 ? 5 : 10 }, line: { color: mutedLine, transparency: 38 } });
    });
    return;
  }
  if (spec.scenario === 'franchise') {
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.85 + i * 0.25, y: 4.72 + i * 0.38, w: 1.4 - i * 0.32, h: 0.2, fill: { color: spec.theme.primaryColor, transparency: 18 + i * 12 }, line: { color: spec.theme.primaryColor, transparency: 35 } }));
    return;
  }
  if (spec.scenario === 'finance') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.76 + i * 0.42, y: 5.66 - i * 0.18, w: 0.26, h: 0.34 + i * 0.16, fill: { color: spec.theme.primaryColor, transparency: 14 + i * 8 }, line: { color: spec.theme.primaryColor, transparency: 38 } }));
    page.addShape(pptx.ShapeType.line, { x: 9.7, y: 5.42, w: 1.95, h: -0.72, line: { color: mutedLine, transparency: 28, width: 1.0 } });
    return;
  }
  if (spec.scenario === 'healthcare') {
    page.addShape(pptx.ShapeType.rect, { x: 10.43, y: 4.86, w: 0.24, h: 1.14, fill: { color: spec.theme.primaryColor, transparency: 10 }, line: { color: spec.theme.primaryColor, transparency: 100 } });
    page.addShape(pptx.ShapeType.rect, { x: 9.98, y: 5.31, w: 1.14, h: 0.24, fill: { color: spec.theme.primaryColor, transparency: 10 }, line: { color: spec.theme.primaryColor, transparency: 100 } });
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 9.58 + i * 0.8, y: 4.76 + (i % 2) * 0.88, w: 0.16, h: 0.16, fill: { color: mutedLine, transparency: 20 }, line: { color: mutedLine, transparency: 45 } }));
    return;
  }
  if (spec.scenario === 'government') {
    page.addShape(pptx.ShapeType.trapezoid, { x: 9.7, y: 4.65, w: 1.78, h: 0.3, fill: { color: spec.theme.primaryColor, transparency: 20 }, line: { color: spec.theme.primaryColor, transparency: 38 } });
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.86 + i * 0.36, y: 5.06, w: 0.16, h: 0.82, fill: { color: i % 2 ? mutedLine : spec.theme.primaryColor, transparency: i % 2 ? 62 : 26 }, line: { color: mutedLine, transparency: 46 } }));
    page.addShape(pptx.ShapeType.rect, { x: 9.62, y: 5.96, w: 1.96, h: 0.14, fill: { color: spec.theme.primaryColor, transparency: 24 }, line: { color: spec.theme.primaryColor, transparency: 45 } });
    return;
  }
  if (spec.scenario === 'event') {
    page.addShape(pptx.ShapeType.arc, { x: 9.6, y: 4.58, w: 1.95, h: 1.36, line: { color: spec.theme.primaryColor, transparency: 24, width: 1.2 } });
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 9.72 + i * 0.5, y: 5.72 - (i % 2) * 0.34, w: 0.2, h: 0.2, fill: { color: spec.theme.primaryColor, transparency: 8 + i * 8 }, line: { color: spec.theme.primaryColor, transparency: 35 } }));
    return;
  }
  if (spec.scenario === 'brand') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.7 + (i % 2) * 0.62, y: 4.78 + Math.floor(i / 2) * 0.58, w: 0.42, h: 0.36, rectRadius: 0.03, fill: { color: i === 0 ? spec.theme.primaryColor : mutedLine, transparency: i === 0 ? 8 : 58 }, line: { color: i === 0 ? spec.theme.primaryColor : mutedLine, transparency: 38 } }));
    page.addShape(pptx.ShapeType.line, { x: 9.68, y: 6.05, w: 1.42, h: 0, line: { color: spec.theme.primaryColor, transparency: 18, width: 1.1 } });
    return;
  }
  [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.82 + (i % 2) * 0.76, y: 4.72 + Math.floor(i / 2) * 0.54, w: 0.56, h: 0.34, rectRadius: 0.04, fill: { color: i === 0 ? spec.theme.primaryColor : WHITE, transparency: i === 0 ? 8 : 10 }, line: { color: mutedLine, transparency: 35 } }));
}

function drawChrome(pptx: any, page: any, spec: SlideSpec, index: number, dark: boolean) {
  page.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.12, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addShape(pptx.ShapeType.rect, { x: 0.55, y: 6.94, w: 11.95, h: 0.01, fill: { color: dark ? '334155' : LINE, transparency: 25 }, line: { color: dark ? '334155' : LINE, transparency: 25 } });
  page.addShape(pptx.ShapeType.rect, { x: 0.55, y: 6.94, w: 1.35, h: 0.035, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addText('TAOLONG AI', { x: 0.55, y: 7.2, w: 2.2, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 8, bold: true, color: dark ? WHITE : spec.theme.primaryColor, margin: 0 });
  page.addText(spec.theme.style, { x: 5.28, y: 7.2, w: 2.8, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 7.5, color: dark ? '94A3B8' : MUTED, align: 'center', margin: 0, fit: 'shrink' });
  page.addText(`${index + 1}/${spec.slides.length}`, { x: 12.1, y: 7.2, w: 0.7, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 8, color: dark ? 'CBD5E1' : MUTED, align: 'right', margin: 0 });
}

function drawMasterFrame(pptx: any, page: any, spec: SlideSpec, dark: boolean) {
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const templatePack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const label = spec.language === 'zh-CN' ? persona.zhLabel : persona.enLabel;
  const ink = dark ? 'FFFFFF' : spec.theme.textColor;
  const soft = dark ? '334155' : 'FDBA74';
  page.addShape(pptx.ShapeType.roundRect, { x: 12.48, y: 1.28, w: 0.36, h: 4.75, rectRadius: 0.06, fill: { color: dark ? '0F172A' : WHITE, transparency: dark ? 35 : 8 }, line: { color: soft, transparency: 35 } });
  page.addText('SCENE', { x: 12.57, y: 1.58, w: 0.14, h: 0.62, fontFace: spec.theme.fontFamily, fontSize: 6.2, bold: true, color: spec.theme.primaryColor, rotate: 90, margin: 0, fit: 'shrink' });
  page.addText(label, { x: 12.57, y: 2.6, w: 0.14, h: 1.52, fontFace: spec.theme.fontFamily, fontSize: 6.8, bold: true, color: ink, rotate: 90, margin: 0, fit: 'shrink' });
  page.addText(templatePack.name, { x: 12.57, y: 3.72, w: 0.14, h: 0.88, fontFace: spec.theme.fontFamily, fontSize: 5.6, color: dark ? 'CBD5E1' : MUTED, rotate: 90, margin: 0, fit: 'shrink' });
  [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 12.58, y: 4.45 + i * 0.28, w: 0.12, h: 0.12, fill: { color: i === 0 ? spec.theme.primaryColor : soft, transparency: i === 0 ? 0 : 45 }, line: { color: soft, transparency: 60 } }));
}

function drawInsightStrip(_pptx: any, _page: any, _spec: SlideSpec, _dark: boolean) {
  // Keep narrative metadata in the HTML preview for quality scoring, but do not
  // draw visible helper chrome into the downloadable PPTX.
}


function renderCover(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const templatePack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const chips = spec.language === 'zh-CN'
    ? [persona.zhLabel, templatePack.name, '真实 PPTX']
    : [persona.enLabel, templatePack.name, 'Real PPTX'];
  const frame = spec.language === 'zh-CN' ? persona.zhFrame : persona.enFrame;
  page.addShape(pptx.ShapeType.rect, { x: 0.65, y: 0.85, w: 1.1, h: 0.1, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addText(spec.theme.style.toUpperCase(), { x: 0.65, y: 1.02, w: 3.2, h: 0.22, fontFace: spec.theme.fontFamily, fontSize: 8.5, bold: true, color: spec.theme.accentColor, margin: 0, fit: 'shrink' });
  page.addText(slide.title, { x: 0.65, y: 1.35, w: 8.25, h: 1.55, fontFace: spec.theme.fontFamily, fontSize: spec.language === 'zh-CN' ? 34 : 31, bold: true, color: WHITE, fit: 'shrink', breakLine: false });
  page.addText(slide.subtitle ?? '', { x: 0.68, y: 3.08, w: 7.2, h: 0.48, fontFace: spec.theme.fontFamily, fontSize: 15, color: spec.theme.accentColor, fit: 'shrink' });
  chips.forEach((chip, i) => {
    page.addShape(pptx.ShapeType.roundRect, { x: 0.68 + i * 2.12, y: 3.92, w: 1.72, h: 0.42, rectRadius: 0.07, fill: { color: WHITE, transparency: 90 }, line: { color: spec.theme.accentColor, transparency: 35 } });
    page.addText(chip, { x: 0.84 + i * 2.12, y: 4.06, w: 1.38, h: 0.12, fontFace: spec.theme.fontFamily, fontSize: 8.5, bold: true, color: WHITE, align: 'center', margin: 0, fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 9.0, y: 0.95, w: 3.15, h: 5.05, rectRadius: 0.08, fill: { color: spec.theme.primaryColor, transparency: 5 }, line: { color: spec.theme.accentColor, transparency: 18 } });
  page.addShape(pptx.ShapeType.roundRect, { x: 9.38, y: 1.28, w: 2.38, h: 0.58, rectRadius: 0.06, fill: { color: WHITE, transparency: 88 }, line: { color: spec.theme.accentColor, transparency: 40 } });
  page.addText(spec.language === 'zh-CN' ? 'DEMO READY' : 'DEMO READY', { x: 9.6, y: 1.48, w: 1.92, h: 0.1, fontFace: spec.theme.fontFamily, fontSize: 8.5, bold: true, color: WHITE, align: 'center', margin: 0 });
  page.addText(frame, { x: 9.42, y: 1.88, w: 2.35, h: 0.35, fontFace: spec.theme.fontFamily, fontSize: 8.5, color: 'FFEDD5', align: 'center', fit: 'shrink' });
  page.addText(`${templatePack.rhythm}\n\n${templatePack.proofPattern}`, { x: 9.45, y: 2.14, w: 2.28, h: 2.75, fontFace: spec.theme.fontFamily, fontSize: 15, bold: true, color: WHITE, align: 'center', valign: 'mid', fit: 'shrink' });
  page.addShape(pptx.ShapeType.arc, { x: 9.78, y: 4.86, w: 1.55, h: 0.62, line: { color: WHITE, transparency: 45, width: 1.2 } });
}

function renderBrandCover(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  const title = slide.title;
  const subtitle = slide.subtitle || (spec.language === 'zh-CN' ? '定位主张 / 视觉方向 / 传播触点' : 'Positioning / visual direction / touchpoints');
  page.addShape(pptx.ShapeType.rect, { x: 0.72, y: 0.95, w: 0.96, h: 0.08, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addText('BRAND STUDIO', { x: 0.72, y: 1.14, w: 2.6, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 9, bold: true, color: spec.theme.accentColor, margin: 0, fit: 'shrink' });
  page.addText(title, { x: 0.72, y: 1.52, w: 6.7, h: 1.54, fontFace: spec.theme.fontFamily, fontSize: spec.language === 'zh-CN' ? 32 : 30, bold: true, color: WHITE, breakLine: false, fit: 'shrink' });
  page.addText(subtitle, { x: 0.76, y: 3.2, w: 5.6, h: 0.34, fontFace: spec.theme.fontFamily, fontSize: 13.5, color: 'FED7AA', fit: 'shrink' });
  page.addShape(pptx.ShapeType.line, { x: 0.75, y: 4.08, w: 3.1, h: 0, line: { color: spec.theme.primaryColor, width: 2.2 } });
  (slide.bullets ?? brandLabels(spec.language === 'zh-CN')).slice(0, 3).forEach((text, i) => {
    page.addText(text, { x: 0.78 + i * 2.25, y: 4.45, w: 1.82, h: 0.28, fontFace: spec.theme.fontFamily, fontSize: 10.5, bold: true, color: i === 0 ? WHITE : 'CBD5E1', margin: 0, fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 8.1, y: 0.92, w: 3.85, h: 5.42, rectRadius: 0.05, fill: { color: 'FFF7ED', transparency: 2 }, line: { color: 'FED7AA', transparency: 18 } });
  page.addShape(pptx.ShapeType.rect, { x: 8.42, y: 1.26, w: 1.05, h: 4.72, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addShape(pptx.ShapeType.rect, { x: 9.68, y: 1.26, w: 1.92, h: 1.04, fill: { color: '172033' }, line: { color: '172033' } });
  page.addShape(pptx.ShapeType.rect, { x: 9.68, y: 2.52, w: 1.92, h: 1.45, fill: { color: 'FFFFFF' }, line: { color: 'FED7AA' } });
  page.addShape(pptx.ShapeType.rect, { x: 9.68, y: 4.18, w: 0.78, h: 0.78, fill: { color: spec.theme.accentColor }, line: { color: spec.theme.accentColor } });
  page.addShape(pptx.ShapeType.rect, { x: 10.62, y: 4.18, w: 0.78, h: 0.78, fill: { color: '172033' }, line: { color: '172033' } });
  page.addText('Aa', { x: 9.92, y: 2.96, w: 1.4, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 24, bold: true, color: spec.theme.textColor, align: 'center', margin: 0 });
  page.addText(spec.language === 'zh-CN' ? '记忆点' : 'Memory cue', { x: 8.52, y: 5.42, w: 0.82, h: 0.16, fontFace: spec.theme.fontFamily, fontSize: 7.5, bold: true, color: WHITE, align: 'center', margin: 0, fit: 'shrink' });
}

function renderBrandPositioningSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh);
  const leftTitle = zh ? '旧认知' : 'Old perception';
  const rightTitle = zh ? '新主张' : 'New claim';
  page.addShape(pptx.ShapeType.rect, { x: 0.85, y: 1.78, w: 3.85, h: 3.75, fill: { color: 'FFF7ED' }, line: { color: 'FED7AA' } });
  page.addShape(pptx.ShapeType.rect, { x: 4.96, y: 1.78, w: 5.85, h: 3.75, fill: { color: spec.theme.textColor }, line: { color: spec.theme.textColor } });
  page.addText(leftTitle, { x: 1.15, y: 2.12, w: 1.7, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: MUTED, margin: 0 });
  page.addText(rightTitle, { x: 5.35, y: 2.12, w: 1.7, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: spec.theme.accentColor, margin: 0 });
  page.addText(items[0]!, { x: 1.18, y: 2.7, w: 2.75, h: 1.0, fontFace: spec.theme.fontFamily, fontSize: 18, bold: true, color: spec.theme.textColor, fit: 'shrink' });
  page.addText(items[1]!, { x: 5.38, y: 2.62, w: 4.45, h: 1.12, fontFace: spec.theme.fontFamily, fontSize: 22, bold: true, color: WHITE, fit: 'shrink' });
  page.addText(items[2]!, { x: 5.42, y: 4.12, w: 4.08, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 12.5, color: 'CBD5E1', fit: 'shrink' });
  page.addShape(pptx.ShapeType.chevron, { x: 4.48, y: 3.12, w: 0.62, h: 0.7, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addShape(pptx.ShapeType.roundRect, { x: 9.48, y: 4.78, w: 1.6, h: 0.42, rectRadius: 0.06, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addText(zh ? '优先选择' : 'Preferred', { x: 9.76, y: 4.94, w: 1.06, h: 0.1, fontFace: spec.theme.fontFamily, fontSize: 7.5, bold: true, color: WHITE, align: 'center', margin: 0, fit: 'shrink' });
}

function renderBrandMoodboardSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh);
  const tiles = [
    { x: 0.92, y: 1.76, w: 2.2, h: 2.38, color: spec.theme.primaryColor, text: zh ? '活力' : 'Energy', ink: WHITE },
    { x: 3.32, y: 1.76, w: 1.55, h: 1.08, color: '172033', text: zh ? '可信' : 'Trust', ink: WHITE },
    { x: 5.06, y: 1.76, w: 2.08, h: 1.08, color: 'FFFFFF', text: 'Aa', ink: spec.theme.textColor },
    { x: 3.32, y: 3.04, w: 3.82, h: 1.1, color: 'FFF7ED', text: zh ? '轻盈 / 清晰 / 有温度' : 'Clear / warm / memorable', ink: spec.theme.textColor },
  ];
  tiles.forEach((tile) => {
    page.addShape(pptx.ShapeType.rect, { x: tile.x, y: tile.y, w: tile.w, h: tile.h, fill: { color: tile.color }, line: { color: tile.color === 'FFFFFF' ? 'FED7AA' : tile.color } });
    page.addText(tile.text, { x: tile.x + 0.16, y: tile.y + tile.h / 2 - 0.12, w: tile.w - 0.32, h: 0.24, fontFace: spec.theme.fontFamily, fontSize: tile.text === 'Aa' ? 24 : 14, bold: true, color: tile.ink, align: 'center', margin: 0, fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 7.75, y: 1.76, w: 3.35, h: 2.38, rectRadius: 0.04, fill: { color: WHITE }, line: { color: LINE } });
  page.addText(zh ? '视觉原则' : 'Visual principles', { x: 8.08, y: 2.08, w: 1.75, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: spec.theme.primaryColor, margin: 0 });
  items.slice(0, 3).forEach((item, i) => {
    page.addText(item, { x: 8.1, y: 2.58 + i * 0.48, w: 2.38, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 11.5, color: spec.theme.textColor, margin: 0, fit: 'shrink' });
  });
  ['F97316', 'FED7AA', '172033', 'FFFFFF'].forEach((color, i) => {
    page.addShape(pptx.ShapeType.rect, { x: 1.0 + i * 0.58, y: 4.72, w: 0.42, h: 0.42, fill: { color }, line: { color: color === 'FFFFFF' ? 'CBD5E1' : color } });
  });
}

function renderBrandMessagingSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh);
  const labels = zh ? ['产品能力', '目标场景', '人群语言'] : ['Capability', 'Use case', 'Audience voice'];
  labels.forEach((label, i) => {
    const x = 0.88 + i * 3.62;
    page.addShape(pptx.ShapeType.roundRect, { x, y: 1.94, w: 3.0, h: 2.72, rectRadius: 0.05, fill: { color: i === 1 ? spec.theme.primaryColor : WHITE }, line: { color: i === 1 ? spec.theme.primaryColor : LINE } });
    page.addText(label, { x: x + 0.26, y: 2.24, w: 1.62, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 9.5, bold: true, color: i === 1 ? WHITE : spec.theme.primaryColor, margin: 0, fit: 'shrink' });
    page.addText(items[i]!, { x: x + 0.28, y: 2.86, w: 2.34, h: 0.86, fontFace: spec.theme.fontFamily, fontSize: 15, bold: true, color: i === 1 ? WHITE : spec.theme.textColor, align: 'center', valign: 'mid', fit: 'shrink' });
  });
  page.addText(zh ? '一句话主张贯穿所有触点' : 'One claim travels through every touchpoint', { x: 2.28, y: 5.28, w: 6.8, h: 0.28, fontFace: spec.theme.fontFamily, fontSize: 15, bold: true, color: spec.theme.primaryColor, align: 'center', margin: 0, fit: 'shrink' });
}

function renderBrandRolloutSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh).slice(0, 4);
  const labels = zh ? ['官网', '销售材料', '社媒内容', '客户案例'] : ['Website', 'Sales deck', 'Social', 'Cases'];
  items.forEach((item, i) => {
    const x = 0.86 + i * 2.76;
    const dark = i === 1 || i === 3;
    page.addShape(pptx.ShapeType.rect, { x, y: 1.82, w: 2.2, h: 3.35, fill: { color: dark ? spec.theme.textColor : i === 0 ? spec.theme.primaryColor : 'FFF7ED' }, line: { color: dark ? spec.theme.textColor : i === 0 ? spec.theme.primaryColor : LINE } });
    page.addText(labels[i]!, { x: x + 0.2, y: 2.16, w: 1.45, h: 0.16, fontFace: spec.theme.fontFamily, fontSize: 8.8, bold: true, color: dark || i === 0 ? WHITE : spec.theme.primaryColor, margin: 0, fit: 'shrink' });
    page.addText(item, { x: x + 0.24, y: 3.0, w: 1.62, h: 0.82, fontFace: spec.theme.fontFamily, fontSize: 14, bold: true, color: dark || i === 0 ? WHITE : spec.theme.textColor, align: 'center', valign: 'mid', fit: 'shrink' });
    page.addText(`0${i + 1}`, { x: x + 1.26, y: 4.56, w: 0.56, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: dark || i === 0 ? 'FED7AA' : MUTED, align: 'right', margin: 0 });
  });
}

function renderBrandClaimSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  const claim = slide.bullets?.[0] || slide.title;
  page.addText('“', { x: 0.78, y: 0.82, w: 1.08, h: 0.82, fontFace: 'Georgia', fontSize: 74, color: spec.theme.primaryColor, margin: 0 });
  page.addText(claim, { x: 1.42, y: 1.82, w: 8.8, h: 1.38, fontFace: spec.theme.fontFamily, fontSize: 30, bold: true, color: WHITE, align: 'center', fit: 'shrink' });
  page.addText(slide.subtitle || (spec.language === 'zh-CN' ? '这句话要能出现在官网首屏、销售页标题和客户案例开头' : 'Built to travel across website, sales pages, and customer stories'), { x: 2.1, y: 3.56, w: 7.58, h: 0.4, fontFace: spec.theme.fontFamily, fontSize: 13, color: 'CBD5E1', align: 'center', fit: 'shrink' });
  page.addShape(pptx.ShapeType.rect, { x: 4.28, y: 4.58, w: 1.1, h: 0.1, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addShape(pptx.ShapeType.rect, { x: 5.62, y: 4.58, w: 1.1, h: 0.1, fill: { color: 'FED7AA' }, line: { color: 'FED7AA' } });
  page.addShape(pptx.ShapeType.rect, { x: 6.96, y: 4.58, w: 1.1, h: 0.1, fill: { color: WHITE }, line: { color: WHITE } });
}

function renderSection(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide, index: number) {
  page.addText(String(index).padStart(2, '0'), { x: 0.78, y: 1.08, w: 1.3, h: 0.55, fontFace: spec.theme.fontFamily, fontSize: 29, bold: true, color: spec.theme.primaryColor });
  page.addText(slide.title, { x: 0.78, y: 2.15, w: 9.8, h: 1.0, fontFace: spec.theme.fontFamily, fontSize: 31, bold: true, color: WHITE, fit: 'shrink' });
  page.addText(slide.subtitle ?? '', { x: 0.82, y: 3.25, w: 8.3, h: 0.55, fontFace: spec.theme.fontFamily, fontSize: 15, color: 'CBD5E1', fit: 'shrink' });
}

function renderAgenda(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  (slide.bullets ?? []).slice(0, 6).forEach((bullet, i) => {
    const x = 0.82 + (i % 2) * 5.85;
    const y = 1.75 + Math.floor(i / 2) * 1.24;
    page.addShape(pptx.ShapeType.roundRect, { x, y, w: 5.15, h: 0.86, rectRadius: 0.07, fill: { color: i % 2 ? WHITE : 'FFF7ED' }, line: { color: LINE } });
    page.addText(String(i + 1).padStart(2, '0'), { x: x + 0.25, y: y + 0.24, w: 0.58, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 11, bold: true, color: spec.theme.primaryColor, margin: 0 });
    page.addText(bullet, { x: x + 0.95, y: y + 0.18, w: 3.8, h: 0.36, fontFace: spec.theme.fontFamily, fontSize: 16, bold: true, color: spec.theme.textColor, fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderContentSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  (slide.bullets ?? []).slice(0, 4).forEach((bullet, i) => {
    const x = 0.82 + (i % 2) * 4.62;
    const y = 1.75 + Math.floor(i / 2) * 1.55;
    const emphasis = i === 0;
    page.addShape(pptx.ShapeType.roundRect, { x, y, w: 4.12, h: 1.12, rectRadius: 0.08, fill: { color: emphasis ? spec.theme.primaryColor : WHITE, transparency: emphasis ? 0 : 3 }, line: { color: emphasis ? spec.theme.primaryColor : LINE } });
    page.addText(String(i + 1).padStart(2, '0'), { x: x + 0.24, y: y + 0.24, w: 0.46, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: emphasis ? WHITE : spec.theme.primaryColor, margin: 0 });
    page.addText(bullet, { x: x + 0.78, y: y + 0.28, w: 3.02, h: 0.38, fontFace: spec.theme.fontFamily, fontSize: 13.5, bold: emphasis, color: emphasis ? WHITE : spec.theme.textColor, fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 10.15, y: 1.62, w: 1.95, h: 3.7, rectRadius: 0.07, fill: { color: WHITE, transparency: 4 }, line: { color: LINE } });
  page.addText(spec.language === 'zh-CN' ? 'TAKEAWAY' : 'TAKEAWAY', { x: 10.44, y: 1.98, w: 1.34, h: 0.14, fontFace: spec.theme.fontFamily, fontSize: 8, bold: true, color: MUTED, align: 'center', margin: 0 });
  page.addText(slide.visualIntent || (spec.language === 'zh-CN' ? '本页只承载一个主观点' : 'One core point on this slide'), { x: 10.36, y: 2.38, w: 1.52, h: 1.35, fontFace: spec.theme.fontFamily, fontSize: 13, bold: true, color: spec.theme.primaryColor, align: 'center', valign: 'mid', fit: 'shrink' });
  page.addShape(pptx.ShapeType.line, { x: 10.58, y: 4.55, w: 0.98, h: 0, line: { color: spec.theme.primaryColor, width: 2 } });
  drawInsightStrip(pptx, page, spec, false);
}

function renderBigNumber(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const metrics = slide.metrics?.length ? slide.metrics : metricSet(spec.scenario, spec.language === 'zh-CN');
  metrics.slice(0, 3).forEach((metric, i) => {
    const x = 0.85 + i * 4.02;
    page.addShape(pptx.ShapeType.roundRect, { x, y: 2.0, w: 3.25, h: 2.45, rectRadius: 0.08, fill: { color: i === 1 ? spec.theme.primaryColor : WHITE }, line: { color: i === 1 ? spec.theme.primaryColor : LINE } });
    page.addText(metric.value, { x: x + 0.2, y: 2.45, w: 2.85, h: 0.65, fontFace: spec.theme.fontFamily, fontSize: 30, bold: true, color: i === 1 ? WHITE : spec.theme.primaryColor, align: 'center', fit: 'shrink' });
    page.addText(metric.label, { x: x + 0.28, y: 3.2, w: 2.7, h: 0.35, fontFace: spec.theme.fontFamily, fontSize: 13, bold: true, color: i === 1 ? WHITE : spec.theme.textColor, align: 'center', fit: 'shrink' });
    page.addText(metric.note ?? '', { x: x + 0.35, y: 3.72, w: 2.55, h: 0.32, fontFace: spec.theme.fontFamily, fontSize: 10, color: i === 1 ? 'FFEDD5' : MUTED, align: 'center', fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderChartSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const chart = slide.chart ?? chartSet(spec.scenario, spec.language === 'zh-CN');
  const max = Math.max(...chart.values, 1);
  page.addShape(pptx.ShapeType.roundRect, { x: 0.78, y: 1.72, w: 7.65, h: 4.45, rectRadius: 0.07, fill: { color: WHITE, transparency: 2 }, line: { color: LINE } });
  page.addText(chart.title, { x: 1.05, y: 1.98, w: 3.8, h: 0.22, fontFace: spec.theme.fontFamily, fontSize: 11, bold: true, color: spec.theme.textColor, margin: 0, fit: 'shrink' });
  page.addShape(pptx.ShapeType.line, { x: 1.08, y: 5.62, w: 6.3, h: 0, line: { color: 'CBD5E1', width: 0.8 } });
  chart.labels.slice(0, 5).forEach((label, i) => {
    const value = chart.values[i] ?? 0;
    const x = 1.25 + i * 1.25;
    const barH = 2.85 * (value / max);
    page.addShape(pptx.ShapeType.rect, { x, y: 5.62 - barH, w: 0.72, h: barH, fill: { color: spec.theme.primaryColor, transparency: Math.max(0, 24 - i * 4) }, line: { color: spec.theme.primaryColor } });
    page.addText(`${value}%`, { x: x - 0.18, y: 5.24 - barH, w: 1.08, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10.5, bold: true, color: spec.theme.textColor, align: 'center', margin: 0 });
    page.addText(label, { x: x - 0.35, y: 5.78, w: 1.42, h: 0.24, fontFace: spec.theme.fontFamily, fontSize: 9.5, color: MUTED, align: 'center', fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 8.85, y: 1.72, w: 3.35, h: 4.45, rectRadius: 0.07, fill: { color: spec.theme.textColor }, line: { color: spec.theme.textColor } });
  page.addText(spec.language === 'zh-CN' ? '图表解读' : 'Chart readout', { x: 9.14, y: 2.06, w: 2.3, h: 0.22, fontFace: spec.theme.fontFamily, fontSize: 12, bold: true, color: spec.theme.accentColor, margin: 0 });
  page.addText((slide.bullets ?? []).slice(0, 3).join('\n'), { x: 9.14, y: 2.55, w: 2.65, h: 2.35, fontFace: spec.theme.fontFamily, fontSize: 13.2, color: WHITE, fit: 'shrink', breakLine: false, bullet: { type: 'ul' } });
  page.addText(spec.language === 'zh-CN' ? '注：示例/假设数据，可在正式汇报前替换。' : 'Note: illustrative assumptions; replace before formal reporting.', { x: 9.14, y: 5.54, w: 2.55, h: 0.28, fontFace: spec.theme.fontFamily, fontSize: 7.8, color: 'CBD5E1', fit: 'shrink' });
  drawInsightStrip(pptx, page, spec, false);
}

function renderComparisonSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const headers = spec.language === 'zh-CN' ? ['现状', '改进', '推荐'] : ['Current', 'Better', 'Recommended'];
  (slide.bullets ?? []).slice(0, 3).forEach((text, i) => {
    const dark = i === 2;
    const x = 0.78 + i * 4.05;
    page.addShape(pptx.ShapeType.roundRect, { x, y: 2.05, w: 3.35, h: 2.8, rectRadius: 0.07, fill: { color: dark ? spec.theme.textColor : i === 1 ? WHITE : 'FFF7ED' }, line: { color: dark ? spec.theme.textColor : LINE } });
    page.addText(headers[i]!, { x: x + 0.32, y: 2.3, w: 1.3, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: dark ? spec.theme.accentColor : spec.theme.primaryColor, margin: 0, fit: 'shrink' });
    page.addShape(pptx.ShapeType.line, { x: x + 0.32, y: 2.72, w: 2.62, h: 0, line: { color: dark ? spec.theme.accentColor : LINE, transparency: dark ? 20 : 0, width: 0.8 } });
    page.addText(text, { x: x + 0.35, y: 3.05, w: 2.65, h: 1.15, fontFace: spec.theme.fontFamily, fontSize: 14, bold: dark, color: dark ? WHITE : spec.theme.textColor, align: 'center', valign: 'mid', fit: 'shrink' });
    if (i < 2) {
      page.addShape(pptx.ShapeType.chevron, { x: x + 3.42, y: 3.12, w: 0.42, h: 0.58, fill: { color: spec.theme.primaryColor, transparency: 12 }, line: { color: spec.theme.primaryColor, transparency: 20 } });
    }
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderTimelineSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  page.addShape(pptx.ShapeType.line, { x: 1.0, y: 3.35, w: 10.7, h: 0, line: { color: spec.theme.primaryColor, width: 2 } });
  (slide.bullets ?? []).slice(0, 5).forEach((text, i) => {
    const x = 1.0 + i * 2.55;
    page.addShape(pptx.ShapeType.ellipse, { x, y: 3.08, w: 0.55, h: 0.55, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
    page.addText(String(i + 1), { x, y: 3.24, w: 0.55, h: 0.12, fontFace: spec.theme.fontFamily, fontSize: 8, bold: true, color: WHITE, align: 'center', margin: 0 });
    page.addText(text, { x: x - 0.45, y: i % 2 ? 4.0 : 2.05, w: 1.45, h: 0.58, fontFace: spec.theme.fontFamily, fontSize: 12, color: spec.theme.textColor, align: 'center', fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderMatrixSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const items = (slide.bullets ?? []).slice(0, 4);
  page.addShape(pptx.ShapeType.line, { x: 1.05, y: 3.25, w: 10.6, h: 0, line: { color: 'CBD5E1', width: 1 } });
  page.addShape(pptx.ShapeType.line, { x: 6.35, y: 1.75, w: 0, h: 3.78, line: { color: 'CBD5E1', width: 1 } });
  page.addText(spec.language === 'zh-CN' ? '交付成熟度' : 'Delivery maturity', { x: 5.35, y: 5.58, w: 2.0, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 8.5, color: MUTED, align: 'center', margin: 0 });
  page.addText(spec.language === 'zh-CN' ? '业务价值' : 'Business value', { x: 0.62, y: 3.14, w: 1.05, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 8.5, color: MUTED, rotate: 270, align: 'center', margin: 0 });
  items.forEach((text, i) => {
    const x = 0.92 + (i % 2) * 5.4;
    const y = 1.85 + Math.floor(i / 2) * 1.7;
    page.addShape(pptx.ShapeType.roundRect, { x, y, w: 4.85, h: 1.2, rectRadius: 0.07, fill: { color: i === 0 ? spec.theme.primaryColor : WHITE, transparency: i === 0 ? 0 : 3 }, line: { color: i === 0 ? spec.theme.primaryColor : LINE } });
    page.addText(['Q1', 'Q2', 'Q3', 'Q4'][i], { x: x + 0.26, y: y + 0.2, w: 0.42, h: 0.14, fontFace: spec.theme.fontFamily, fontSize: 8, bold: true, color: i === 0 ? WHITE : spec.theme.primaryColor, margin: 0 });
    page.addText(text, { x: x + 0.35, y: y + 0.32, w: 4.15, h: 0.38, fontFace: spec.theme.fontFamily, fontSize: 14, bold: i === 0, color: i === 0 ? WHITE : spec.theme.textColor, align: 'center', fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderProcessSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  page.addShape(pptx.ShapeType.line, { x: 1.08, y: 4.42, w: 9.9, h: 0, line: { color: LINE, width: 1.4 } });
  (slide.bullets ?? []).slice(0, 4).forEach((text, i) => {
    const x = 0.95 + i * 2.95;
    page.addShape(pptx.ShapeType.chevron, { x, y: 2.15, w: 2.2, h: 1.65, fill: { color: i === 3 ? spec.theme.primaryColor : i % 2 ? WHITE : 'FFF7ED' }, line: { color: i === 3 ? spec.theme.primaryColor : LINE } });
    page.addText(String(i + 1), { x: x + 0.18, y: 2.55, w: 0.42, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 13, bold: true, color: spec.theme.primaryColor, margin: 0 });
    page.addText(text, { x: x + 0.38, y: 2.94, w: 1.35, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 11, bold: i === 3, color: i === 3 ? WHITE : spec.theme.textColor, align: 'center', fit: 'shrink' });
    page.addText(spec.language === 'zh-CN' ? ['输入', '规划', '生成', '验收'][i] : ['Input', 'Plan', 'Build', 'QA'][i], { x: x + 0.22, y: 4.62, w: 1.52, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 9, bold: true, color: i === 3 ? spec.theme.primaryColor : MUTED, align: 'center', margin: 0 });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderCaseSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  page.addShape(pptx.ShapeType.roundRect, { x: 0.9, y: 1.75, w: 4.1, h: 3.45, rectRadius: 0.08, fill: { color: spec.theme.textColor }, line: { color: spec.theme.textColor } });
  page.addText(spec.language === 'zh-CN' ? '场景' : 'Scenario', { x: 1.25, y: 2.1, w: 1.4, h: 0.24, fontFace: spec.theme.fontFamily, fontSize: 13, bold: true, color: spec.theme.accentColor, margin: 0 });
  page.addText(slide.subtitle ?? '', { x: 1.25, y: 2.7, w: 3.15, h: 1.4, fontFace: spec.theme.fontFamily, fontSize: 18, bold: true, color: WHITE, fit: 'shrink' });
  (slide.bullets ?? []).slice(0, 3).forEach((text, i) => {
    page.addText(text, { x: 5.55, y: 2.0 + i * 0.85, w: 5.8, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 16, color: spec.theme.textColor, fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderQuoteSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  page.addText('“', { x: 0.85, y: 0.95, w: 1.1, h: 0.8, fontFace: 'Georgia', fontSize: 72, color: spec.theme.primaryColor, margin: 0 });
  page.addText(slide.bullets?.[0] || slide.title, { x: 1.35, y: 2.0, w: 9.3, h: 1.35, fontFace: spec.theme.fontFamily, fontSize: 30, bold: true, color: WHITE, align: 'center', fit: 'shrink' });
  page.addText(slide.subtitle ?? '', { x: 2.2, y: 3.65, w: 7.6, h: 0.4, fontFace: spec.theme.fontFamily, fontSize: 14, color: 'CBD5E1', align: 'center', fit: 'shrink' });
}

function renderClosing(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  page.addText(slide.title, { x: 0.85, y: 1.25, w: 8.2, h: 0.9, fontFace: spec.theme.fontFamily, fontSize: 32, bold: true, color: WHITE, fit: 'shrink' });
  page.addText(slide.subtitle ?? '', { x: 0.9, y: 2.32, w: 6.6, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 15, color: spec.theme.accentColor, fit: 'shrink' });
  (slide.bullets ?? []).slice(0, 3).forEach((text, i) => {
    page.addShape(pptx.ShapeType.roundRect, { x: 0.95 + i * 3.65, y: 4.05, w: 2.85, h: 0.9, rectRadius: 0.07, fill: { color: spec.theme.primaryColor, transparency: i === 1 ? 0 : 12 }, line: { color: spec.theme.primaryColor } });
    page.addText(text, { x: 1.2 + i * 3.65, y: 4.34, w: 2.35, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 12, bold: true, color: WHITE, align: 'center', fit: 'shrink' });
  });
}

function drawTitle(page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  page.addText(slide.title, { x: 0.72, y: 0.52, w: 9.4, h: 0.56, fontFace: spec.theme.fontFamily, fontSize: 22, bold: true, color: spec.theme.textColor, fit: 'shrink' });
  if (slide.subtitle) {
    page.addText(slide.subtitle, { x: 0.74, y: 1.14, w: 8.5, h: 0.28, fontFace: spec.theme.fontFamily, fontSize: 10.5, color: MUTED, fit: 'shrink' });
  }
}
