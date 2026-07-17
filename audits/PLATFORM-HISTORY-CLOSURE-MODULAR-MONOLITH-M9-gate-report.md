# Gate Report: Platform history closure and modular-monolith foundation (M9)

Task: `PLATFORM-HISTORY-CLOSURE-MODULAR-MONOLITH-M9`  
Decision: CONDITIONAL GO — implementation evidence is sufficient for the
frozen M9 scope; full typecheck and one daemon PPT regression remain blocked
by recorded pre-existing failures. Luna final independent read-only conclusion:
CONDITIONAL GO; the reason is the recorded existing full-typecheck/daemon-mock
blockers, not a new M9 issue.

## Baseline and scope

- Packet: [PLATFORM-HISTORY-CLOSURE-MODULAR-MONOLITH-M9.md](../tasks/PLATFORM-HISTORY-CLOSURE-MODULAR-MONOLITH-M9.md)
- Baseline: `feature/ppt-clean-geometric` at
  `7ef1ffa8c5857cc079540be5992bd3cb7b29ef5b`.
- Accepted dirty baseline: the frozen M9 Task Packet was untracked before
  implementation. No unrelated worktree was read or changed.
- Implemented scope: documentation index and Route B maturity control
  document; thin web capability registry; minimal New Project entry wiring;
  focused tests and public-copy corrections.
- No daemon route, workflow, renderer, provider, infrastructure, database,
  credential, deployment, or production changes were made.

## Acceptance evidence

- `docs/INDEX.md` separates current controls, historical evidence,
  superseded planning material, and M9 deletion.
- `docs/route-b-capability-maturity.md` records Route B maturity semantics and
  the frozen order: Dashboard MVP, Word MVP, single-provider video Beta,
  single-model TTS narration Beta, platform production Gate, PPT
  prompt-quality evaluation. Playful Consumer remains deferred for real-demand
  evidence.
- `apps/web/src/capabilities/registry.ts` declares id, entry, project
  kind/intent, execution carrier, artifact type, state, public/Beta status,
  and explicit selectable media model IDs. It dispatches no work and creates
  no route.
- Public tabs are registry-driven: 网页/应用原型, PPT, GPT Image 2 图片,
  从模板创建, 视频 Beta, AI 配音 Beta. Legacy live-artifact and 其它 are
  hidden; document/dashboard are planned with `entry: null`.
- Image is restricted to `gpt-image-2`. Video is limited to declared backend
  renderer IDs. Audio is limited to real TTS renderer IDs; music, SFX, and
  unintegrated ElevenLabs options are not public.
- Template creation retains existing template-snapshot metadata behavior.
- Approved deletion: `apps/web/src/components/ProjectView.tsx.orig`, a
  duplicate editor backup with no visual, Office, production, Task Packet, or
  Gate evidence. It was tracked, so the deletion remains Git-recoverable. No
  tracked evidence or `evals/` content was deleted.

## Checks run (command, exit, result)

