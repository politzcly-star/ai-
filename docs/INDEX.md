# Documentation index

This index is the authority map for the repository as of M9. A document is
not a production-availability claim unless it is a current control document
and has passed its stated Gate.

## Current control documents

- [Route B capability maturity and modular-monolith boundary](route-b-capability-maturity.md)
- [M9 Task Packet](../tasks/PLATFORM-HISTORY-CLOSURE-MODULAR-MONOLITH-M9.md)
- [Route B Dashboard MVP Task Packet](../tasks/ROUTE-B-DASHBOARD-MVP.md)
- [Route B entry governance Task Packet](../tasks/ROUTE-B-ENTRY-GOVERNANCE.md)
- [Route B Video Beta MVP Task Packet](../tasks/ROUTE-B-VIDEO-BETA-MVP.md)

## Retained historical evidence

- `tasks/` — frozen Task Packets, including their authorization and acceptance
  boundaries.
- `audits/` — Gate Reports and review evidence. The M9 Gate Report is retained
  here when the independent review is complete.
- `evals/` — visual, Office, and production Gate evidence; it is never cleanup
  material merely because a newer control document exists.
- `docs/design-mvp-ppt-*.md`, [ppt-agent-phase1.md](ppt-agent-phase1.md), and
  [design-mvp-ppt-m4-powerpoint-wps-checklist.md](design-mvp-ppt-m4-powerpoint-wps-checklist.md)
  — PPT implementation and Human/Office evidence.
- [architecture.md](architecture.md), [design-systems.md](design-systems.md),
  and [testing/e2e-coverage/README.md](testing/e2e-coverage/README.md) —
  maintained reference material, not Route B sequencing authority.

## Superseded planning material

- [roadmap.md](roadmap.md) is retained for historical context. Route B order,
  public capability claims, and maturity are controlled by the current Route B
  document above.
- `docs/plans/`, `docs/rfc-drafts/`, and `docs/superpowers/` are dated design
  records. They are not current release commitments unless a newer Task Packet
  explicitly adopts them.

## Deleted in M9

- `apps/web/src/components/ProjectView.tsx.orig` — tracked editor backup
  (Git-recoverable); duplicated the live component and carried no Gate,
  visual, Office, or production evidence. No tracked evidence was deleted.
