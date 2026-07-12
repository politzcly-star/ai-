# Design Run v1: PPT transport notes

M3A adds an internal, daemon-memory transport for a project-owned PPT
generation request. It does not replace the legacy `POST
/api/projects/:id/ppt-agent` endpoint.

## API

- `POST /api/projects/:id/design-runs` accepts exactly `{ "agentId": "ppt",
  "action": "generate", "prompt": string }` and returns `202` with a run ID.
- `GET /api/design-runs/:runId/events` is owner-authenticated SSE. Every
  `workflow` event is JSON containing only `runId`, `sequence`, `timestamp`,
  `stage`, and `kind`.
- `POST /api/design-runs/:runId/cancel` is owner-authenticated and idempotent.

Runs are in-memory only and are intentionally lost on daemon restart. History
is replayed to reconnecting SSE clients; replay never invokes generation again.

## Event and cancellation safety

Generate runs emit only these stages: `created`, `brief_analyzed`,
`outline_planned`, `slides_planned`, `rendered`, `quality_checked`,
`persisted`, then exactly one terminal `completed`, `failed`, or `cancelled`.
Events are monotonically sequenced per run and contain no prompt, provider raw
output, configuration, token, or error details.

Cancellation remains eligible until the service enters the persistence
boundary. Once cancellation is observed before that boundary, the service
returns `cancelled` after any non-abortable provider call and performs no
artifact write, revision creation, or points consume. Once persistence starts,
cancel is idempotently reported as the current state so write/revision/consume
retain the existing atomic-cleanup behaviour.

## Adapter reuse and legacy compatibility

The generation service reuses the existing PPT workflow/provider, artifact
store, revision store, and billing port. It retains the legacy order:
preflight, generation, artifact write, initial revision, then post-write
consume. Failed post-write consumption removes the newly written files and
revision. The legacy route maps the same service result to its existing status
codes, fields, and Chinese messages.
