# Sidebar Plus (dsh-workbench-plus)

A DSH plugin that supplements two existing surfaces without adding a new sidebar:

1. **Shell auto-detection** — adds installed shells that DSH does not list by default (PowerShell 7, Git Bash, WSL, Nushell) to the existing **New terminal** shell menu.
2. **Bottom docking for the right sidebar** — the same right sidebar can dock at the bottom instead of the right edge. Its height is draggable and persists across reloads.

## Features

### Shell auto-detection

- Open the right sidebar → click the arrow next to **New terminal**.
- Detected shells:
  - PowerShell 7 / PowerShell 7 Preview (resolves WindowsApps App Execution Aliases to the real package path)
  - Git Bash (derived from `git.exe` on PATH and common Git install locations)
  - MSYS2 Bash, Cygwin Bash
  - WSL (`wsl.exe --list --quiet`): DSH's `create` only carries a shell path and the Host picks the first path match, so distributions that share one `wsl.exe` cannot be told apart. The plugin therefore adds **one** entry: `WSL: <distro>` when a single distribution exists, or `WSL` (default distribution) when several do.
  - Nushell
- The stock default shell, `cmd.exe` and `powershell` stay first; detected profiles are appended.
- Launch arguments are derived per shell: `-NoLogo` for PowerShell 7, `-i` for Git/MSYS2/Cygwin/Nushell, `-d <distro>` for a single WSL distribution (the default distribution is used otherwise).
- Discovery is cached for 30 seconds and fails open; a WSL timeout never breaks the stock menu.
- No discovered shell is executed during discovery. The only command is a hidden, read-only, 1.5-second-timeboxed `wsl.exe --list --quiet`.

> GUI terminal applications (Windows Terminal, Tabby, Cmder, …) are intentionally not supported: they cannot run as an embedded PTY tab.

### Bottom docking

- Right sidebar start page → **More tools** → **Dock panel to bottom**.
- The dock occupies only the **conversation column** (the left sidebar keeps its full height); it does not span the whole page.
- Drag the panel's top edge to resize; double-click to reset. The composer moves above the dock and is never covered.
- In bottom mode the guide becomes a top-aligned, wrapping list that scrolls vertically, with every card in a row sharing the row's height, so all cards stay reachable in a short dock (right mode keeps DSH's original layout).
- Also in bottom mode, the sidebar's **expand and collapse** button glyphs are rotated 90° clockwise (DSH's own icon reused: the right-edge divider becomes a bottom line), so the style is identical by construction; docking back to the right, or a narrow window, keeps the stock orientation. Only the graphic is transformed — tooltip, shortcut and click behavior stay untouched.
- **More tools** → **Dock panel to right** restores the original position; a **Reset bottom panel height** row appears while docked.
- Position and height live in `localStorage` under `dsh.workbench-plus.v1`.
- Drag cost: dock variables live on the **frame element** (not `:root`, so a drag frame restyles less of the document); pointer moves only record a coordinate, coalesce in rAF, skip unchanged values and no longer force a layout read on every raw pointer event; the 1s heartbeat and width tracking pause during a drag, and panel/conversation hover hit-testing is suspended. In right mode the plugin no longer publishes a width variable, removing its per-frame contribution to DSH's own width drag (the remaining width cost is first-party conversation/terminal reflow, which this plugin does not replace).
- Bottom mode is active only at viewport widths ≥ 768px; narrow windows, the drawer sidebar and fullscreen keep DSH's original layout.
- Collapse/expand, session switches and page reloads keep working.

> By design this plugin does **not** rewrite DSH's built-in “right sidebar” copy; it contributes its own neutral “panel position” rows.

## Install

### Current workspace install

The desktop profile installs the plugin as a **bundle**, and the Plugins page switch decides whether it is enabled:

- dependency in `C:\Users\YANG\.dsh\profiles\desktop\package.json`:
  `"dsh-workbench-plus": "link:D:/dshplugin"`
- the switch adds/removes `"dsh-workbench-plus"` in `dsh.profile.bundles`. Profile management applies a toggle live: **verified in this workspace on 2026-11-05 — enabling took effect without a restart** (the client slot `sidebar-plus-dock` appeared immediately and the Host row mounted); disabling is likewise immediate.
- after changing plugin **source**, quitting and reopening DSH completely is still recommended (`Ctrl+R` does not reload plugins).

The **Plugins page toggle is the only switch**: turning it off removes the bundle entry and unloads both halves.

> The plugin is currently **enabled** in this workspace (2026-11-05 16:13, enabled through the plugin manager API, equivalent to the Plugins page switch). To disable it, use that switch; do not hand-edit `cordis.patch.yml`.

> Do not also add a `workbench-plus` insert row to `cordis.patch.yml`. The bundle already inserts that loader row; a second insert made the Plugins page toggle ineffective. The current `cordis.patch.yml` contains only a note, no insert row.

### Reinstall from the local path

```powershell
$pnpm = 'C:\Users\YANG\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.mjs'
node $pnpm add --dir 'C:\Users\YANG\.dsh\profiles\desktop' 'link:D:\dshplugin'
```

Then add `dsh-workbench-plus` to `dsh.profile.bundles`, or use **Plugins → Add plugin → local directory** and enable it. The package declares `dsh.bundle.patch`, so it installs as a bundle.

