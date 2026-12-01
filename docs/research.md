# Why trace ancestry?

When a shop updates a bundle, the interesting question is not just “which lines changed?” It is “which of the named presets we actually use now get a different value, and which ones override it?”

In [PrusaSlicer issue #8677](https://github.com/prusa3d/PrusaSlicer/issues/8677), a user described repeatedly opening a comparison, switching profiles and carrying selected changes across. The ticket is closed. It illustrates a maintenance workflow; it is not evidence of an unfixed bug or a request specifically for this application.

PrusaSlicer already has [Compare Presets](https://help.prusa3d.com/article/compare-presets_301482), and [Prusa’s documentation](https://help.prusa3d.com/article/miscellaneous_1755) describes transferring values between profiles. Use the slicer for editing and comparing installed presets. This desk instead compares two supplied vendor INI files across a **reviewer-selected set of presets and keys**, keeping the winning source location and the overridden assignments for each. It generates a retest handoff, not a modified preset.

## Why a textual diff is ambiguous

In the [official vendor bundle description](https://github.com/prusa3d/PrusaSlicer/wiki/Vendor-bundles-and-updating-process), a preset can inherit from another named preset in the same file. Multiple parents are listed in order, separated by semicolons. If their inherited settings conflict, the later parent's effective value wins; an assignment on the child overrides the parents. A shared-parent edit can therefore affect many presets, only some of them, or none of the watched presets.

This is also visible in [PrusaSlicer 2.9.2's bundle flattener](https://github.com/prusa3d/PrusaSlicer/blob/version_2.9.2/src/libslic3r/PresetBundle.cpp#L1372-L1394): per-family resolution visits resolved parents in reverse priority, filling only settings not already present. It treats metadata such as `renamed_from` separately. A user-preset bundle that inherits from an installed system preset is a different case; it is not simulated by this application.

## What counts as evidence

A line number, named profile, literal assignment and input fingerprint are evidence of the files reviewed. They are not evidence of the installed slicer's defaults, active printer, project overrides, output toolpath or print quality. Macro expansion, conditional compatibility, saved 3MF and machine-level validation belong downstream. The desktop workbench neither runs vendor scripts nor sends profile edits to a printer.

The [pinned-file control](vendor-control.md) exercises a real PrusaResearch multi-parent preset and reports the two independently checked winning lines. It does not distribute the third-party bundle.
