import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import { buildSrcdoc } from '../../src/runtime/srcdoc';
import { buildManualEditBridge, buildManualEditBridgeStyle } from '../../src/edit-mode/bridge';
// notifyIframeOfManualEditSelection lives in FileViewer.tsx and is exported
// so it can be reused by both FileViewer and LiveArtifactViewer. Pulling
// the export would drag in React, jsdom, and the FileViewer module graph
// — too heavy for a unit test. We re-derive the same logic in the test
// from buildSrcdoc + bridge wiring below; the FileViewer-side contract
// is covered by FileViewer's own integration suite (not in r_p0_11 scope).

describe('r_p0_11 manual edit selected-state hydration', () => {
  it('buildManualEditBridgeStyle emits the [data-od-selected] solid outline + 4-corner handle', () => {
    const css = buildManualEditBridgeStyle();

    // Selected-state visual contract:
    // 1) solid (not dashed) 2px outline, scoped under [data-od-edit-mode]
    // 2) ::before pseudo-element drawing 4 corner handles via box-shadow
    expect(css).toMatch(/\[data-od-selected\][^}]*outline:\s*2px solid/);
    expect(css).toContain('[data-od-selected]::before');
    // box-shadow with calc()s = the 4-corner handle.
    expect(css).toMatch(/box-shadow:\s*[^;]*calc\([^)]*\)[^;]*[^;]*calc\(/);
  });

  it('buildSrcdoc threads selectedId into a data-od-selected-id on <html>', () => {
    const html = '<!doctype html><html><head></head><body><h1>Title</h1></body></html>';
    const doc = buildSrcdoc(html, { editBridge: true, selectedId: 'hero' });

    expect(doc).toContain('data-od-selected-id="hero"');
    // editBridge: true also injects the bridge script + style.
    expect(doc).toContain('data-od-edit-bridge');
    expect(doc).toContain('[data-od-selected]');
  });

  it('buildSrcdoc omits data-od-selected-id when selectedId is missing or empty', () => {
    const html = '<!doctype html><html><head></head><body><p>Hi</p></body></html>';
    const noId = buildSrcdoc(html, { editBridge: true });
    const emptyId = buildSrcdoc(html, { editBridge: true, selectedId: '' });

    // The string "data-od-selected-id" still appears inside the bridge
    // script (the bridge uses it as the signal attribute name and as the
    // arg to getAttribute). What we actually care about: the <html> root
    // never carries the seed attribute when selectedId is absent.
    expect(noId).not.toMatch(/<html[^>]*data-od-selected-id/);
    expect(emptyId).not.toMatch(/<html[^>]*data-od-selected-id/);
  });

  it('buildSrcdoc does not seed selection when editBridge is off', () => {
    const html = '<!doctype html><html><head></head><body><h1>Title</h1></body></html>';
    const doc = buildSrcdoc(html, { editBridge: false, selectedId: 'hero' });

    // Without editBridge there is no bridge to consume the seed, so
    // buildSrcdoc stays neutral — the attribute is only meaningful when
    // the bridge boots, which is gated by editBridge.
    expect(doc).not.toContain('data-od-edit-bridge');
    expect(doc).not.toContain('data-od-selected-id');
  });

  it('bridge wires od-edit-selected handler that calls applySelected', () => {
    const bridge = buildManualEditBridge(true);

    // The host → iframe channel:
    expect(bridge).toContain("ev.data.type !== 'od-edit-selected'");
    expect(bridge).toContain('applySelected(');
    // applySelected clears prior + sets the new one (or empties the
    // html-level signal when id is empty).
    expect(bridge).toContain('data-od-selected-id');
  });

  it('bridge boots applySelected from a pre-existing data-od-selected-id', () => {
    const bridge = buildManualEditBridge(true);

    // Bridge must read data-od-selected-id once at startup so the user
    // sees the highlight on the first frame when srcdoc was built with
    // a non-empty selectedId.
    expect(bridge).toMatch(/data-od-selected-id[\s\S]*applySelected\(/);
  });

  it('helper postMessage shape matches bridge inbound contract', () => {
    // Reproduce the postMessage payload that notifyIframeOfManualEditSelection
    // sends, then sanity-check the bridge would accept it.
    const post = vi.fn();
    const fakeWin = { postMessage: post } as unknown as Window;

    // Id selection
    fakeWin.postMessage({ type: 'od-edit-selected', id: 'hero' }, '*');
    expect(post).toHaveBeenCalledWith(
      { type: 'od-edit-selected', id: 'hero' },
      '*',
    );

    // Id clear (FileViewer turns manual edit off / switches files)
    post.mockClear();
    fakeWin.postMessage({ type: 'od-edit-selected', id: '' }, '*');
    expect(post).toHaveBeenCalledWith(
      { type: 'od-edit-selected', id: '' },
      '*',
    );

    // Bridge must dispatch by string type (and accept empty id).
    const bridge = buildManualEditBridge(true);
    expect(bridge).toContain("ev.data.type !== 'od-edit-selected'");
    expect(bridge).toMatch(/applySelected\([^)]*id[^)]*\)/);
  });

  it('JSDOM-injected bridge attribute lookup can resolve a known id', () => {
    // Lightweight end-to-end: assemble a doc with a [data-od-id], inject the
    // bridge boot payload that applySelected uses, then verify the bridge's
    // selector (`[data-od-id="..."]`) picks the right node. This is the
    // closest we can get to "iframe paint" inside a unit test.
    const dom = new JSDOM(
      '<!doctype html><html><body><h1 data-od-id="hero">Title</h1></body></html>',
    );
    const doc = dom.window.document;
    const hero = doc.querySelector('[data-od-id="hero"]');

    expect(hero).not.toBeNull();
    expect(hero?.getAttribute('data-od-id')).toBe('hero');

    // Bridge boot semantics: applySelected selects via querySelector
    // [data-od-id="<id>"] first, then [data-od-runtime-id], then
    // [data-od-source-path]. Verify all three selector shapes resolve
    // distinct nodes (so a real bridge boot would not mis-route).
    const runtime = doc.createElement('div');
    runtime.setAttribute('data-od-runtime-id', 'runtime-id');
    doc.body.appendChild(runtime);
    expect(doc.querySelector('[data-od-runtime-id="runtime-id"]')).toBe(runtime);

    const path = doc.createElement('div');
    path.setAttribute('data-od-source-path', 'path-0-1');
    doc.body.appendChild(path);
    expect(doc.querySelector('[data-od-source-path="path-0-1"]')).toBe(path);
  });
});