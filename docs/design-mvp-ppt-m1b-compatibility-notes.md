# DESIGN-PPT-MVP-M1B compatibility notes

Base: `85b6bcccc1b239d4dc544e38bec3eec0e62559b5`

## Preserved route contract

- `POST /api/projects/:id/ppt-agent` is registered by the adapter from
  `server.ts`; its path, request body, response body, status codes,
  authentication and project-ownership lookups are unchanged.
- Billing preflight remains before generation. Artifact writes occur before
  point consumption. A failed post-write consume deletes both saved files and
  returns the existing insufficient-points response.
- Generation failures write no artifacts and consume no points. Incomplete
  enabled-model configuration returns the existing service-unavailable error.
- Artifact naming continues to use existing project-file metadata and the
  unique-name rule; preview-write failure removes a previously saved PPTX.
- Filesystem deletion during rollback cleanup remains best-effort, exactly as
  the legacy route behaved: every requested artifact deletion is attempted,
  but an I/O failure is swallowed so the protected legacy response semantics
  are unchanged. Route tests prove successful deletion in normal post-write
  consume-failure cleanup paths; they do not claim absolute deletion when I/O
  fails.

## Adapter seams

- `ppt-agent.ts` retains its public compatibility symbols while its delivery
  path delegates intent, blueprint, rendering, preview, validation, checking,
  filename, and response work to the recovered pure `ai/ppt` modules.
- The route composes the existing project-file functions, points functions,
  auth context, and DB lookups without modifying those protected modules.
- The text-provider port retains HTTP(S)-only and private-address rejection
  before a fetch is attempted, including direct IPv4 link-local, IPv6
  loopback/unspecified/link-local/unique-local, and IPv4-mapped literals.

## Evidence

The Task Packet focused command passed with 10 files and 57 tests, including
route authentication and cross-owner/nonexistent-project 404 coverage,
billing cleanup, provider literal-address safety, artifact cleanup,
workflow failure/cancellation/event-sink coverage, and recovered extraction
checks. Daemon typecheck passed.

The existing media-billing assertions were corrected from `cost` to `-cost`:
the unmodified points implementation stores consume transactions as negative
amounts, matching the PPT route consume assertion. No points code changed.
