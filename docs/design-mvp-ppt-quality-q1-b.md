# PPT quality Q1-B implementation evidence

Q1-B makes Q1-A's planning seam executable in the daemon's local PPTX and preview renderers. It preserves `SlideSpec`, public routes, Design Run, billing, artifacts, revision, and audit semantics.

## Rendered families

`content/agenda` uses a focal editorial composition; `comparison` uses a three-part decision contrast; `process/timeline/roadmap` uses an alternating connected path; `matrix/case-study` uses an ecosystem hub; and `chart/big-number` uses a data signal dashboard. The family is selected deterministically by `quality-plan.ts`, so it does not need a provider call.

## Evidence boundary

`run-q1-baseline.ts` renders the five frozen fixtures and writes 50 sanitized 1280x720 SVG pages under ignored local evaluation artifacts. The static SVG renderer is default-deny: it rejects every `href`/`xlink:href`/`src`, every style element or attribute, script, foreign-object, embedded image, and event-handler markup. It therefore accepts no URL-bearing SVG feature, including fragments, protocol-relative, FTP, HTTP, data, file, or JavaScript values.

Each SVG has an explicit generated-element schema and `data-q1-id`/`data-q1-role` records. The runner treats the emitted SVG bytes—not that schema—as the geometry and style source of truth: a strict visible-element/attribute allow-list parses actual bounds, text sizes, fills and containing backgrounds. It rejects unknown visible elements, duplicate or missing identities, tag/role mismatches, URL-bearing presentation attributes, unparseable paths, clipping, intersections and text collisions. The runner writes a `svg-quality-probes.json` beside each deck: each page independently checks 1280x720/48px rails, 20px cell gaps, 18px body and 14px footnote metadata, text contrast, and one largest primary focal cell. A missing/mismatched element or an uncheckable page is false/unverified; deck V1 is the all-10-page conjunction, not the first page result.

Preview and PPTX only share the deterministic `createSlidePlan(...).family` decision in Q1-B. This is tested as family-selection consistency; neither responsive preview geometry nor Office text wrapping is claimed to be geometrically identical to the SVG evidence. The `cover` fallback remains outside the five-family candidate comparison and is not called equivalent quality evidence.

The local Puppeteer package is installed but its Chrome binary is absent. The renderer deliberately does not download it, so no 1920x1080 PNG pages are claimed. The fixed OpenCLIP weights are likewise absent and V2 remains unavailable. These constraints, plus no collected independent human blind review and no PowerPoint/WPS inspection, mean Q1-B cannot claim parity with the public reference examples.
