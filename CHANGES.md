# Maintenance change set

Prepared against the attached source snapshot of `Master-626/preset-ancestry-proof`, commit `fb0f0ff6c2d0f460faa8ca4170fc2f9e75de5fd1`.

## Scope

One focused CLI maintenance change: reject malformed audit output arguments and add an opt-in findings gate to direct INI comparisons. Improve usage documentation and add a dependency-free syntax gate to the existing CI matrix. The inheritance engine, browser app, case/report/session formats, runtime manifests, packaging logic, and runtime dependencies are unchanged.

Extract `preset-ancestry-proof-changes.zip` over the repository root. It contains only the changed/new text files listed below, at repository-relative paths, without a wrapper directory. Existing repository media remain in place.

## Changed and new files

| File | Status | Reason |
| --- | --- | --- |
| `.github/workflows/verify.yml` | Modified | Run `npm run lint` before tests in the existing Ubuntu/Windows matrix; retain both jobs, the pull-request trigger, and all action references. |
| `README.md` | Modified | Clarify setup, watchlist scope, native/case CLI usage, statuses, exit codes, create-only outputs, sessions, verification, and packaging prerequisites; add a short Chinese summary and preserve existing image/link targets. |
| `README.zh-CN.md` | Modified | Keep the Chinese guide consistent with the CLI feature, exit codes, syntax gate, and complete-source packaging requirement; preserve existing image/link targets. |
| `cli.mjs` | Modified | Reject missing/empty `audit --out` values and option tokens used as values; expose native commands in help and pass the existing clear-status policy to the native handler. |
| `package.json` | Modified | Add the zero-dependency `lint` script; dependency declarations and the lockfile remain unchanged. |
| `src/native-cli.mjs` | Modified | Add `impact --fail-on-findings`, applying the existing audit status policy after successful report output. |
| `tests/lint.test.mjs` | New | Prove nested ESM/CommonJS syntax errors and an empty scope fail, valid modules are checked without execution, and dependencies/generated output are excluded. |
| `tests/native-cli.test.mjs` | Modified | Exercise all seven finding statuses, default/gated behavior, identical reports, option ordering, output before exit 3, no overwrite, input/usage errors, and CLI help. |
| `tests/transport.test.mjs` | Modified | Reproduce malformed audit output arguments and assert exit 2, no report output, and no accidentally created files. |
| `tools/check.mjs` | New | Recursively run the current Node executable with `--check` on project `.mjs`/`.cjs` files; propagate failures and reject an empty scope without shell globbing. |
| `CHANGES.md` | New | Record the scope, full file list, reproductions, feature, verification, deletion list, and proposed PR/repository text. |

## Demonstrable bug and failing cases

### `audit --out` consumes a following option or accepts an empty value

Run in a fresh temporary directory, using the repository CLI path if needed:

```sh
node cli.mjs demo case.json
node cli.mjs audit case.json --out --fail-on-findings
```

Before this change, the second command returned **0** and created a file literally named `--fail-on-findings`. The parser had consumed the flag as the output filename, so the requested findings gate never ran.

The related command below also incorrectly returned **0** and wrote the report to standard output instead of rejecting the empty filename:

```sh
node cli.mjs audit case.json --out ""
```

After this change, both commands return **2**, report `Invalid or missing argument: --out`, produce no stdout report, and create no file. Tests also cover a trailing `--out`, a following unknown option, and repeated flag/output-option combinations. A deliberate filename beginning with `--` can still be supplied with a path prefix, such as `--out ./--report.json`.

The new regression test was run against an isolated copy of the original source and failed on the old successful exit code, then passed with the fix.

## One small feature: gate direct INI comparisons

```sh
node cli.mjs impact old.ini new.ini --preset "print:Tray series" --key perimeters --out evidence.json --fail-on-findings
```

The new flag reuses `runtime.json`'s existing `clearStatuses` policy through the CLI. It does not change report JSON or analysis:

- **0:** only `unchanged` or `masked` rows when the flag is set.
- **3:** at least one `changed`, `rewired`, `blocked`, `added`, or `removed` row when the flag is set.
- **2:** usage, input, analysis, or I/O failure, including an existing output file.