> Do not add a `workbench-plus` row to `cordis.patch.yml` as well. The bundle already inserts it; a duplicate makes the Plugins page toggle ineffective.

## Disable / uninstall

- **Disable**: turn off **Sidebar Plus** on the **Plugins** page (equivalent to removing the bundle from `dsh.profile.bundles`).
- **Uninstall**:
  ```powershell
  $pnpm = 'C:\Users\YANG\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.mjs'
  node $pnpm remove --dir 'C:\Users\YANG\.dsh\profiles\desktop' dsh-workbench-plus
  ```
  and remove `dsh-workbench-plus` from `dsh.profile.bundles`.

Disabling restores `terminalController.shells` and removes the injected dock style, attributes, handle and CSS variables.

## Compatibility

- Target DSH: `>=0.2.1-rc.1 <0.3.0-0` (`engines.dsh`).
- Source-level compatibility was re-checked against **DSH 0.2.2-rc.1**: all 8 first-party contracts (`terminalController.shells`, `sidebarRightTabs`/`keepMounted`, the guide actions slot, DOM attributes/grid, theme variables, client manifest, locale) still hold, and were re-verified on **0.2.2-rc.3** on 2026-11-18. See [docs/compat-dsh-0.2.2-rc.1.md](docs/compat-dsh-0.2.2-rc.1.md).
- Primarily validated on Windows. macOS/Linux get Nushell detection; other shells stay with DSH's stock discovery.
- Bottom docking relies on first-party data attributes: `[data-rightbar-col]`, `[data-sidebar-right-panel]` (`push`/`fullscreen`), `[data-sidebar-right-open]`, `[data-rightbar-collapsed]`, `[data-rightbar-fullscreen]`, `[data-side="rightbar"]` (used only to hide DSH's own rightbar resize handle).
- The conversation column is found as `[data-rightbar-col]`'s `previousElementSibling` and temporarily marked with the plugin-owned `data-dsh-dock-center-col`; the marker is removed on unload.
- The bottom-mode horizontal guide layout is scoped by the first-party stable attribute `[data-sidebar-right-guide]` and only overrides the centered layout in that mode; if the attribute disappears the rules do not match and DSH's original layout applies (fail-open).
- The bottom-mode expand/collapse glyph rotation is **pure CSS**: under `[data-dsh-dock-position="bottom"]`, the `svg` inside `[data-sidebar-right-expand]` / `[data-sidebar-right-toggle]` gets `rotate(90deg) scaleX(-1)`. No DOM nodes are replaced, and tooltip/aria/shortcut/click behavior are untouched; if the attributes or structure change the rule simply does not match (fail-open).
- Shell augmentation wraps `terminalController.shells()` on the live service and restores the original method on unload. A future DSH change to that internal contract may require maintenance.
- The `keepMounted` supplement depends on the `sidebarRightTabs` service; when the service is absent or a definition is frozen the plugin fails open to the stock tab lifecycle.

## Known limitations

- Only shells that can run in an embedded PTY; no external terminal windows.
- **WSL distributions**: DSH 0.2.2-rc.1's `terminalController.create` only carries `shellPath` and the Host takes the first path match; distributions sharing one `wsl.exe` cannot be launched separately, so the plugin lists only one WSL entry (see “Shell auto-detection” above).
- Bottom mode yields to DSH's own layout below 768px, in fullscreen and in the drawer sidebar.
- Floating panes may be clipped while the bottom panel is collapsed; expanding it restores them.
- Detection uses the Host process PATH and filesystem visibility; non-standard install locations need an extension in `lib/shells.js`.
- **Terminal first-paint latency is not controlled by this plugin**: source analysis of 0.2.2-rc.1 shows `connected` is set before the first render frame is written to xterm, and the 687KB terminal chunk costs only tens of milliseconds to load/execute; the remaining ~4s is not yet localized (needs instrumentation on the same build — candidates are the ConPTY shell's first prompt, browser first paint, or repeated attach). This plugin does not replace the terminal view, so it cannot fix this without a high compatibility risk. The issue draft, evidence and suggested upstream fixes are in [docs/upstream-terminal-first-paint.md](docs/upstream-terminal-first-paint.md).
- Terminal tabs are kept mounted (`keepMounted`) to avoid the “Connecting…” reattach on tab switches; this only affects switching/re-activating, not the first open. If that conflicts with a future DSH release the plugin fails open to the stock tab lifecycle.
- `shell.bottom` row: DSH 0.2.2's frame has a second grid row that is currently empty. The dock uses `bottom: 0`; if a future plugin occupies that row the bottom panel would overlap it and would need an inset (no impact today).
- First-party DOM/CSS changes after a DSH upgrade can require selector updates; the plugin fails open (stock UI remains usable).

## Development

No build step; `lib/client.js` is a hand-written bundle in DSH's ModuleLoader format.

```powershell
cd D:\dshplugin
node --test test/shells.test.mjs test/client.test.mjs
```

Read-only discovery smoke check (does not launch a shell):

```powershell
node -e "import('./lib/shells.js').then(async m => console.log(await m.detectInstalledShells()))"
```

## License

MIT
