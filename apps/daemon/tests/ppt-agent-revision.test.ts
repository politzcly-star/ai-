import { describe, expect, it } from 'vitest';

import {
  createPptRevisionSnapshot,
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
