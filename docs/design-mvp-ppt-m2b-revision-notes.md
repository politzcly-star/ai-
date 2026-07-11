# DESIGN-PPT-MVP-M2B Revision Notes

Project-owned PPT revisions use the existing `artifact_versions` table only.
No schema, migration, generic artifact route, auth, or points implementation
was changed.

## API

- `GET /api/projects/:id/ppt-artifacts/:artifactId/revisions` lists only the
  current owner's matching revisions.
- `POST /api/projects/:id/ppt-artifacts/:artifactId/revise` accepts
`revisionId`, `slideId`, and `instruction`. It updates one selected slide,
writes a new PPTX/preview pair, and creates a new snapshot.
- `POST /api/projects/:id/ppt-artifacts/:artifactId/revisions/:revisionId/rollback`
  creates a new version pointing to an existing snapshot. It does not render,
  call a model, or consume points.

The legacy generation endpoint is unchanged except for its additive `artifact`
response field after the initial revision snapshot persists successfully.

When AI is configured, revision sends the selected source `SlideSpecSlide` and
instruction to the existing text provider and accepts exactly one validated
replacement slide. Unselected slide objects and all stable slide IDs are
retained unchanged. The deterministic edit is used only when the provider is
disabled or returns no result; invalid provider output fails safely before any
files, snapshot, or charge are retained.

## Billing and cleanup

Single-slide revision uses the existing `costPerCall`, preflight, and
post-artifact consumption port used by legacy PPT generation. The sequence is:

1. authenticate and resolve the owner project;
2. preflight points;
3. write PPTX and preview, then store the revision snapshot;
4. consume points;
5. on a post-write consume race, remove both new files and only the newly
   created version.

Snapshot write failures and earlier failures retain neither new files nor a new
version, and consume no points. The snapshot keeps an artifact-scoped stable
ID for each slide; revision replaces only the selected slide object.
