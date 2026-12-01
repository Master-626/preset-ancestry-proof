# Preset Ancestry Proof

[![Preset Ancestry Proof — a real workbench preview](docs/media/cover.png)](https://master-626.github.io/preset-ancestry-proof/)

[![Verify](https://github.com/Master-626/preset-ancestry-proof/actions/workflows/verify.yml/badge.svg)](https://github.com/Master-626/preset-ancestry-proof/actions/workflows/verify.yml) · [中文说明](README.zh-CN.md) · [Recorded workflow](https://master-626.github.io/preset-ancestry-proof/) · [Download the offline kit](https://github.com/Master-626/preset-ancestry-proof/releases/tag/v1.0.0)

**Before adopting a PrusaSlicer vendor-bundle update, find which of your presets actually inherit the changed setting.** A parent edit can reach one preset, disappear behind a local override in another, or change the source chain without changing the value. The desk separates those cases and shows the line behind each finding.

## Try the West Pier case

Unzip the release, run `node cli.mjs serve` with **Node.js 22+**, then open the printed loopback address. No package installation, cloud account, printer or slicer is needed. Use `--port 0` if the default port is busy.

1. Open **Impact atlas** and select `perimeters` for **Tray series**: the shared parent changes from 3 to 4 and the tray inherits it. **Display shell** still says 5 because it overrides that parent. **Service jig** still says 3 because a later parent wins. **Corner bracket** still says 3 but now inherits it through another branch.
2. In **Source volumes**, import an accepted INI and a candidate INI. Index the names, choose exact, family-qualified presets and keys, and compare. This is a watchlist, not an exhaustive audit of everything installed.
3. Inspect the winning assignments, competing assignments and their source lines. Record a disposition separately from the computed finding. Under **Retest handoff**, export JSON or CSV, or save a session before closing. **Sessions contain the complete source INIs**: keep them private.

The original example watches four presets × two keys: **1 changed, 2 masked, 2 rewired, 3 unchanged**. The numbers in the example are teaching data, not process recommendations.

## Use the files you already have

```sh
node cli.mjs inventory old.ini new.ini
node cli.mjs impact old.ini new.ini --preset "print:Tray series" --key perimeters --out evidence.json
```

Replace the illustrative preset and key with names from your inventory. Repeat `--preset` and `--key` to compare the full selected cross product. For a repeatable check, keep a case JSON beside the two INIs:

```json
{"title":"Vendor update","baselineFile":"old.ini","candidateFile":"new.ini","presets":["print:Tray series"],"keys":["perimeters"]}
```

```sh
node cli.mjs audit case.json --out review.json --fail-on-findings
```

Alternatively `node cli.mjs demo west-pier.json` creates a case with both sources embedded. Use fresh output paths. For `audit`, 0 means the report was generated, 2 means an input/usage/I/O error, and 3 with `--fail-on-findings` means at least one row is not unchanged or masked. An exit code is not permission to deploy a profile.

## Evidence and boundaries

- [Resolution rules, statuses and data flow](docs/architecture.md). Understand why equal text can still be “rewired,” and why an undefined value is not a claimed slicer default.
- [Maintainer problem and alternatives](docs/research.md). PrusaSlicer already compares presets and transfers values; this is for a multi-preset update review and handoff.
- [Pinned official file test](docs/vendor-control.md). Two assignments were checked against the original source lines in an official PrusaResearch file. The third-party profile is not bundled.

This is a static comparison of literal values in the supplied FDM vendor bundles. It neither expands compatibility expressions nor generates G-code, writes profiles, predicts print results or connects to a printer.

## Reproduce

In the **source checkout**, run `npm test` (Node 22), `python tools/package_smoke.py`, and `python tools/package.py` (Python 3.10+ for packaging). The smoke test builds the offline ZIP twice, compares the bytes, extracts it and runs the included case. Check your download against the release's `SHA256SUMS.txt`. Browser QA uses `npm ci --ignore-scripts` then `npm run test:browser` with Chrome installed; use `CHROME_PATH` to select its executable.

[MIT license](LICENSE). Independent, AI-assisted project. No affiliation with or endorsement by Prusa Research.
