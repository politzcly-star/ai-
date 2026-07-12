# Gate Report: DESIGN-PPT-MVP-M1B

Task: `DESIGN-PPT-MVP-M1B`

Base: `85b6bcccc1b239d4dc544e38bec3eec0e62559b5`

## Scope Gate — PASS

All changed paths are in the Task Packet allowlist. No auth, DB, projects,
points/refund implementation, origin, contracts, package/config, production,
secret, runtime-data, deployment, or remote path was changed.

Focused repair additions are limited to the text-provider literal-address
guard, its tests, PPT route guard tests, artifact cleanup evidence, and M1B
compatibility/gate evidence.

## CodeGraph Gate — SKIPPED with rg/direct-source compensation

The worktree has no CodeGraph index. Initializing one would create an
allowlist-external path, so it was not performed. Manual compensation traced
the legacy route body, its server registration, checkpoint adapter candidates,
and the existing auth/project/file/billing function signatures. The focused
route test covers the affected public endpoint branches.

## Local Gate — PASS

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/ppt-agent-route.test.ts tests/ppt-workflow.test.ts tests/ppt-artifact-store.test.ts tests/ppt-billing.test.ts tests/text-provider.test.ts tests/ppt-agent-extraction.test.ts tests/points-media-billing.test.ts tests/ppt-agent-blueprint-repair.test.ts tests/ppt-agent-model-output.test.ts tests/ppt-agent-quality.test.ts
```

Result: PASS — 10 test files, 57 tests.

The first run exposed two pre-existing media-billing test expectations using a
positive ledger amount. Direct test evidence showed the unchanged points
implementation records consumes as negative amounts. Only the allowlisted
test expectations were corrected; rerun passed.

The focused repair adds pre-fetch rejection evidence for direct IPv4
link-local, IPv6 loopback/unspecified/link-local/unique-local, and IPv4-mapped
literals; it also proves a public HTTPS IPv4 base URL remains fetchable. Route
tests now prove unauthenticated `401`, cross-owner `404`, and nonexistent
project `404`. Artifact-store evidence proves cleanup attempts each requested
artifact after an earlier deletion failure; deletion remains best-effort under
I/O failure, preserving legacy route response semantics.

## Typecheck — PASS

```powershell
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
```

Result: exit 0.

## Diff Check — PASS

Pre-commit working-tree whitespace check passed with `git diff --check`.
The required base-to-HEAD command passed after the M1B commit:

```powershell
git diff --check 85b6bcc...HEAD
git diff --name-only 85b6bcc...HEAD
```

## Luna Review — PENDING

Independent Luna read-only review was not run in this environment. This
commit is prepared for that review only; it does not authorize M2.

## Luna Review Gate — CONDITIONAL GO (parent accepted for M1B)

Luna independently reviewed the repair range `5a3e13d...a097d517` in the
correct MVP worktree. It found no code-level blocker: literal-IP SSRF coverage
includes IPv4 link-local, IPv6 restricted ranges, and IPv4-mapped literals;
route tests cover unauthenticated 401 plus cross-owner/nonexistent-project
404; cleanup attempts every requested file while preserving legacy best-effort
semantics. The six repair paths are allowlisted and do not alter auth, DB,
points implementation, contracts, packages, or production configuration.

Parent decision: accept `CONDITIONAL GO` as `GO for M1B only`. This permits
creation of the M2 Task Packet, not M2 implementation. Residual risk remains
for hostname DNS/rebinding controls and irrecoverable filesystem deletion
failures; neither is silently changed in this compatibility milestone.

## Residual risk

The route compatibility evidence is focused and dependency-backed, but an
independent Luna review remains required before parent acceptance.

## Reported Luna Findings Repair — RESOLVED IN THIS CHANGE

No standalone Luna findings artifact is present in this worktree, so this
section records the repair items received with the focused-repair request and
their direct evidence; it does not claim a Luna decision.

- P1: the provider now rejects the requested direct and IPv6/mapped literal
  addresses before `fetch`, without DNS lookups.
- Route guard coverage: existing route helpers prove `401` and both required
  `404` branches.
- Cleanup evidence: the artifact-store test proves all requested deletes are
  attempted even when one fails; the compatibility notes state that deletion is
  best-effort and do not claim absolute deletion under I/O failure.

## Updated residual risk

Literal-address validation intentionally performs no DNS resolution, so DNS
rebinding and hostname-to-private-address controls remain outside this packet's
scope. Filesystem rollback cleanup remains best-effort when deletion itself
fails. An independent Luna review and parent acceptance remain required before
any subsequent module work.
