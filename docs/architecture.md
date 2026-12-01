# Anatomy of a finding

Consider the demo's Tray series. Rather than comparing the raw INI lines of the child section (which do not change), the engine resolves the two chains independently, then compares the literal that each chain supplies. It can also show why another preset remains unaffected by the very same parent edit.

```text
accepted INI ── parse + index ─┐
                              ├─ selected preset × key ─► traces ─► impact rows
proposed INI ── parse + index ─┘                              └─► review worklist
                             no slicer, plugins, printer or online catalog
```

## Inputs and scope

A case contains `baseline` and `candidate` INI strings, arrays of exact `presets` and `keys`, and an optional title. The CLI also accepts `baselineFile` / `candidateFile` instead of the respective embedded string. File paths resolve relative to the case JSON. The native `inventory` and `impact` commands accept two filenames directly. Cases and reports are distinct; an exported worklist is not a configuration file.

- Section IDs include their family: `print:`, `filament:` or `printer:`. A name such as `*common*` refers to the **same file and family** as the child. Hidden template sections are legitimate ancestors. Vendor and model metadata sections are not preset definitions.
- Parse the first equals sign on an assignment line. Blank lines and whole-line comments are ignored. Whitespace around names/values is stripped for comparison, but semicolons inside ordinary values and list items are **not** split or evaluated. Different spellings such as `0.20` and `0.2` may therefore be reported as different literals.
- Only `inherits` has parent-list grammar: semicolon-delimited names, with supported quoted names and escaped quote/backslash. Malformed entries, unsupported escapes and duplicate parents are not silently repaired. Ambiguous duplicates, missing parents or cycles on the selected ancestry produce diagnostics.
- The watchlist is not a dictionary of all Prusa options. Alias, rename, compatibility and script/credential metadata are not selectable as ordinary inherited settings. Structured `custom_parameters_*` merges are outside the literal model and block that field. No runtime defaults or user-to-system preset lookups are attempted.

## Resolution and classification

[src/engine.mjs](../src/engine.mjs) has no I/O. It walks each preset's reachable same-family graph. The assignment order is parent branches left-to-right, with each parent's inherited and local assignments already in priority order, then the selected preset's own assignments. A shared ancestor can appear in two different paths; both routes matter when deciding which value wins. Each explicit value retains the section, physical source line and path. Moving an unchanged line for a comment does not by itself become an engineering change.

Classification, in precedence order:

| Finding | What happened |
|---|---|
| **Blocked** | Required evidence is absent on both sides, a selected chain is ambiguous, or the key needs unsupported semantics. No retest disposition may be attached. |
| **Added / removed** | A previously absent explicit/inherited value appears on one side only. The effective runtime default on the other side remains unknown. |
| **Changed** | Winning literals differ. Follow each winner to its declaration. |
| **Rewired** | The literal is equal but its winning path **or the ordered parent graph** changed. This can affect keys even when both traced values originate in an unchanged common ancestor. |
| **Masked** | Graph and winner are stable, but lower-priority assignments differ behind them. |
| **Unchanged** | Winner, ordered ancestry and the shadowed assignments agree for the watched key. This is not a general bundle or print-quality approval. |

Depth, graph visits, keys, output volume and Cartesian watchlist size have bounds; a narrower review is preferable to silently omitting evidence. Per-side INI text is limited to 8 Mi characters and 150,000 lines; the watched preset × key cell count is limited to 8,192. A transport/file-size allowance is not a guarantee that analysis of that input fits the engine limits.

## Reports, persistence and recovery

- The report identifies both source texts by SHA-256 over UTF-8. Its audit ID binds those digests with the title and ordered preset/key lists. Row IDs additionally bind the preset and key. A hash detects a mismatched session, not the identity of an author or a digital signature.
- The browser's [app module](../src/app.mjs) operates on imported files in memory. A decision carries the matching row/audit IDs, reviewer, disposition and note. A source/scope change does not carry that decision forward. A saved session embeds both full inputs; treat it as confidential even if the selected evidence excludes script fields.
- When opening a session, the app recomputes the audit and validates the decision associations before replacing the active workspace. Keep the last valid session while resolving a malformed input file. JSON and CSV exports are reports; neither mutates the INI or configures a printer.
- [cli.mjs](../cli.mjs) serves an allowlist of static assets on loopback. The CLI and UI both call the same resolver; the runtime has no npm dependencies. CLI outputs use create-only writes. Use a new output path after a failed overwrite attempt.

## Independent checks

The [fixture](../examples/case.json) is original fictional data. [A separate pinned control](vendor-control.md) ran one official multi-parent preset through the engine and checked two winners and a shadowed line directly against the unchanged source. The external file is not bundled and the test does not execute its contents.
