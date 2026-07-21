# Gate Report: Route B Video Beta production deployment — 3276f78

Decision: **BLOCKED / NO-GO for UI and Provider acceptance**

The controlled candidate deployment is technically healthy: the exact offline archive checksum was verified before load; only `taolong` was recreated; the candidate is running/healthy with restart count 0; and the four public route checks returned HTTP 200. No Provider request was made.

The effective xAI/Grok key boolean is false. Remote-only checks found no non-empty host environment key, no Compose XAI/OD_GROK declaration, and no running-container key. A persisted media configuration file exists but does not resolve an effective Grok key. One attempted minimal pass-through addition resolved blank in the non-interactive Compose process and was immediately restored from its protected Compose backup; the service then returned healthy.

The authorized historical-refund preparation created a consistent pre-refund database backup. A project-anchored reconciliation then identified failed Video task `c6b40955-f743-4fb2-8c60-8f7613c5be4d`: exactly one linked Video consume for one point, and exactly one refund whose `refTxId` matches that consume. The current user balance is 87, equal to that refund's `balance_after`. Earlier non-Video consumes in the bounded window account for the difference from 89, but their legitimacy was not assessed. The correct classification is **Video already refunded plus other consumption**. No direct SQL update, unlinked refund, or duplicate compensation was performed.

Residual risk remains material: authenticated UI acceptance, the single capped Provider request, and artifact/ledger behavior remain unproven until the xAI credential is made available to the non-interactive production Compose process. The reconciled historical Video refund is not a remaining blocker.
