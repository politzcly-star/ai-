# Task Packet: DESIGN-PPT-QUALITY-Q1B

Status: FROZEN — Human GO inherited from active PPT-QUALITY-Q1 Goal, 2026-07-12.

## Goal

Turn Q1-A's evaluation-only `SlidePlan -> ArtDirection -> Bento` seam into a compatible local PPT rendering improvement. The priority is visible composition variety, not semantic/provider accuracy.

## S-level, scope, and compatibility

S4 milestone: Terra implementation, project-native verification, then independent Luna read-only review. Start point is `release/design-mvp-ppt@1f071c9`. Allowed runtime scope is `apps/daemon/src/ai/ppt/**`, its focused tests, and Q1 evaluators/docs/audit evidence. Preserve the public and legacy `/ppt-agent` contract, Design Run, auth, ownership, billing/points, artifact/revision and observability semantics. No schema, API, provider, web, lockfile, deployment, database, network asset, or secret/config changes.

## Acceptance

1. Runtime derives deterministic plans from legacy `SlideSpec` input and uses them in both PPTX and preview rendering without requiring a provider.
2. Five distinct compositional families are available for focus, comparison, path, ecosystem, and data slides; each uses safe 16:9 bento geometry rather than a shared title-and-card arrangement.
3. The Q1 fixture runner emits deterministic 1280x720 sanitized SVG pages and attempts local 1920x1080 PNG pages only from installed tooling; SVG rejects scripts, external URLs, event handlers, and foreign-object markup.
4. V1 geometry probes cover safe margin, card gap, overlap/clipping, minimum typography metadata, contrast, and primary focal treatment for every SVG page. They parse emitted element IDs against an explicit schema; failures or unavailable evidence remain false/unverified.
5. The five fixed fixtures render 50 pages of V1 candidate evidence. This milestone must not claim public-reference equivalence, V2/OpenCLIP, or collected human blind-review success.

## Non-goals and stop boundary

No model invocation, image download, copied public composition/assets, material/content correctness work, arbitrary model-authored SVG, external material library, final PowerPoint/WPS acceptance, production mutation, deployment, or database action. If installed local PNG tooling is unavailable, record that fact rather than downloading a dependency or fabricating PNG evidence. A public-reference quality pass still requires human blind review of comparable rendered evidence.

## Verification

Focused renderer/planning/SVG tests; daemon build; fixed-fixture V1 render output and contact sheet; `git diff --check`; record any inherited toolchain failure precisely. Luna must inspect boundary preservation, sanitizer coverage, geometry evidence honesty, and whether rendered families are genuinely distinct.
