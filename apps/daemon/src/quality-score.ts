/**
 * Quality Score Engine
 * Rule-based scoring for HTML/CSS artifacts across 5 dimensions:
 * - Visual: Color contrast, fonts, spacing, images, animations
 * - Structure: Semantic HTML, heading hierarchy, nesting
 * - Responsiveness: Media queries, viewport meta, flexible units
 * - Performance: Inline styles, lazy loading, render-blocking scripts
 * - Accessibility: Alt text, ARIA labels, form labels, skip links
 */

export interface QualityScore {
  overall: number; // 0-100
  visual: number; // 0-100 Visual appeal
  structure: number; // 0-100 HTML structure quality
  responsiveness: number; // 0-100 Responsive design
  performance: number; // 0-100 Code quality
  accessibility: number; // 0-100 a11y score
  breakdown: {
    visual: { score: number; issues: string[] };
    structure: { score: number; issues: string[] };
    responsiveness: { score: number; issues: string[] };
    performance: { score: number; issues: string[] };
    accessibility: { score: number; issues: string[] };
  };
}

export interface ScoringOptions {
  /** Whether to include detailed issues in breakdown (default: true) */
  includeIssues?: boolean;
}

/**
 * Compute quality score for an HTML artifact
 */
export function computeQualityScore(artifactHtml: string, options: ScoringOptions = {}): QualityScore {
  const includeIssues = options.includeIssues ?? true;

  const visual = analyzeVisual(artifactHtml, includeIssues);
  const structure = analyzeStructure(artifactHtml, includeIssues);
  const responsiveness = analyzeResponsiveness(artifactHtml, includeIssues);
  const performance = analyzePerformance(artifactHtml, includeIssues);
  const accessibility = analyzeAccessibility(artifactHtml, includeIssues);

  // Weighted average: visual 25%, structure 20%, responsiveness 20%, performance 20%, accessibility 15%
  const overall = Math.round(
    visual.score * 0.25 +
    structure.score * 0.2 +
    responsiveness.score * 0.2 +
    performance.score * 0.2 +
    accessibility.score * 0.15
  );

  return {
    overall,
    visual: visual.score,
    structure: structure.score,
    responsiveness: responsiveness.score,
    performance: performance.score,
    accessibility: accessibility.score,
    breakdown: {
      visual,
      structure,
      responsiveness,
      performance,
      accessibility,
    },
  };
}

// ============ Visual Analysis ============

function analyzeVisual(html: string, includeIssues: boolean): { score: number; issues: string[] } {
  let score = 65; // base score
  const issues: string[] = [];

  // Check for color contrast (basic heuristic)
  if (hasGoodColorContrast(html)) {
    score += 10;
  } else if (includeIssues) {
    issues.push('Limited color contrast detected');
  }

  // Check for custom fonts
  if (hasCustomFonts(html)) {
    score += 8;
  }

  // Check for good spacing (margin/padding usage)
  if (hasGoodSpacing(html)) {
    score += 7;
  } else if (includeIssues) {
    issues.push('Consider adding more spacing between elements');
  }

  // Check for image usage
  if (hasImages(html)) {
    score += 5;
  }

  // Check for animations
  if (hasAnimations(html)) {
    score += 5;
  }

  // Check for gradient backgrounds
  if (hasGradients(html)) {
    score += 5;
  }

  // Check for box shadows
  if (hasBoxShadows(html)) {
    score += 5;
  }

  // Penalize for inline styles (hurts visual maintainability)
  const inlineStyleCount = countInlineStyles(html);
  if (inlineStyleCount > 20) {
    score -= 10;
    if (includeIssues) {
      issues.push('Heavy use of inline styles reduces visual consistency');
    }
  } else if (inlineStyleCount > 10) {
    score -= 5;
    if (includeIssues) {
      issues.push('Consider moving inline styles to CSS');
    }
  }

  return { score: Math.max(0, Math.min(100, score)), issues };
}

