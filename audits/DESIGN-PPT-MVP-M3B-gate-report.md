# Gate Report: DESIGN-PPT-MVP-M3B

Task: `DESIGN-PPT-MVP-M3B`  
Decision: GO  
Branch: `feature/design-mvp-ppt`  
Baseline: `2799feea3950550d8c8e6c33817531e41da55a26`  
Implementation and repair: `a959342`, `7655067`

## Scope and contract

M3B delivers the local PPT Studio: Design Run submission, truthful workflow-only SSE progress, cancellation, recovery after stream loss, preview, selected-slide revision, revision history, and rollback. The Packet was amended in `5e1ad0c` after discovery that the prior APIs did not expose completed run artifact/revision identifiers. The amendment adds only owner-scoped read projections: completed-run output and project PPT artifact discovery.

No schema, workflow transition, billing, auth semantics, legacy `/ppt-agent` behavior, production configuration, provider credential, or telemetry setting changed. The output projection is present only for completed runs whose project-owned PPT artifact/revision still exists and parses safely; it does not expose audit events or raw prompt data.

## Acceptance evidence

- Studio consumes server-issued run/artifact/revision/file identifiers only; no filename guessing.
- Intermediate SSE stages map to running, and both starting/running states expose cancellation.
- Stream failure re-reads the server run before rendering a terminal failure; an unknown state remains non-terminal with a visible connection error.
- Mixed/non-PPT artifact records are skipped safely by the PPT discovery projection.
- Selected slide revision and rollback reuse existing owner-scoped APIs; ProjectView mounts Studio only for deck projects and keeps chat/workspace structure intact.

## Checks

Passed:

```powershell
corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts tests/api/ppt-studio.test.ts tests/components/PptStudio.test.tsx
```

Initial focused run: 2 files / 4 tests. After repair: 2 files / 6 tests.

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/design-run-route.test.ts tests/ppt-agent-route.test.ts tests/ppt-revision-store.test.ts
```

Passed; Luna independently reran Design Run plus revision-store coverage: 12 tests passed. Test output retains known backup-scheduler-after-closed-test-DB stderr, while the commands exit 0.

`git diff --check` passed. Luna verified the final worktree was clean.

## Skipped or constrained checks

- Web full typecheck remains blocked by pre-existing cross-module errors outside M3B; no error named a new Studio file in the inspected output.
- Daemon standalone typecheck was blocked in one repair environment by global pnpm 11 conflicting with the repository's pnpm 10 constraint; focused daemon tests ran through the compatible workspace command.
- `corepack pnpm guard` completed its layout checks but exits 1 on the pre-existing 11 residual JavaScript files. M3B adds none.
- No browser process was started because M3B local browser validation would require a local daemon/auth fixture setup outside the frozen test runtime. JSDOM component coverage plus server contract tests compensate only for component/API behavior; a full browser Studio path is carried into M4 acceptance.

## Independent review and repairs

Initial Luna review returned NO-GO with four P1 findings: intermediate stages displayed idle, stream loss invented failure, failed cleanup could surface deleted output, and mixed artifacts could fail the list. `7655067` closed all four and added regression coverage. Final Luna re-review: **GO**, no P0/P1; independent web 3/3 and daemon 12/12 passed.

## Safety and residual risk

M3B remains local-only and does not claim real-provider, PowerPoint/WPS, PDF, or browser E2E acceptance. `interrupted` retry behavior and wider failure-state UI coverage remain M4 test targets. M4 must provide fixture runs, rendered/browser evidence, and the human PowerPoint/WPS acceptance boundary.
