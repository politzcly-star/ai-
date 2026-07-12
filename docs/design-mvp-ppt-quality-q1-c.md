# Q1-C local visual evidence

Q1-C makes Q1's browser evidence repeatable without relying on a provider, a production service, or public-reference image retrieval. `capture-q1-visual-evidence.ts` starts a temporary loopback HTTP server, uses an installed local Edge/Chrome executable in headless mode, explicitly disables inherited proxy use with `--proxy-server=direct://` and `--proxy-bypass-list=*`, blocks external name resolution with a `127.0.0.1`-only resolver exception, uses a temporary browser profile, and writes PNG proof only under ignored evaluation artifacts.

The candidate source is the Q1-B sanitized 1280x720 SVG. The comparison source is the existing legacy HTML preview. Each has its own recorded SHA-256 and becomes a 1920x1080 PNG. A reviewer receives only deterministic neutral pair IDs and `left.png`/`right.png`; the source reconciliation key remains outside the reviewer package.

`verify-q1-visual-evidence.ts` is the independent acceptance check for a completed capture: it parses `png-proof.json`, requires its root-level reconciliation key, verifies the 50/50 record distribution, and recomputes all 100 source SHA-256 values, all 100 PNG SHA-256 values, and every 1920x1080 PNG header.

This proves local browser rendering and enables blind review. It does not import, reproduce, or automate comparison against the public reference. It also does not prove PowerPoint/WPS editability, establish V2 style similarity, or collect human scores.
