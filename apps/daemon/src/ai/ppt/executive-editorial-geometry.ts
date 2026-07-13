/**
 * V2-A role geometry is the shared source for the native 13.333 x 7.5 PPTX
 * canvas and the 16:9 browser preview. It intentionally describes hierarchy
 * and placement, not a promise of pixel-identical font rasterisation.
 */
export const EXECUTIVE_EDITORIAL_CANVAS = { width: 13.333, height: 7.5 } as const;

export const EXECUTIVE_EDITORIAL_GEOMETRY = {
  hero: {
    photo: { x: 8.86, y: 0, w: 4.47, h: 7.5 },
    overlay: { x: 9.28, y: .72, w: 3.3, h: 4.62 },
    credit: { x: 9.17, y: 6.27, w: 3.16, h: .16 },
  },
  evidence: {
    panel: { x: 4.05, y: 2.72, w: 8.58, h: 3.42 },
    plot: { x: 4.72, y: 5.5, w: 7.35, h: 1.48 },
    // These text rectangles stay above their dots, while stage labels begin
    // below the plot. The explicit separation prevents the old preview-only
    // label/step-line collision.
    valueLabel: { w: .7, h: .15, offsetY: -.38 },
    stageLabel: { y: 5.72, w: .86, h: .15 },
  },
} as const;

export function executivePercent(value: number, axis: 'x' | 'y'): number {
  return value / EXECUTIVE_EDITORIAL_CANVAS[axis === 'x' ? 'width' : 'height'] * 100;
}

export function executiveEvidencePoints(values: readonly number[]) {
  const { plot } = EXECUTIVE_EDITORIAL_GEOMETRY.evidence;
  const max = Math.max(...values, 1);
  return values.map((value, index) => ({
    x: plot.x + .45 + index * 2.22,
    y: plot.y - plot.h * value / max,
  }));
}

/** Top of an editable value-label rectangle. A rising step line belongs to the
 * next point, so the label must clear both its own dot and that next run. */
export function executiveEvidenceValueLabelY(points: readonly { y: number }[], index: number): number {
  const point = points[index]!;
  const next = points[index + 1];
  const ceiling = Math.min(point.y, next?.y ?? point.y);
  return ceiling + EXECUTIVE_EDITORIAL_GEOMETRY.evidence.valueLabel.offsetY;
}

/** The editable Office text box and the browser label use this same rectangle.
 * Keeping the complete rectangle here prevents a preview-only SVG baseline
 * from drifting away from the PPTX role geometry. */
export function executiveEvidenceValueLabelRect(points: readonly { x: number; y: number }[], index: number) {
  const { valueLabel } = EXECUTIVE_EDITORIAL_GEOMETRY.evidence;
  return { x: points[index]!.x - valueLabel.w / 2, y: executiveEvidenceValueLabelY(points, index), w: valueLabel.w, h: valueLabel.h };
}

export function executiveEvidenceStageLabelRect(points: readonly { x: number }[], index: number) {
  const { stageLabel } = EXECUTIVE_EDITORIAL_GEOMETRY.evidence;
  return { x: points[index]!.x - stageLabel.w / 2, y: stageLabel.y, w: stageLabel.w, h: stageLabel.h };
}
