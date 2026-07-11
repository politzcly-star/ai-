# DESIGN-PPT-MVP-M2A prompt-pack notes

Base: `7cab5c6`

## Versioned packs

The pure PPT prompt-pack module exports these stable identities:

- `ppt-general-zh@1`
- `ppt-business-report-zh@1`
- `ppt-marketing-proposal-zh@1`
- `ppt-project-solution-zh@1`

Chinese `annual` and `finance` inputs select the business-report pack;
`launch`, `event`, `brand`, and `franchise` select the marketing-proposal
pack; `product`, `healthcare`, and `government` select the project-solution
pack. English and unrecognised scenarios use the deterministic general pack.

Pack selection is deliberately metadata-only in M2A. It does not add a field
to the planner payload or otherwise change the model-input contract.

## Preserved planner contract

`createPptAgentDelivery` now calls `buildPptPlannerPrompt` from the pure
module for its real planner invocation. The extracted builder preserves the
prior `systemPrompt` text and the JSON `userPrompt` shape and values:

- schema
- selected scenario persona
- selected template pack
- PPT and response language
- slide count
- content-strategy instructions and no-chain-of-thought restriction

The legacy PPT route is not changed. Authentication, project ownership,
billing timing, artifact writes, cleanup, request, and response behavior stay
in the existing route/workflow adapters.
