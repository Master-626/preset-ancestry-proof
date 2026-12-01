# A real vendor bundle, read as text

**Control:** select one ordinary FDM print preset in a historical PrusaResearch bundle, compare the file to itself and check two inherited values against the original lines. Matching a file to itself does not demonstrate a real-world update, prove every option is supported, or qualify a printer. The separately bundled fictional case exercises actual changes, masked changes and rewired paths.

| Input | Pinned record |
|---|---|
| Official publisher | [prusa3d/PrusaSlicer-settings](https://github.com/prusa3d/PrusaSlicer-settings/tree/72cfeb358a45ee7d77f47d93e38cdaae9d7df225) |
| Path | [live/PrusaResearch/0.1.18.ini](https://raw.githubusercontent.com/prusa3d/PrusaSlicer-settings/72cfeb358a45ee7d77f47d93e38cdaae9d7df225/live/PrusaResearch/0.1.18.ini) |
| Commit | `72cfeb358a45ee7d77f47d93e38cdaae9d7df225` |
| Size and SHA-256 | 46,006 bytes · `5fb95a72866064d28a53a3643922f7af62c663594ee99f377238e2584a71c4e7` |
| Terms | [Upstream repository license](https://github.com/prusa3d/PrusaSlicer-settings/blob/72cfeb358a45ee7d77f47d93e38cdaae9d7df225/License), GNU AGPL v3. The upstream bundle is not included in this MIT project. |

## Two independent witnesses

The preset is `print:0.20mm NORMAL SOLUBLE FULL`. Its [section and parent declaration at lines 466–467](https://github.com/prusa3d/PrusaSlicer-settings/blob/72cfeb358a45ee7d77f47d93e38cdaae9d7df225/live/PrusaResearch/0.1.18.ini#L466-L467) list two parents. Reading those sections directly gives the following expectations **before** consulting the engine:

1. `skirts`: the first branch reaches a common assignment at [line 93](https://github.com/prusa3d/PrusaSlicer-settings/blob/72cfeb358a45ee7d77f47d93e38cdaae9d7df225/live/PrusaResearch/0.1.18.ini#L93). The later-listed soluble-support parent sets this same key at [line 162](https://github.com/prusa3d/PrusaSlicer-settings/blob/72cfeb358a45ee7d77f47d93e38cdaae9d7df225/live/PrusaResearch/0.1.18.ini#L160-L162). The child has no local assignment; the expected winner is line **162**, literal **0**.
2. `layer_height`: the first-listed parent assigns this at [line 409](https://github.com/prusa3d/PrusaSlicer-settings/blob/72cfeb358a45ee7d77f47d93e38cdaae9d7df225/live/PrusaResearch/0.1.18.ini#L402-L410). The later parent and selected child do not assign it. The expected winner is line **409**, literal **0.2**.

These are file facts, not recommended print settings. No profile or embedded machine code is executed.

**Observed result:** the native CLI reported exactly two unchanged rows; both winner values, sections and source lines agreed with the manual checks. The test also found the losing line 93 in the trace and confirmed that the original file SHA-256 was unchanged after analysis.

## Reproduce locally

Save the pinned raw INI **without modifying its bytes** outside this checkout. From the source checkout set `PRESET_PROOF_VENDOR_INI` to its path and run:

```sh
node --test tests/vendor-control.test.mjs
```

With the variable unset, the third-party integration test is skipped; normal CI needs no external vendor data. A different hash fails deliberately, even if the file has the same name. Compare the same input via the public CLI with:

```sh
node cli.mjs impact PrusaResearch-0.1.18.ini PrusaResearch-0.1.18.ini --preset "print:0.20mm NORMAL SOLUBLE FULL" --key skirts --key layer_height
```
