# DESIGN-PPT-MVP-M1A recovery notes

Source checkpoint: `55925afb174948229bceba5c9e202c88e3bbd393`

## Recovered PPT pure modules

Recovered the M0 `reuse` PPT module set under `apps/daemon/src/ai/ppt/`, with
the matching 14 focused `ppt-agent-*.test.ts` fixtures. These modules import
only sibling PPT modules, Node's module loader, or `jszip`; they do not import
the legacy `ppt-agent.ts` facade, server, database, billing, auth, route, or
project-file code.

The inherited `apps/daemon/src/ai/ppt/types.ts` was the only pre-existing
dirty path. Its only semantic difference from the checkpoint was a trailing
blank line, which was removed inside the allowlist.

`ppt-agent-intent.test.ts` was repaired to import the recovered pure
`ai/ppt/intent` module instead of the prohibited legacy `src/ppt-agent.ts`
facade. Its assertions remain focused on intent and language policy behavior.

## M1A workflow boundary

Added a pure event/runtime contract and `PptGenerateWorkflow` using injected
planner, renderer, artifact sink, event sink, clock, and cancellation signal.
No production adapter was added for HTTP, provider/network, filesystem,
artifact storage, billing, auth, database, or routes.

The workflow returns a typed completed, failed, or cancelled result. It emits
sequenced structured events and prevents emissions after a terminal event.
The focused test covers fake-port success, planner/renderer failures without a
result artifact, and cancellation after planning before renderer/artifact use.

## Verification repair

The first dependency-backed Local Gate exposed an incomplete success-path test
expectation: the workflow correctly emits eight events, not seven. The eighth
event is the single terminal `{ stage: 'completed', kind: 'completed' }`
event after persistence completes. The test now declares every expected
sequence/stage/kind tuple and separately asserts that the terminal-event set
contains exactly that one event. No workflow behavior or adapter boundary was
changed.

## Deferred work

Legacy route/provider/artifact/billing adapters remain deferred to M1B. This
commit does not claim user-facing generation, legacy API compatibility, real
PPTX persistence, or billing behavior.