| Command | Exit | Result |
| --- | ---: | --- |
| `pnpm --filter @taolong/web test -- tests/capabilities/registry.test.ts tests/components/NewProjectPanel.test.ts tests/components/NewProjectPanel.test.tsx tests/components/NewProjectPanel.media.test.tsx` | 1 | Not run with project pnpm: global pnpm 11.9.0 violated the repository's 10.x engine. No source change made. |
| `corepack pnpm exec vitest run -c vitest.config.ts tests/capabilities/registry.test.ts tests/components/NewProjectPanel.test.ts tests/components/NewProjectPanel.test.tsx tests/components/NewProjectPanel.media.test.tsx` (from `apps/web`) | 0 | 4 files, 16 tests passed. Covers public labels, hidden legacy entries, registry state/model filtering, metadata compatibility, and configured/integrated badge semantics. |
| `corepack pnpm exec vitest run -c vitest.config.ts tests/components/PptStudio.test.tsx tests/api/media.test.ts` (from `apps/web`) | 0 | 2 files, 6 tests passed: PPT and image key regression coverage. |
| `$env:NEXT_DISABLE_TURBOPACK='1'; corepack pnpm exec next build` (from `apps/web`) | 0 | Optimized web build completed. |
| `corepack pnpm run typecheck` (from `apps/web`) | 1 | Existing broad App/i18n/Settings/type declaration errors. A scoped error scan found no reference to `src/capabilities` or `NewProjectPanel`. |
| `corepack pnpm --filter @taolong/contracts build` | 0 | Contracts build completed. |
| `corepack pnpm --filter @taolong/contracts typecheck` | 2 | Existing package-runtime imports reference unresolved `@open-design/contracts*` module names. |
| `corepack pnpm exec vitest run -c vitest.config.ts tests/media-openai-image-size.test.ts tests/ppt-agent-route.test.ts` (from `apps/daemon`) | 1 | Image-size test passed; PPT route suite passed 19/20. The remaining assertion receives `PPT_GENERATION_FAILED` because its existing mock omits `AiTextError`; it expected the legacy `BAD_REQUEST` branch. |
| `corepack pnpm exec tsc -p tsconfig.json --noEmit; corepack pnpm exec tsc -p tsconfig.tests.json --noEmit` (from `apps/daemon`) | 1 | Existing replay/test type errors and unresolved `@open-design/*` imports; no daemon implementation was changed in M9. |
| Markdown-relative-link validation for `docs/INDEX.md` and `docs/route-b-capability-maturity.md` | 0 | All local Markdown links resolve. |
| `git diff --check` | 0 | No whitespace errors. |
| `git status --short`; direct `Test-Path apps/web/src/components/ProjectView.tsx.orig` | 0 | Only Packet-permitted source/docs/tests and the approved deletion are present; approved backup deletion verified. |

## Checks skipped (reason and compensation)

- No production deployment, restart, container/database action, or real media
  generation: outside authorization and would require credentials or paid
  provider use. Static renderer/model declarations plus focused UI tests are
  the compensation.
- No full historical test suite: Human had already confirmed historical tests;
  this gate used focused public-entry, PPT, and image regressions.
- No PPT Human visual Gate was reopened. Existing visual conclusions remain
  retained historical evidence.

## Focused repair loops

- The first registry test treated every model carrying a `voice-clone`
  capability as non-TTS. FishAudio has a real TTS renderer but also declares a
  separate voice-clone capability. The test was corrected to assert the public
  list contains only TTS-capable selected models; no voice-clone UI was added.
- The initial pnpm invocation used the unsupported globally installed pnpm.
  All runnable web checks were rerun through Corepack with pnpm 10.33.2.

## Independent read-only review

- Luna final independent read-only conclusion: `CONDITIONAL GO`; the reason is
  the recorded existing full-typecheck/daemon-mock blockers, not a new M9
  issue. This report supplies the requested frozen Packet, actual-check,
  deletion, safety, and residual-risk evidence.

## Safety boundaries

- No `.env`, secret, token, cookie, private key, password, or credential value
  was read or emitted.
- No production configuration, Nginx hotfix, deployment, remote write,
  database mutation, migration, restart, push, or paid Provider call occurred.
- No other worktree was modified. No commit was created by the implementation
  worker.

## Unsupported claims avoided

- `configured` is not presented as `integrated`; catalog membership is not
  presented as public availability.
- No unverified media model is claimed as integrated or production-ready.
- The passing web build is not a production deployment or media-quality Gate.
- This report does not claim revalidation of historical PPT Human visual/Office
  conclusions.

## Known limits and residual risk

- The registry's renderer/TTS model list is a static code-level boundary. It
  does not prove provider credentials, network reachability, paid-call success,
  or production media quality.
- Existing broad web/contracts/daemon typecheck failures prevent a clean
  full-repository typecheck claim and need a separately authorized cleanup.
- One existing daemon PPT route mock regression remains; M9 did not modify the
  route, mock, or PPT execution path.
- Future document/dashboard entries are intentionally hidden declarations,
  not implementations. Their workflow/prompt/renderer/routes/tests/evals
  modules remain future Route B work.
