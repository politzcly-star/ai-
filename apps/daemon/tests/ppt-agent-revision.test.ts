import { describe, expect, it, vi } from 'vitest';

import {
  createPptRevisionSnapshot,
  planPptRevisionSnapshot,
  revisePptRevisionSnapshot,
  withPptRevisionFiles,
} from '../src/ai/ppt/revision.js';

describe('PPT revision snapshot helpers', () => {
  it('changes exactly the selected slide while retaining all other slide objects and stable IDs', () => {
    const snapshot = createPptRevisionSnapshot({
      artifactId: 'ppt_fixture',
      pptxFile: 'original.pptx',
      previewFile: 'original-preview.html',
      spec: fixtureSpec(),
    });
    const originalFirst = snapshot.spec.slides[0];
    const originalThird = snapshot.spec.slides[2];

    const revised = revisePptRevisionSnapshot(snapshot, {
      slideId: snapshot.slideIds[1]!,
      instruction: 'Make the decision and next action explicit.',
    });

    expect(revised.slideIds).toEqual(snapshot.slideIds);
    expect(revised.spec.slides[0]).toBe(originalFirst);
    expect(revised.spec.slides[2]).toBe(originalThird);
    expect(revised.spec.slides[0]).toEqual(snapshot.spec.slides[0]);
    expect(revised.spec.slides[2]).toEqual(snapshot.spec.slides[2]);
    expect(revised.spec.slides[1]).not.toEqual(snapshot.spec.slides[1]);
    expect(revised.spec.slides[1]?.subtitle).toBe('Make the decision and next action explicit.');
  });

  it('rejects an unknown slide ID and preserves the stable artifact identity when files change', () => {
    const snapshot = createPptRevisionSnapshot({ artifactId: 'ppt_fixture', pptxFile: 'original.pptx', previewFile: 'original-preview.html', spec: fixtureSpec() });

    expect(() => revisePptRevisionSnapshot(snapshot, { slideId: 'not-a-slide', instruction: 'Change it.' })).toThrow('PPT slide was not found');
    expect(withPptRevisionFiles(snapshot, { pptxFile: 'revision.pptx', previewFile: 'revision-preview.html' })).toMatchObject({
      artifactId: 'ppt_fixture',
      pptxFile: 'revision.pptx',
      previewFile: 'revision-preview.html',
      slideIds: snapshot.slideIds,
      spec: snapshot.spec,
    });
  });

  it('uses a planner result for only the selected slide while retaining all other slide objects and IDs', async () => {
    const snapshot = createPptRevisionSnapshot({ artifactId: 'ppt_fixture', pptxFile: 'original.pptx', previewFile: 'original-preview.html', spec: fixtureSpec() });
    const planner = vi.fn().mockResolvedValue(JSON.stringify({ type: 'content', title: 'Replanned slide', subtitle: 'Provider result', bullets: ['One concrete next action'] }));

    const revised = await planPptRevisionSnapshot(snapshot, {
      slideId: snapshot.slideIds[1]!,
      instruction: 'Make the action concrete.',
    }, planner);

    expect(planner).toHaveBeenCalledOnce();
    expect(planner.mock.calls[0]?.[0].userPrompt).toContain('Make the action concrete.');
    expect(planner.mock.calls[0]?.[0].userPrompt).toContain('Selected');
    expect(revised.slideIds).toEqual(snapshot.slideIds);
    expect(revised.spec.slides[0]).toBe(snapshot.spec.slides[0]);
    expect(revised.spec.slides[2]).toBe(snapshot.spec.slides[2]);
    expect(revised.spec.slides[1]).toEqual({ type: 'content', title: 'Replanned slide', subtitle: 'Provider result', bullets: ['One concrete next action'] });
  });

  it('rejects malformed available-provider output instead of silently using the deterministic fallback', async () => {
    const snapshot = createPptRevisionSnapshot({ artifactId: 'ppt_fixture', pptxFile: 'original.pptx', previewFile: 'original-preview.html', spec: fixtureSpec() });

    await expect(planPptRevisionSnapshot(snapshot, {
      slideId: snapshot.slideIds[1]!,
      instruction: 'Make the action concrete.',
    }, vi.fn().mockResolvedValue('{"slides":[]}'))).rejects.toThrow('PPT revision planner returned an invalid slide');
    expect(snapshot.spec.slides[1]?.subtitle).toBeUndefined();
  });
});

function fixtureSpec() {
  return {
    title: 'Revision fixture',
    language: 'en-US' as const,
    scenario: 'product' as const,
    templatePack: { id: 'product-system' as const, name: 'Product', rhythm: 'clear', proofPattern: 'proof', preferredTypes: ['content' as const] },
    theme: { id: 'enterprise-stable' as const, style: 'stable', primaryColor: '123456', accentColor: '654321', backgroundColor: 'FFFFFF', textColor: '111111', fontFamily: 'Arial' },
    slides: [
      { type: 'cover' as const, title: 'Cover', bullets: ['A'] },
      { type: 'content' as const, title: 'Selected', bullets: ['B', 'C'], speakerNotes: 'notes', visualIntent: 'visual' },
      { type: 'closing' as const, title: 'Closing', bullets: ['D'] },
    ],
  };
}
