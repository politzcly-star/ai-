# Design MVP PPT O1-B protection notes

## Runtime boundary

- The Design Run start body remains exactly 'agentId', 'action', 'prompt', and optional 'ticketId'. After owner verification, attachments and all invalid/unknown inputs create a terminal failed audit run with only a stable reason code and prompt lengths; they are then rejected before provider, artifact, revision, or billing work.
- Prompts are trimmed, must be non-empty, and are limited to 20,000 UTF-16 code units plus 64 KiB UTF-8. With the current 20,000-code-unit limit, the byte ceiling is normally unreachable; it remains an explicit second boundary for compatibility and future input changes. Character validation runs first.
- Generated deliveries must report 1 through 40 slides. The gate runs before 'beginPersistence', artifact writes, revision creation, and charging.
- A user may have one active PPT generate run, and a project may have one active PPT write run, in the current single-daemon SQLite model. Same-ticket retries reuse their run. A different blocked ticket receives a stable failed rejection run and safe 409; it performs no business work.

## Audit and correlation

- A safe 'x-trace-id' containing only letters, digits, '_', '.', ':', or '-' is propagated to the run and returned as 'X-Trace-Id'. Invalid values are ignored and replaced by a generated trace ID.
- SQLite 'agent_run_events' is the append-only system of record. Audit events use the overall sequence; workflow replay uses its own nullable 'workflow_sequence', so audit records never enter SSE and the five-field SSE shape is unchanged.
- Metadata is scalar and allowlisted. Prompt text, model output, file content, raw errors, stacks, credentials, cookies, tokens, and configuration secrets are not stored or logged.
- Disabled-provider runs record 'model_call.ppt_planner' as 'skipped', with provider/model null and input/output/cached token counts persisted as nullable values. Available point cost and safe artifact/billing references are recorded.
- Structured JSON audit output is one parseable line per event with a 30-day operator retention contract. The Langfuse adapter is disabled, reads no configuration, and performs no egress; pure sink evidence lives in 'agent-audit.test.ts'.

## Retention and operations

- Registration reconciles incomplete runs but does not execute retention deletion. The isolated 90-day terminal-only retention helper is available for a separately authorized operational trigger; active and recent runs remain. Event removal is explicit before run removal and is also protected by the foreign-key cascade.
- O1-B adds columns and indexes idempotently to both fresh and O1-A-shaped databases. It does not mutate production remotely, add a scheduler/backend, deploy, restart, or configure external telemetry.
- Residual observability risk: events have safe trace/span identifiers, but richer parent/child span hierarchy is deferred; this does not affect replay, boundary enforcement, or billing safety.
