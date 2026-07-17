# Route B capability maturity and modular-monolith boundary

Status: current control document for Route B preparation. It describes what
the product can honestly expose today; it is not a production deployment or
media-quality Gate.

## Public capability maturity

| Capability | Public state | Integrated execution evidence | Public claim |
| --- | --- | --- | --- |
| 网页/应用原型 | available | Existing prototype workflow | Formal capability |
| PPT | available | Existing deck/PPT workflow | Formal capability |
| GPT Image 2 图片 | available | Existing `gpt-image-2` media renderer | Formal capability |
| 从模板创建 | available | Existing saved-template snapshot reuse | Creation mode; preserves snapshot semantics |
| 视频 | Beta | Only model IDs with a backend video renderer are selectable | Beta, not a claim that every catalog model is integrated |
| AI 配音 | Beta | Only real speech/TTS renderers are selectable | Beta; music, SFX, and voice-clone catalog entries are hidden |
| Dashboard | public Beta | Deterministic local fixture produces a persisted, self-contained HTML dashboard with simulated data | Beta: simulated data only; no enterprise database, API, upload, connector, real-time refresh, deployment, or public URL |
| Word/document | planned/hidden | No Route B implementation | No creation entry or fake route |
| 自由创作（其它） | disabled/hidden | Legacy project kind only | Hidden from ordinary creation |

`configured` means the user has supplied provider configuration. `integrated`
means code has a renderer for the relevant surface. A model appearing in a
catalog, or a provider being configured, never by itself means the model is
publicly integrated or production-verified.

## Frozen Route B order

1. Dashboard MVP (public Beta: simulated-data fixture only)
2. Word MVP
3. Single-provider video Beta
4. Single-model TTS narration Beta
5. Full-platform production Gate
6. Real PPT prompt-quality evaluation

Playful Consumer is deferred until real traffic demonstrates consumer,
activity, or education demand. The listed order is a launch precondition, not
authorization to start those implementations in M9.

## Frozen product contracts for later module threads

- The prototype capability promises an interactive front-end prototype only;
  it does not include deployment.
- The web MVP creates previewable files only and does not provide a public
  access link.
- The first Dashboard version uses simulated data only and does not connect
  enterprise data sources. Its module boundary is `apps/{web,daemon}/src/modules/dashboard/`.
  A later real-data proposal must add a separately authorized source boundary instead of
  extending this fixture or accepting arbitrary provider/data-source input.
- The video Beta will retain exactly one pre-existing real model only after a
  dedicated future thread verifies the actual integration and the then-current
  official price. The model must not be guessed from a catalog or directory;
  a one-off authorized acceptance uses that verified model's official price.
- The first Word version is HTML preview plus DOCX download only. It excludes
  PDF, automatic tables of contents, and complex layout.
- Route B is one module per thread. After M9, planning and implementation for
  Dashboard, Word, video, and audio must start in separate authorized module
  threads; this control document grants no implementation authority.

## Module boundary

The application remains a modular monolith. No microservices, queue, Redis,
PostgreSQL, or other infrastructure are introduced by this plan.

`apps/web/src/capabilities/registry.ts` is a thin declaration layer for public
entry, project kind/intent, execution carrier, artifact type, state, and
public/Beta status. It does not dispatch work, invoke providers, or create
routes. Disabled and planned entries have no public entry and must not return
synthetic success responses.

When implemented, each product module owns its own `workflow`, `prompt`,
`renderer`, `routes`, `tests`, and `evals` boundary. The intended module roots
are PPT, image, document, dashboard, video, and audio. Shared layers retain
only auth, project, task, provider, artifact, billing, and audit concerns.
Existing PPT and image paths remain behavior-compatible while this boundary is
introduced.