function hasGoodColorContrast(html: string): boolean {
  // Check for color variables or modern color formats
  const hasColorVars = /var\(--color|--colour|#[0-9a-fA-F]{6}|rgb\(|rgba\(/.test(html);
  const hasContrastMeta = /contrast|contrast-ratio/i.test(html);
  return hasColorVars || hasContrastMeta;
}

function hasCustomFonts(html: string): boolean {
  // Check for Google Fonts, @font-face, font-family with named fonts
  return /fonts\.googleapis\.com|@font-face|font-family:[^;]*\b(Inter|Roboto|Open Sans|Lato|Montserrat|Poppins|Nunito)\b/i.test(html);
}

function hasGoodSpacing(html: string): boolean {
  // Check for margin/padding usage
  const hasMargins = /margin(-top|-right|-bottom|-left)?\s*:/i.test(html);
  const hasPadding = /padding(-top|-right|-bottom|-left)?\s*:/i.test(html);
  const hasGap = /gap\s*:/i.test(html);
  return (hasMargins && hasPadding) || hasGap;
}

function hasImages(html: string): boolean {
  return /<img[^>]*>/i.test(html) || /background-image\s*:/i.test(html);
}

function hasAnimations(html: string): boolean {
  return /@keyframes|animation(-name|-duration|-timing-function)?\s*:/i.test(html) || /transition\s*:/i.test(html);
}

function hasGradients(html: string): boolean {
  return /gradient\s*\(/i.test(html);
}

function hasBoxShadows(html: string): boolean {
  return /box-shadow\s*:/i.test(html);
}

function countInlineStyles(html: string): number {
  const matches = html.match(/style\s*=\s*["'][^"']*["']/gi);
  return matches ? matches.length : 0;
}

// ============ Structure Analysis ============

function analyzeStructure(html: string, includeIssues: boolean): { score: number; issues: string[] } {
  let score = 60; // base score
  const issues: string[] = [];

  // Check for semantic HTML tags
  const semanticTagCount = countSemanticTags(html);
  if (semanticTagCount >= 5) {
    score += 15;
  } else if (semanticTagCount >= 3) {
    score += 10;
  } else if (includeIssues) {
    issues.push('Consider using more semantic HTML elements');
  }

  // Check for proper heading hierarchy
  const headingCheck = checkHeadingHierarchy(html);
  if (headingCheck.valid) {
    score += 12;
  } else if (includeIssues) {
    issues.push(headingCheck.issue);
  }

  // Check for proper nesting (avoid deeply nested elements)
  const nestingCheck = checkNestingDepth(html);
  if (nestingCheck.valid) {
    score += 13;
  } else if (includeIssues) {
    issues.push(nestingCheck.issue);
  }

  // Check for DOCTYPE
  if (hasDoctype(html)) {
    score += 5;
  } else if (includeIssues) {
    issues.push('Missing DOCTYPE declaration');
  }

  // Check for lang attribute
  if (hasLangAttribute(html)) {
    score += 5;
  } else if (includeIssues) {
    issues.push('Missing lang attribute on html element');
  }

  // Penalize for table-based layout
  if (usesTableLayout(html)) {
    score -= 10;
    if (includeIssues) {
      issues.push('Table-based layout detected; consider CSS Grid or Flexbox');
    }
  }

  return { score: Math.max(0, Math.min(100, score)), issues };
}

function countSemanticTags(html: string): number {
  const semanticTags = /<((article|section|nav|aside|header|footer|main|figure|figcaption|details|summary|time|mark|cite|address|blockquote|code|pre|ul|ol|li|form|label|button|a|h[1-6])\b[^>]*>)/gi;
  const matches = html.match(semanticTags);
  return matches ? matches.length : 0;
}

function checkHeadingHierarchy(html: string): { valid: boolean; issue?: string } {
  const headings = html.match(/<h([1-6])/gi) || [];
  if (headings.length === 0) {
    return { valid: false, issue: 'No heading elements found' };
  }

  // Extract heading levels
  const levels = headings.map(h => parseInt(h.charAt(2)));

  // Check for logical hierarchy (no skipping levels)
  let prevLevel = 0;
  for (const level of levels) {
    if (level > prevLevel + 1 && prevLevel !== 0) {
      return { valid: false, issue: `Skipped heading level (h${prevLevel} to h${level})` };
    }
    prevLevel = level;
  }

  return { valid: true };
}

function checkNestingDepth(html: string): { valid: boolean; issue?: string } {
  // Simple check: look for deeply nested divs
  const deepDivPattern = /<div[^>]*>[\s\S]*?(<div[^>]*>[\s\S]*?){5,}<div/gi;
  const hasDeepNesting = deepDivPattern.test(html);

  if (hasDeepNesting) {
    return { valid: false, issue: 'Deeply nested elements detected; consider flattening structure' };
  }
  return { valid: true };
}

function hasDoctype(html: string): boolean {
  return /<!DOCTYPE\s+html>/i.test(html);
}

function hasLangAttribute(html: string): boolean {
  return /<html[^>]*\slang\s*=/i.test(html);
}

function usesTableLayout(html: string): boolean {
  // Check for table used for layout (nested tables, no proper headers)
  const tableCount = (html.match(/<table/gi) || []).length;
  const thCount = (html.match(/<th/gi) || []).length;
  return tableCount >= 2 && thCount === 0;
}

// ============ Responsiveness Analysis ============

function analyzeResponsiveness(html: string, includeIssues: boolean): { score: number; issues: string[] } {
  let score = 55; // base score
  const issues: string[] = [];

  // Check for viewport meta tag
  if (hasViewportMeta(html)) {
    score += 15;
  } else if (includeIssues) {
    issues.push('Missing viewport meta tag');
  }

  // Check for media queries
  const mediaQueryCount = countMediaQueries(html);
  if (mediaQueryCount >= 3) {
    score += 15;
  } else if (mediaQueryCount >= 1) {
    score += 10;
  } else if (includeIssues) {
    issues.push('No media queries found; add responsive breakpoints');
  }

  // Check for flexible units (%, rem, em, vw, vh)
  if (usesFlexibleUnits(html)) {
    score += 10;
  } else if (includeIssues) {
    issues.push('Consider using relative units (%, rem, em, vw, vh) instead of fixed px');
  }

  // Check for max-width on containers
  if (hasMaxWidth(html)) {
    score += 5;
  }

  // Check for flexbox usage
  if (usesFlexbox(html)) {
    score += 5;
  }

  // Check for CSS Grid usage
  if (usesCssGrid(html)) {
    score += 5;
  }

  // Penalize for fixed widths
  if (hasFixedWidths(html)) {
    score -= 5;
    if (includeIssues) {
      issues.push('Fixed widths detected; consider flexible layouts');
    }
  }

  return { score: Math.max(0, Math.min(100, score)), issues };
}

function hasViewportMeta(html: string): boolean {
  return /<meta[^>]*viewport/i.test(html);
}

function countMediaQueries(html: string): number {
  const matches = html.match(/@media[^{]*\{/gi);
  return matches ? matches.length : 0;
}

function usesFlexibleUnits(html: string): boolean {
  return /[0-9]+(\.[0-9]+)?(%|rem|em|vw|vh|vmin|vmax|ch|ex)/i.test(html);
}

function hasMaxWidth(html: string): boolean {
  return /max-width\s*:/i.test(html);
}

function usesFlexbox(html: string): boolean {
  return /display\s*:\s*(flex|inline-flex)/i.test(html) || /flex(-basis|-grow|-shrink)?\s*:/i.test(html);
}

function usesCssGrid(html: string): boolean {
  return /display\s*:\s*grid/i.test(html) || /grid(-template|-areas|-columns|-rows)?\s*:/i.test(html);
}

function hasFixedWidths(html: string): boolean {
  // Check for fixed widths without flexible alternatives
  return /width\s*:\s*[0-9]+px(?![0-9]*%)/.test(html);
}

// ============ Performance Analysis ============

function analyzePerformance(html: string, includeIssues: boolean): { score: number; issues: string[] } {
  let score = 65; // base score
  const issues: string[] = [];

  // Penalize heavily for inline styles
  const inlineStyleCount = countInlineStyles(html);
  if (inlineStyleCount === 0) {
    score += 10;
  } else if (inlineStyleCount > 10) {
    score -= 10;
    if (includeIssues) {
      issues.push(`Heavy inline style usage (${inlineStyleCount} instances)`);
    }
  } else if (inlineStyleCount > 5) {
    score -= 5;
    if (includeIssues) {
      issues.push('Consider extracting inline styles to CSS');
    }
  }

  // Check for lazy loading on images
  if (hasLazyLoading(html)) {
    score += 10;
  } else if (hasImages(html) && includeIssues) {
    issues.push('Images could benefit from lazy loading');
  }

  // Check for async/defer on scripts
  if (hasAsyncScripts(html)) {
    score += 10;
  } else if (hasRenderBlockingScripts(html) && includeIssues) {
    issues.push('Render-blocking scripts detected; consider async or defer');
  }

  // Check for external stylesheets vs inline styles
  if (hasExternalStyles(html)) {
    score += 5;
  }

  // Check for preconnect hints
  if (hasPreconnect(html)) {
    score += 5;
  }

  // Check for script tags count (too many scripts = bad)
  const scriptCount = countScriptTags(html);
  if (scriptCount > 10) {
    score -= 10;
    if (includeIssues) {
      issues.push(`Too many scripts (${scriptCount}); consider bundling`);
    }
  }

  // Check for image dimensions
  if (hasImageDimensions(html)) {
    score += 5;
  } else if (hasImages(html) && includeIssues) {
    issues.push('Consider specifying image dimensions to reduce layout shift');
  }

  return { score: Math.max(0, Math.min(100, score)), issues };
}

function hasLazyLoading(html: string): boolean {
  return /loading\s*=\s*["']lazy["']/i.test(html) || /IntersectionObserver/.test(html);
}

function hasAsyncScripts(html: string): boolean {
  return /<script[^>]*\s(async|defer)\b/i.test(html);
}

function hasRenderBlockingScripts(html: string): boolean {
  // Scripts without async or defer that are in head
  const headScripts = html.match(/<head[^>]*>[\s\S]*?<\/head>/gi) || [];
  for (const head of headScripts) {
    if (/<script(?![^>]*\b(async|defer)\b)/i.test(head)) {
      return true;
    }
  }
  return false;
}

function hasExternalStyles(html: string): boolean {
  return /<link[^>]*stylesheet/i.test(html);
}

function hasPreconnect(html: string): boolean {
  return /<link[^>]*rel\s*=\s*["']preconnect["']/i.test(html);
}

function countScriptTags(html: string): number {
  const matches = html.match(/<script/gi);
  return matches ? matches.length : 0;
}

function hasImageDimensions(html: string): boolean {
  // Check for width/height attributes on images
  return /<img[^>]*(width|height)\s*=/i.test(html);
}

// ============ Accessibility Analysis ============

function analyzeAccessibility(html: string, includeIssues: boolean): { score: number; issues: string[] } {
  let score = 55; // base score
  const issues: string[] = [];

  // Check for alt text on images
  const altTextCheck = checkAltText(html);
  if (altTextCheck.score > 0) {
    score += altTextCheck.score;
  }
  if (altTextCheck.issues.length > 0 && includeIssues) {
    issues.push(...altTextCheck.issues);
  }

  // Check for ARIA labels
  if (hasAriaLabels(html)) {
    score += 10;
  }

  // Check for form labels
  const formLabelCheck = checkFormLabels(html);
  if (formLabelCheck.score > 0) {
    score += formLabelCheck.score;
  }
  if (formLabelCheck.issues.length > 0 && includeIssues) {
    issues.push(...formLabelCheck.issues);
  }

  // Check for skip links
  if (hasSkipLinks(html)) {
    score += 8;
  } else if (includeIssues) {
    issues.push('Consider adding a skip link for keyboard navigation');
  }

  // Check for role attributes
  if (hasRoles(html)) {
    score += 7;
  }

  // Check for button elements (proper interactive elements)
  if (usesButtons(html)) {
    score += 5;
  } else if (includeIssues) {
    issues.push('Consider using <button> elements for clickable actions');
  }

  // Check for color contrast (separate from visual)
  if (hasColorContrastMeta(html)) {
    score += 5;
  }

  return { score: Math.max(0, Math.min(100, score)), issues };
}

function checkAltText(html: string): { score: number; issues: string[] } {
  const images = html.match(/<img[^>]*>/gi) || [];
  const issues: string[] = [];

  if (images.length === 0) {
    return { score: 5, issues: [] }; // No images is fine
  }

  const imagesWithAlt = images.filter(img => /alt\s*=\s*["'][^"']+["']/i.test(img));
  const imagesWithEmptyAlt = images.filter(img => /alt\s*=\s*["']["']/i.test(img));
  const decorativeImages = imagesWithEmptyAlt.length;
  const properAltImages = imagesWithAlt.length - decorativeImages;

  const ratio = properAltImages / images.length;

  if (ratio >= 0.9) {
    return { score: 15, issues: [] };
  } else if (ratio >= 0.7) {
    return { score: 10, issues: [] };
  } else if (ratio >= 0.5) {
    issues.push('Some images missing alt text');
    return { score: 5, issues };
  } else {
    issues.push('Most images missing alt text');
    return { score: 0, issues };
  }
}

function hasAriaLabels(html: string): boolean {
  return /aria-label|aria-labelledby|aria-describedby|aria-valuetext/i.test(html);
}

function checkFormLabels(html: string): { score: number; issues: string[] } {
  const inputs: string[] = html.match(/<input[^>]*>/gi) ?? [];
  const issues: string[] = [];

  if (inputs.length === 0) {
    return { score: 5, issues: [] }; // No inputs is fine
  }

  const inputsWithLabels = inputs.filter(input => {
    const id = input.match(/id\s*=\s*["']([^"']+)["']/i);
    if (!id) return false;
    return new RegExp(`<label[^>]*for\\s*=\\s*["']${id[1]}["']`, 'i').test(html);
  });

  const inputsWithAria = inputs.filter(input => /aria-label|aria-labelledby/i.test(input));

  const labeledRatio = (inputsWithLabels.length + inputsWithAria.length) / inputs.length;

  if (labeledRatio >= 0.8) {
    return { score: 10, issues: [] };
  } else if (labeledRatio >= 0.5) {
    issues.push('Some form inputs missing labels');
    return { score: 5, issues };
  } else {
    issues.push('Most form inputs missing labels');
    return { score: 0, issues };
  }
}

function hasSkipLinks(html: string): boolean {
  return /<a[^>]*href\s*=\s*["']#[^"']+["'][^>]*>(skip|skip to|jump to|skip navigation)/i.test(html) ||
    /skip[^<]*link/i.test(html);
}

function hasRoles(html: string): boolean {
  return /\brole\s*=\s*["'][^"']+["']/i.test(html);
}

function usesButtons(html: string): boolean {
  const buttons = html.match(/<button/gi) || [];
  const divsWithOnclick = html.match(/<div[^>]*onclick\s*=/gi) || [];
  return buttons.length > 0 && divsWithOnclick.length < buttons.length;
}

function hasColorContrastMeta(html: string): boolean {
  return /contrast|wcag|a11y|accessibility/i.test(html);
}

// ============ Utility Functions ============

/**
 * Get color class based on score
 */
export function getScoreColorClass(score: number): string {
  if (score >= 80) return 'high';
  if (score >= 60) return 'medium';
  return 'low';
}

/**
 * Get color hex based on score
 */
export function getScoreColor(score: number): string {
  if (score >= 80) return '#22c55e'; // green
  if (score >= 60) return '#eab308'; // yellow
  return '#ef4444'; // red
}

/**
 * Get dimension labels
 */
export const DIMENSION_LABELS: Record<keyof QualityScore['breakdown'], { en: string; zh: string }> = {
  visual: { en: 'Visual', zh: '视觉' },
  structure: { en: 'Structure', zh: '结构' },
  responsiveness: { en: 'Responsive', zh: '响应式' },
  performance: { en: 'Performance', zh: '性能' },
  accessibility: { en: 'Accessibility', zh: '无障碍' },
};