The full report is written before exit 3 is set. Omitting the flag preserves `impact`'s existing successful exit code 0 regardless of findings. The flag is accepted among the options after the two INI filenames. Repeated `--preset`/`--key`, stdout output, and create-only `--out` behavior continue to work.

## CI and compatibility

The workflow already covered pull requests. That trigger is retained, alongside pushes to `main`, the Ubuntu/Windows offline matrix, and the browser job. The only workflow addition is a required `npm run lint` step in the offline matrix. Existing action references are unchanged; no new pins or dependencies were added.

The checker uses Node built-ins and argument arrays, supports paths containing spaces, checks both `.mjs` and `.cjs`, and does not execute checked files. It exits nonzero for syntax/process failures or no discovered modules. There is no continue-on-error or successful fallback.

`package-lock.json`, `kit-members.json`, `runtime.json`, binary assets, and packaging scripts are unchanged. No new runtime file needs to be added to the offline kit: `src/native-cli.mjs` is already a required member. Default CLI behavior, report/session/case formats, and existing exit-code meanings are preserved; invalid output arguments now correctly use the documented error exit.

## Verification

Verified on Linux using Node.js **22.23.5** and **24.22.3**, Python **3.12.16**, and the repository's locked Playwright **1.56.1**.

| Command/check | Result |
| --- | --- |
| `npm run lint` | Passed on Node 22 and 24; 11 JavaScript modules checked. |
| `npm test` | Passed on Node 22 and 24: 32 tests total, 31 passed, 0 failed, 1 existing optional vendor-data test skipped. |
| `python tools/package_smoke.py` | Passed with both Node versions: two byte-identical distributions, successful extraction, and included-case audit. |
| `npm ci --ignore-scripts --no-audit --no-fund --fetch-retries=0 --fetch-timeout=10000` | Passed; installed the two locked development packages; lockfile unchanged. |
| `CHROME_PATH=<test-browser> npm run test:browser` | Passed under Node 22 using Chromium Headless Shell 141.0.7390.37 (Playwright build 1194). All three existing browser-check groups passed. |
| Regression against original source | The new audit argument test fails before the fix; the new native-gate cases reject the previously unsupported flag before the feature. |
| Archive inspection | Only the 11 listed UTF-8 text files, exact repository-relative paths, no wrapper directory or binary/dependency/build files. |

The browser check covered the atlas, masking/rewiring, reports, retest decisions, malformed import rollback, exact BOM/CRLF fingerprints, session restoration and rejection, mobile layout, and absence of page/console/network errors. The original browser script was used without changes. The environment's system Chromium launcher pointed to a missing binary; a separate test browser was used through the existing `CHROME_PATH` setting.

The optional vendor-control test is unchanged and deliberately skips when `PRESET_PROOF_VENDOR_INI` is absent. No tests added by this change are skipped. Windows execution was not available locally; the existing Windows CI job remains active, and the added code/tests use portable Node APIs without shell-dependent file handling.

### Source attachment and package-smoke verification

The supplied source ZIP stripped `docs/media/cover.png` and `docs/media/workbench.png`, both required by the existing `kit-members.json`. The unmodified attachment therefore fails package smoke with `ValueError: docs/media/cover.png` before any maintenance change.

For validation only, the original PNG bytes were retrieved from the exact source commit and restored into a separate complete verification tree. Their Git blob IDs were verified:

| Original file | Git blob ID |
| --- | --- |
| `docs/media/cover.png` | `32e44f380ca33b3a7be80485da489219b08ac75c` |
| `docs/media/workbench.png` | `1714b79a534d190127f819adf5d28cec2a7157df` |

The real packaging smoke command passed with those unchanged original assets. No placeholder media, missing-member bypass, or packaging relaxation was introduced. The change ZIP contains no binaries. Apply it to the full repository with its original media; a stripped-only checkout still needs those original required members to run packaging.

## Files to delete

**None.**

## Suggested PR title

Fix CLI output parsing and add an optional impact findings gate

## One-line repository description

Offline browser workbench and Node CLI for tracing PrusaSlicer preset inheritance and reviewing vendor-bundle changes.
