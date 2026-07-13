# PPT Design Compiler v2 — Executive Editorial

Status: frozen architecture contract, 2026-07-13.

## Intent

The existing Q1 visual-family layer proved deterministic preview/PPTX composition and safety evidence, but it is not a design system. V2 changes the unit of generation from a chosen layout family to a planned visual argument: every page has a conclusion, a visual story, a focal point, a density target, a layout, an art direction, and an asset request.

## First style system

`executive-editorial` is the initial style. It combines an editorial grid, deliberately controlled typography contrast, significant whitespace, dark/light deck rhythm, restrained highlight colors, and original photo/abstract visual zones. It is intended for strategy, corporate, consulting, fundraising, and technology-business decks.

The supplied Behance work is a quality band reference, not template input. V2 does not preserve or reproduce their composition, copy, assets, or distinctive slide artwork.

## Planning contract

```text
Brief -> DeckNarrative -> PageIntent -> Wireframe -> ArtDirection -> AssetRequest
      -> RenderPlan -> native PPTX + sanitized SVG zones -> preview/PPTX evidence
```

- `Brief`: audience, scenario, brand constraints, language, source material.
- `DeckNarrative`: page order, section rhythm, dark/light and density progression.
- `PageIntent`: one audience takeaway, page role, evidence type, visual story.
- `Wireframe`: zones, reading order, focal treatment, safe bounds.
- `ArtDirection`: style id/version, tokens, type scale, color roles, motif rules.
- `AssetRequest`: semantic subject, aspect ratio, crop/safety rules, provenance requirement.
- `RenderPlan`: editable-native and SVG zones, with deterministic legacy adapter input.

## Rendering boundary

Text, tables, and ordinary charts stay native and editable. Sanitized SVG is limited to original hero visuals and complex diagrams that native primitives cannot express elegantly. The renderer must preserve safe margins, font fallback reporting, and preview/PPTX visual agreement.

## Asset and type policy

V2-A has no network asset download or provider invocation. It may use original SVG, local project assets whose provenance is recorded, and placeholder locally available fonts exposed through centralized tokens. Future public assets and production font licensing are separate contracts; neither is implied by this document.

## Quality evidence

Mechanical checks guard overflow, clipping, unsafe SVG, duplicate claims, missing page-role structure, and near-identical successive layouts. Actual PNG preview/PPTX evidence is reviewed by a local visual critic only as diagnostic input. Human visual Gate A (three pages) and Gate B (ten pages) remain the only final style-quality decisions.

## Migration and rollback

V2 is a style-selection seam. Legacy `SlideSpec` maps through a compatibility adapter, and the previous Q1 output remains available as a fallback. V2 makes no schema/API change, so rollback is selection disablement or reverting the V2 commits; it does not require data repair or release intervention.

## V2-A Close evidence

The close repair replaces the original right-side trend plot with a native-text evidence chain and removes the lower-left English template label from the data page. Its accompanying native-text narrative/core-claim sample is intentionally a supplementary fourth page: it proves that prompt-filled text can be the primary visual treatment while remaining editable, but does not alter the three-page Gate A or the ten-page V2-B contract.
