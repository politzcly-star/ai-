# Route B capability maturity and modular-monolith boundary

Status: current control document for Route B preparation. It describes what
the product can honestly expose today; it is not a production deployment or
media-quality Gate.

## Public capability maturity

| Capability | Public state | Integrated execution evidence | Public claim |
| --- | --- | --- | --- |
| 网页 | available | Existing prototype workflow | Formal capability; interactive front-end prototype only |
| PPT | available | Existing deck/PPT workflow | Formal capability |
| 图片 | available | Existing `gpt-image-2` media renderer | Formal capability; public short name only |
| 从模板创建 | available | Existing saved-template snapshot reuse | Creation mode; preserves snapshot semantics |
| 视频 | public Beta | xAI `grok-imagine-video` only; asynchronous task polling and project-local MP4 persistence | Beta: text-to-video only, 720p, 5/10/15 seconds, 16:9/9:16/1:1; no reference image, editing, extension, audio controls, public link, or provider choice |
| AI 配音 | hidden | Compatibility definition retained; no ordinary creation entry | Not publicly exposed pending its dedicated acceptance thread |
| Dashboard | public Beta | Deterministic local fixture produces a persisted, self-contained HTML dashboard with simulated data | Beta: simulated data only; no enterprise database, API, upload, connector, real-time refresh, deployment, or public URL |
| Word/document | public Beta | Structured-report workflow provides HTML preview plus DOCX download | Beta: no PDF, automatic TOC, or complex-layout claim |
| 自由创作（其它） | disabled/hidden | Legacy project kind only | Hidden from ordinary creation |

`configured` means the user has supplied provider configuration. `integrated`
means code has a renderer for the relevant surface. A model appearing in a
catalog, or a provider being configured, never by itself means the model is
publicly integrated or production-verified.

## Frozen Route B order

1. Dashboard MVP (public Beta: simulated-data fixture only)
2. Word MVP (public Beta: HTML preview plus DOCX download only)
3. Single-provider video Beta (hidden pending its dedicated acceptance thread)
4. Single-model TTS narration Beta (hidden pending its dedicated acceptance thread)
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
- Video Beta is deliberately frozen to xAI `grok-imagine-video`, using the
  documented `POST /v1/videos/generations` then `GET /v1/videos/{request_id}`
  lifecycle. It persists only a real non-zero MP4 returned from the temporary
  provider URL; stub/fallback bytes are a failure and are never previewable.
  The documented 720p output price is $0.07/second, so the 5/10/15-second
  Beta choices record expected provider costs of $0.35/$0.70/$1.05 respectively.
  Official sources: https://docs.x.ai/developers/model-capabilities/video/generation
  and https://docs.x.ai/developers/models/grok-imagine-video and
  https://docs.x.ai/developers/rest-api-reference/inference/videos.
- The first Word version is HTML preview plus DOCX download only. It excludes
  PDF, automatic tables of contents, and complex layout.
- Route B is one module per thread. After M9, planning and implementation for
  Dashboard, Word, video, and audio must start in separate authorized module
  threads; this control document grants no implementation authority.

## Module boundary

The application remains a modular monolith. No microservices, queue, Redis,
PostgreSQL, or other infrastructure are introduced by this plan.

`apps/web/src/capabilities/registry.ts` is the sole source of truth for public
creation entries, their product order, project kind/intent, execution carrier,
artifact type, state, and public/Beta status. The shared creation UI reads this
declaration; it does not dispatch work, invoke providers, or create routes.
The current public order is prototype, deck, template, image, Dashboard Beta,
Word Beta, and Video Beta. Audio, live-artifact/web, and other/freeform
definitions remain for compatibility but have no public creation entry and
must not return synthetic success responses.

## Static public-entry naming increment (2026-07-21)

The ordinary creation entry now renders `网页` / `Web` and `图片` / `Image`.
This is presentation-only: the former remains the interactive prototype
workflow, and the latter still uses the existing `gpt-image-2` renderer. No
capability ID, project kind, intent, model, provider, artifact type, route,
old project display name, deployment, or public-link promise changed.

## Screenshot anomaly acceptance

Any visual discrepancy between source and a deployment screenshot is a
source/cache acceptance item, not proof that the registry contract failed.
Before release acceptance, rebuild the affected web bundle, verify the served
commit/asset hash, and recapture the entry surface with cache bypassed. Record
whether the discrepancy is reproduced from fresh source before changing a
registry declaration or claiming a deployment result.

When implemented, each product module owns its own `workflow`, `prompt`,
`renderer`, `routes`, `tests`, and `evals` boundary. The intended module roots
are PPT, image, document, dashboard, video, and audio. Shared layers retain
only auth, project, task, provider, artifact, billing, and audit concerns.
Existing PPT and image paths remain behavior-compatible while this boundary is
introduced.

## Video Beta UI-contract closure follow-up (2026-07-21)

The second production-retry Gate remains a **NO-GO / rolled-back** historical
fact. Its remediation is frozen in
[ROUTE-B-VIDEO-BETA-UI-CONTRACT-CLOSURE.md](../tasks/ROUTE-B-VIDEO-BETA-UI-CONTRACT-CLOSURE.md):
the public Video Beta form and new-generation HTTP boundary now use a module
owned allowlist rather than the broad media catalogue. The only new-generation
contract is xAI `grok-imagine-video`, fixed 720p, text-only, 1:1/16:9/9:16,
and 5/10/15 seconds with the recorded provider estimates. This source-level
follow-up is not a deployment or a production acceptance result.
