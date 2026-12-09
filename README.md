# Preset Ancestry Proof

[![Preset Ancestry Proof — a real workbench preview](docs/media/cover.png)](https://master-626.github.io/preset-ancestry-proof/)

[![Verify](https://github.com/Master-626/preset-ancestry-proof/actions/workflows/verify.yml/badge.svg)](https://github.com/Master-626/preset-ancestry-proof/actions/workflows/verify.yml) · [中文说明](README.zh-CN.md) · [Recorded workflow](https://master-626.github.io/preset-ancestry-proof/) · [Download the offline kit](https://github.com/Master-626/preset-ancestry-proof/releases/tag/v1.0.0)

**Trace which PrusaSlicer presets inherit a vendor-bundle change before deciding what to retest.** Compare accepted and candidate INI files, select exact presets and settings, and inspect each winning assignment, inheritance path, and physical source line. A parent edit can reach one preset, be masked by another preset's override, or change the ancestry without changing the value.

The browser workbench and Node CLI share the same comparison engine. Both run locally with **no runtime dependencies**; neither needs a cloud account, slicer installation, or printer. The watchlist defines the review scope: this is not an audit of every profile installed on a workstation.

## Quick start

Use **Node.js 22 or newer**. Extract the offline kit or open a source checkout, then run:

```sh
node cli.mjs serve
```

Open the loopback address printed in the terminal. No `npm install` or build step is needed to use the app or CLI. If the default port is busy, run `node cli.mjs serve --port 0` to choose an available port.

### Explore the bundled West Pier case

1. In **Impact atlas**, select `perimeters` for **Tray series**. Its shared parent changes from 3 to 4, and the tray inherits the change. **Display shell** stays at 5 because of a local override. **Service jig** stays at 3 because a later parent wins. **Corner bracket** stays at 3 but inherits it through a different branch.
2. In **Source volumes**, import an accepted INI and a candidate INI, index their names, and select family-qualified presets and exact setting keys. Compare the chosen scope.
3. Inspect the winning and shadowed assignments and their source lines. Record retest decisions separately from computed findings. In **Retest handoff**, export JSON or CSV, or save a session to resume later.

The fictional example watches four presets × two keys: **1 changed, 2 masked, 2 rewired, 3 unchanged**. Its values illustrate inheritance; they are not process recommendations.

**Saved sessions contain both complete source INIs and review notes.** Keep them private when the inputs contain internal settings. Reports and CSV exports are evidence; a session is the file to reopen in the browser.

## Compare your own files from the CLI

Use UTF-8 vendor INIs. Inventory lists exact preset identifiers and selectable setting keys across both files; it does not resolve display aliases.

```sh
node cli.mjs inventory old.ini new.ini
node cli.mjs impact old.ini new.ini --preset "print:Tray series" --key perimeters --out evidence.json
```

Replace the illustrative names with identifiers from your inventory. Repeat `--preset` and `--key` to compare their full cross product. Without `--out`, the JSON report goes to standard output. **Output files are create-only:** choose a fresh path instead of overwriting an existing report or input.

### Gate a native-file comparison on findings

`impact` supports the same optional findings gate as `audit`, without requiring a case JSON:

```sh
node cli.mjs impact old.ini new.ini --preset "print:Tray series" --key perimeters --out evidence.json --fail-on-findings
```

The complete report is written first. With this flag, a changed, rewired, blocked, added, or removed row sets exit code **3**. Unchanged and masked rows alone return **0**. The flag may appear anywhere among the options after the two INI filenames. Omitting it keeps the normal successful exit code **0**, even when findings are present.

### Keep a repeatable case

Save a case JSON beside your two INIs:

```json
{
  "title": "Vendor update",
  "baselineFile": "old.ini",
  "candidateFile": "new.ini",
  "presets": ["print:Tray series"],
  "keys": ["perimeters"]
}
```

```sh
node cli.mjs audit case.json --out review.json --fail-on-findings
```

`baselineFile` and `candidateFile` resolve relative to the case JSON, not the terminal's current directory. Alternatively, embed the source texts as `baseline` and `candidate`; use only one input form per side. `node cli.mjs demo west-pier.json` writes a ready-to-run example with both sources embedded. Run `node cli.mjs --help` for command usage.

### Findings and exit codes

| Finding | Meaning |
| --- | --- |
| **Changed** | The winning literal differs. |
| **Masked** | A lower-priority assignment changed, but the same higher-priority value still wins. |
| **Rewired** | The value is equal, but its winning path or ordered inheritance graph changed. |
| **Added / removed** | Explicit or inherited evidence appears on only one side; runtime defaults are not inferred. |
| **Blocked** | The selected evidence is missing, ambiguous, or outside supported semantics. |
| **Unchanged** | The watched literal, winning path, parent graph, and shadowed assignments agree. |

For both `audit` and `impact`:

| Exit code | Meaning |
| --- | --- |
| **0** | A report was generated; with `--fail-on-findings`, every row is unchanged or masked. |
| **2** | Input, usage, analysis, or I/O error, including an existing output path or missing option value. |
| **3** | `--fail-on-findings` was set and at least one row requires review. The report was still generated. |

An exit code or unchanged row is not permission to deploy a profile.

## Evidence and boundaries

- [Resolution rules, statuses and data flow](docs/architecture.md): how later parents and local overrides win, why equal text can still be rewired, and where input/traversal limits apply.
- [Maintainer problem and alternatives](docs/research.md): PrusaSlicer already compares presets and transfers values; this tool supports a multi-preset update review and handoff.
- [Pinned official file test](docs/vendor-control.md): two assignments were checked against the original lines in an official PrusaResearch file. That third-party profile is not bundled.

This is a static comparison of literal values in supplied FDM vendor bundles. It does not expand compatibility expressions, substitute runtime defaults, generate G-code, write profiles, predict print results, or connect to a printer. Missing parents, cycles, ambiguous assignments, and unsupported structured settings remain visible as blocked evidence.

## Development and verification

From the source checkout, use Node.js 22+ and Python 3.10+:

```sh
npm run lint
npm test
python tools/package_smoke.py
```

These checks need no npm installation or network access. `lint` runs `node --check` on project `.mjs` and `.cjs` files, including tests, while excluding dependency and generated-output directories. Syntax errors, process failures, and an empty check scope fail the command. `npm test` runs the offline `node:test` suite, including CLI and syntax-gate regression tests. The existing optional official-file control is skipped unless `PRESET_PROOF_VENDOR_INI` points to the exact file described in [the control instructions](docs/vendor-control.md).

The package smoke test builds the offline ZIP twice, compares its bytes, extracts it, and runs the included case. Run it from the **complete source checkout**, including `docs/media/cover.png` and `docs/media/workbench.png`; archives with stripped media are missing required package members. Missing members are errors. To build the kit explicitly:

```sh
python tools/package.py
```

The ZIP and `SHA256SUMS.txt` are written to `dist/`. Check downloaded kits against the release's checksum file.

Browser QA additionally needs the locked development dependency and a Chrome/Chromium executable:

```sh
npm ci --ignore-scripts
npm run test:browser
```

Set `CHROME_PATH` to the executable when Chrome is not installed in its usual location. For example, on Linux: `CHROME_PATH=/usr/bin/chromium npm run test:browser`. The CI workflow keeps the Ubuntu/Windows offline matrix and a separate browser job, and runs on pushes to `main` and pull requests. The offline matrix gates on lint, tests, and package smoke.

## 中文简介

Preset Ancestry Proof 是本地运行的 PrusaSlicer 供应商预设继承审校工具。导入旧版与新版 INI，按精确预设名和设置键追踪生效值、覆盖关系、继承路径与源文件行号，再导出复验交接报告。浏览器界面和 Node CLI 均无运行时依赖。

使用 Node.js 22+ 运行 `node cli.mjs serve` 即可打开工作台。`impact` 和 `audit` 均可加 `--fail-on-findings`：报告照常生成，存在值变更、继承改道、阻塞、新增或移除时退出码为 3；仅不变或被覆盖时为 0；输入、参数或读写错误为 2。输出文件不会覆盖已有文件。会话包含完整源 INI，请妥善保存。开发验证运行 `npm run lint`、`npm test` 和 `python tools/package_smoke.py`；打包须保留仓库原有图片。详见[完整中文说明](README.zh-CN.md)。

[MIT license](LICENSE). Independent, AI-assisted project. No affiliation with or endorsement by Prusa Research.
