# Gate Report: Route B Video Beta UI contract closure

Task: `ROUTE-B-VIDEO-BETA-UI-CONTRACT-CLOSURE`
Decision: **GO — local source and production-bundle Gate complete; not deployed**

## Baseline and scope

- Frozen Packet: [ROUTE-B-VIDEO-BETA-UI-CONTRACT-CLOSURE.md](../tasks/ROUTE-B-VIDEO-BETA-UI-CONTRACT-CLOSURE.md)
- Baseline: `feature/ppt-clean-geometric` at
  `43ca021440948983038fef2d088f44cfc4c1f56f`, clean.
- Final candidate: `3f470a2b56bfcc9be506f946adbcffb6c0b8269c`.
  It includes `93a70c2` (form and request contract), `e7df769` (prompt
  propagation), and `3f470a2` (new-project contract-version boundary and
  explicit prompt/legacy regression coverage).
- Scope is local source, tests, production Web build and documentation only.
  No deployment, production/database mutation, Docker build, real Provider
  call, paid action, secret access, push, or PR occurred.

## Root cause and repaired contract

`NewProjectPanel` previously consumed the broad media catalog's Grok hint and
`MEDIA_ASPECTS`; that catalog advertises image-to-video/native audio and
contains `4:3`/`3:4`. The daemon also retained a general media allowlist.
The repair introduces a module-owned Video Beta definition on both surfaces.
The browser shows only the fixed xAI `grok-imagine-video`/`720p` text prompt,
`1:1`/`16:9`/`9:16`, `5`/`10`/`15`, and respective `$0.35`/`$0.70`/`$1.05`
provider estimates separate from points. It no longer obtains capabilities or
prompt-template state from generic video sources.

The daemon accepts only the seven Video Beta request keys: `surface`, `model`,
`resolution`, `prompt`, `aspect`, `length`, and `clientRequestId`. Before it
creates a task, reserves/refunds points, changes project state, emits a
request ID/artifact, or invokes the generator, it rejects an unlisted model,
resolution, aspect, duration, image/audio/frame field, or other extension.
Existing stored video projects retain read/download compatibility; only new
generation is restricted. New form metadata also records
`videoBetaContractVersion: 1`: only that version may supply its stored video
prompt as a fallback when HTTP `prompt` is wholly absent. An explicit HTTP
prompt always wins; empty/invalid explicit prompts reject. Legacy metadata,
including a coincidental old `videoPrompt`, must use an explicit request prompt.

## Acceptance evidence

- DOM tests cover the rendered desktop/mobile Video Beta UI: exactly the
  model, resolution, three aspects, three durations and cost disclosure; no
  image/audio/reference controls or forbidden aspects; tab-state isolation and
  clean metadata/request construction.
- HTTP boundary tests forge `1080p`, `4:3`, `30`, image/audio/first/last
  frame, and arbitrary extension fields. Each is `400`, with provider calls,
  consume/refund transactions, persisted media tasks and artifacts all `0`.
  Normal success/failure/recovery/idempotent-refund tests remain green.
- A local real production static export was served only on `127.0.0.1` and
  inspected through headless Microsoft Edge. `/projects/` returned `200`.
  Desktop was `1440/1440`; the 390x844 mobile sheet was `390/390`, therefore
  no horizontal overflow. Both final DOMs reported no English forbidden term
  (`image-to-video`, `built-in audio`, `4:3`, `3:4`, reference/upload image,
  first/last frame). The localized screenshots were saved outside the worktree
  in temporary local paths: `C:\Users\32027\AppData\Local\Temp\taolong-video-beta-desktop.png`
  and `...-mobile.png`.
- In the same production bundle, selecting duration `5`, `10`, then `15`
  produced `$0.35 USD`, `$0.70 USD`, `$1.05 USD` respectively.

## Checks run

| Check | Exit/result |
| --- | --- |
| Web Video Beta DOM/mobile/entry focused suite | 0 — 23 passed during implementation; Luna rerun 20 passed |
| Daemon Video Beta, recovery, billing/refund focused suite | 0 — 9 passed during final repair; Luna route rerun 8 passed |
| Contracts build; Web and daemon typechecks | 0 |
| Daemon TypeScript build; Web `NEXT_DISABLE_TURBOPACK=1 next build` | 0 |
| `git diff --check` | 0 |
| Local static production bundle and Edge desktop/mobile inspection | 0 — evidence above |

## Focused repair loops

The first widened recovery test correctly returned `400` after the new
resolution requirement; its formerly-valid fixture was updated to include the
contractual `720p`, then the affected regression suite passed. No contract
change was made during this repair.

Luna then found that the initially stored `videoPrompt` was not consumed by a
new generation request. The narrow repair makes it a fallback only when the
HTTP key is absent and proved the fake generator receives it. The final
evidence repair adds the contract-version marker and tests explicit-prompt
priority, an explicit empty prompt's zero side effects, and legacy metadata's
required explicit prompt. The seven-key/media/billing allowlist was unchanged
through both repairs.

## Independent read-only review

Luna initially issued **NO-GO (P1)** for the unconsumed video prompt, then
**CONDITIONAL GO** after propagation because prompt-priority/legacy evidence
was incomplete. It independently reviewed final candidate `3f470a2`, reran
the daemon route suite, daemon typecheck, Web focused suite, Web typecheck and
`git diff --check`, and issued **GO with P0/P1/P2 = 0**. It confirmed the
contract-version marker is written by the new form, the fallback reaches the
fake generator, explicit prompt wins, empty explicit prompt is `400` with zero
provider/billing/task effects, and legacy metadata cannot activate fallback.

## Checks skipped and residual risk

Docker production-image construction was not needed: the verified equivalent
Web production export was already built and served locally. No real Provider
or production validation is claimed; fake generators only prove the local
HTTP/billing boundary. Production deployment remains a separate, newly
authorized task and must use this candidate only after its own preflight.
