# Workbench Plus (dsh-workbench-plus)

**English** · [简体中文](README.zh.md)

A DSH plugin that supplements four existing surfaces without adding a new sidebar:

1. **Shell auto-detection** — adds installed shells that DSH does not list by default (PowerShell 7, Git Bash, WSL, Nushell) to the existing **New terminal** shell menu.
2. **Bottom docking for the right sidebar** — the same right sidebar can dock at the bottom instead of the right edge. Its height is draggable and persists across reloads.
3. **Local link opening** — a `file:///…` link in a transcript opens on **left click**: formats the sidebar can render (markdown, text, code, images, pdf) open in the **sidebar preview**, everything else goes to the system default application. **Right click** shows **DSH's own file menu**.
4. **Session status bar** — a footer summary of sessions that are **waiting on you**, **unread**, or **running**, with a fixed semantic colour for each chip, expandable to a cross-workspace list. Its switches live in **Settings → Workbench Plus**.

The settings page lives in **Settings → Workbench Plus** and has three tabs: **Status bar**, **Local file links**, and **Right sidebar**. The Right sidebar tab contains two switches: **Docking** and **Terminal**.

Two switches span both the page and the Host: **Enable terminal auto-detection** and **Take over local file links**. On click they first show “Saving to host…”, and the switch only flips after the Host accepts the write. A failed write leaves the previous value in place and shows the reason plus **Retry** below it. Opening the settings page or receiving a Host snapshot recalibrates the switch from the Host's actual state instead of treating a stale local value as success.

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
- Switch: **Settings → Workbench Plus → Right sidebar → Terminal → Enable terminal auto-detection** (on by default). Off stops this plugin from adding shells to **New terminal**; it only affects entries this plugin adds, and applies the next time the menu is opened — no restart.

> GUI terminal applications (Windows Terminal, Tabby, Cmder, …) are intentionally not supported: they cannot run as an embedded PTY tab.

### Bottom docking

- In the expanded right sidebar, use the two-state **Right / Bottom** icons immediately left of **Split** in the top-right corner.
- The dock occupies only the **conversation column** (the left sidebar keeps its full height); it does not span the whole page.
- Drag the panel's top edge to resize; double-click to reset. The composer moves above the dock and is never covered.
- In bottom mode the guide becomes a top-aligned, wrapping list that scrolls vertically, with every card in a row sharing the row's height, so all cards stay reachable in a short dock (right mode keeps DSH's original layout).
- Also in bottom mode, the sidebar's **expand and collapse** button glyphs are rotated 90° clockwise (DSH's own icon reused: the right-edge divider becomes a bottom line), so the style is identical by construction; docking back to the right, or a narrow window, keeps the stock orientation. Only the graphic is transformed — tooltip, shortcut and click behavior stay untouched.
- **Dock side control in the right-sidebar top strip**: an expanded right sidebar gets a two-state **Right / Bottom** icon pair immediately left of **Split**. The current choice uses the theme's business accent; clicking the other switches in place, and hover/focus shows “Dock to the right / Dock to the bottom”. It uses the existing `position`, no longer depends on whether another plugin takes over the start page, and hides with **Enable bottom docking** when that master switch is off. DSH exposes no public strip slot, so the control is pinned beside `[data-dockkit-strip-chrome]` / `[data-dockkit-split-control]`; if those markers are missing the control simply does not appear (no error; docking and the stock UI still work). It is the only position switch: the old **More tools** dock/reset rows have been removed.
- Position and height live in `localStorage` under `dsh.workbench-plus.v1`.
- **Keyboard**: the resize handle is focusable — Up/Down arrows resize (hold Shift for larger steps) and **Enter** resets to the default height, the same as double-clicking; a screen reader gets the current height and its allowed range.
- Switch: **Settings → Workbench Plus → Right sidebar → Docking → Enable bottom docking** (on by default). Off immediately restores DSH's original right-sidebar layout; the saved position and height are kept and come back when re-enabled. While off the top-strip Dock side control hides. No restart.
- Drag cost: dock variables live on the **frame element** (not `:root`, so a drag frame restyles less of the document); pointer moves only record a coordinate, coalesce in rAF, skip unchanged values and no longer force a layout read on every raw pointer event; the 1s heartbeat and width tracking pause during a drag, and panel/conversation hover hit-testing is suspended. In right mode the plugin no longer publishes a width variable, removing its per-frame contribution to DSH's own width drag (the remaining width cost is first-party conversation/terminal reflow, which this plugin does not replace).
- Bottom mode is active only at viewport widths ≥ 768px; narrow windows, the drawer sidebar and fullscreen keep DSH's original layout.
- Collapse/expand, session switches and page reloads keep working.

> By design this plugin does **not** rewrite DSH's built-in “right sidebar” copy; it contributes its own Dock side control with neutral wording.

### Local link opening

**Problem**: DSH's Markdown renderer only binds click handlers and context-menu triggers to http(s) links. A `file:///…` destination becomes a plain `<a>` that looks like a link but neither clicks nor right-clicks: the left click is stopped by the Electron main process's `will-navigate` allowlist (no action, no message), and the right click yields only the browser's own menu.

**Now**:

- **Left click** — the path goes to the Host, which opens it with the system default application (Windows runs `explorer.exe "<file-uri>"`, the same as a double-click, so `.html` lands in the default browser).
- **Right click** — DSH's **own file menu** opens, the same one a file-tree row or a file mention shows. Its rows come from DSH's `open-in-app` and `file-actions` plugins; this plugin reimplements none of them:

| Right-click row | Provider | What it does |
|---|---|---|
| Open in sidebar | DSH `open-in-app` | Preview in the right sidebar (frameset pages may render blank) |
| Open in floating pane | DSH `open-in-app` | Preview in a floating pane |
| Reveal in file manager | DSH `open-in-app` | Select the file in Explorer |
| Open with *&lt;app&gt;* | DSH `open-in-app` | **Live Host association lookup** — real default app name and icon |
| Copy file path | DSH `open-in-app` | Absolute path to the clipboard |
| Save as… | DSH `file-actions` | Save a copy elsewhere |

Reusing the shipped menu means future DSH additions, wording changes, icon changes and association-lookup fixes arrive automatically, with no code change here.

| Gesture | Result |
|---|---|
| Left click `file:///D:/…/report.html` | Opens with the system default application (the browser for `.html`); `<frameset>` reports render fully |
| Right click `file:///D:/…/report.html` | DSH's native file menu (the six rows above) |
| `file://server/share/…` | Handled as a UNC path |
| `file:///D:/a.md#L42` | Menu previews land on line 42 |
| `http` / `https` / `mailto` / `tel` | Untouched — DSH's own behavior |
| `Ctrl`/`Cmd`/`Shift`/`Alt` + left click | Not claimed; the browser keeps its own semantics (new tab, etc.) |
| A link outside a conversation | Not claimed; the right click stays the browser's menu |
| Pure Web deployment (no Host desktop) | Not claimed; DSH's stock behavior |

**A refused open says why**: the notice is chosen from the Host's own error code and carries the
refused path:

| Situation | Notice | Does anything else open? |
|---|---|---|
| Missing file or directory | **File not found** `D:\nope\x.txt` | **No** (see below) |
| Path outside the workspace | Path is outside the workspace | It is attempted |
| Host has no access (share without credentials, …) | The host has no access to this path | It is attempted |
| Any other Host failure | The host could not open this path | It is attempted |
| You cancelled it yourself | Nothing at all | — |

The notice travels through DSH's own menu service (`contextMenus.notify`), so it stays visible with
the menu closed; when that service is unavailable the plugin falls back to the browser console rather
than swallowing the gesture.

**Why a missing file needs its own pre-check**: the Host judges `explorer.exe` by exit code alone, and
that process **opens the Documents folder instead of failing** when the path is gone. So a click
stats the target first through `workspaceFiles`; a definite miss reports and **never calls the
opener**, which is what keeps a broken link from opening an unrelated window. The pre-check runs only
when the link can be tied to a Session; otherwise the opener's own verdict stands.

> **Telling "the plugin is broken" from "the path is unreadable"**: greyed path rows in the
> right-click menu, or that notice on a left click, both mean the Host's verification failed.
> Check whether the path opens in the current login session first — network shares usually need
> `net use` or one Explorer visit with remembered credentials — instead of suspecting the plugin.

**The switch covers two halves.** *Settings → Workbench Plus → Local file links* turns the takeover off and on. Off restores stock DSH behaviour — a `file:///` click does nothing and right-click shows no file menu — and stops listing the `local-file-links` skill that teaches the model to write such links, so it stops producing them. The change lands on the next turn; **no restart**. Bare paths are untouched: DSH renders them as inline code and previews them itself, with no path on the DOM for this plugin to read.

**Limits**:

- Custom schemes other than `file:` and bare Windows paths (`vscode:`, `obsidian:`, …) are **unsupported** — they need the Electron main process allowlist changed, which is modifying DSH itself.
- The right-click takeover depends on DSH's `contextMenus` service and the conversation's `[data-conversation-session]` attribute. When either is missing the plugin does **not** claim the gesture and the browser's own menu stays (fail-open).
- **Bare UNC (`\\server\share\...`) does not go through this plugin**: DSH renders it as a file/directory button, whose left click is the sidebar preview and whose right click already carries the native menu. To open a share directly in Explorer, use the `file://server/share/...` form.

### Session status bar

**The problem**: DSH draws one status dot per session row, but only **inside the row**. Once you have a dozen workspaces and the folders are folded, finding out who is waiting for you means opening them one by one.

**What this adds**: a summary at the sidebar foot (above the settings button). It is not a new list — it reads three first-party snapshots and nothing else.

| Where | What you see |
|---|---|
| Sidebar foot | `Waiting N` / `Failed N` / `Unread N` / `Running N` / `Today N`; only non-zero chips render |
| Each chip's colour | Its own fixed semantic tone: under the default `native` palette waiting is amber, failed red, unread green and running grey (matching DSH's StateDot); failed always uses the first-party error colour and does not change with palette presets; switching another chip off never changes it |
| Click any chip | A workspace-grouped list opens above; clicking a row opens that session |
| Collapsed rail | One icon plus the combined count |
| All counters zero | **Nothing renders**; the foot stays exactly as stock |

The bar and popover also support keyboards and screen readers: opening the popover focuses its first session row (or the dialog itself for an empty filter), changing the filter follows focus into the new list, and **Escape** closes it and returns focus to the chip or rail button that opened it. Count changes are announced through a polite live region, and the collapsed rail button's accessible name includes the current counts.

**How the five states are decided** (identical to the stock row dots):

- **Waiting** — approvals, plan reviews, questions: a session has stopped for you
- **Failed** — a run failed and is still unseen (`completionFailed`): the popover row shows a red error dot and the session counts under Failed instead of Unread; it has its own switch in Settings
- **Running** — executing now, subagents included
- **Unread** — finished successfully while you were away (`completionUnread`, failed sessions excluded). It follows DSH Host read state, so marking a session read from the stock context menu clears it from the bar immediately
- **Today** — updated since local midnight (a bulk count, off by default)

Switches live in **Settings → Workbench Plus**: the five dimensions, a master switch, the pulse animation, and the **appearance**:

- **Style**: outlined / solid lead / minimal dots / gradient glow / icon + number (the stock dot and spinner with a count, no chip)
- **Colours**: DSH native (default) / classic / cool / muted / high contrast / custom. Custom lets you set Waiting / Unread / Running / Today separately: Today is colour-pickable only in custom mode, while the presets keep it neutral. Failed always uses the first-party error colour and is not a palette key. It starts from the classic three plus neutral grey and can be reset.
- **Corners**: pill / soft / square
- **Solid emphasis**: applies to the solid lead and gradient styles

Appearance changes apply immediately and every animation respects `prefers-reduced-motion`. The defaults are Waiting, Failed, Unread and Running on, “Today” off, and a gentle pulse while something waits (disabled automatically under `prefers-reduced-motion`).

**It hides when there is nothing to show — how do I check it works?** That is deliberate: with every counter at zero the whole bar stays out of the way. The cost is that a fresh install looks identical to a broken one, so Settings offers **“Preview with sample data”**: flipping it on swaps in five sample sessions (2 waiting, 2 unread, 1 running, across two workspaces) and leaves the popover fully clickable so the grouping and relative times can be judged. **The moment a real session is waiting, failed, unread or running, the preview turns itself off**, so it can never hide real work. The preview is session-only — a reload restores real data, and sample rows are never handed to DSH to open.

**Limits**: the bar only reads status — it never rewrites DSH's read markers. Unread follows the first-party Host `completionUnread` flag exactly and the plugin keeps no local “last seen” timestamps, so marking a session read from the stock menu or clearing browser storage cannot drift the counts. Failed completions are counted under Failed rather than Unread. Archived sessions, blank drafts, and subagent sessions are excluded, matching what the list would actually open. If any of the three snapshot hooks is missing the whole bar disappears (fail-open) rather than leaving an empty shell.

## Install

The plugin is a standard DSH bundle package (it declares `dsh.bundle.patch` and `dsh.client`).
After installing it appears on the **Plugins** page, where the switch enables and disables it.

### Option 1 — install from npm (easiest)

The plugin is published on npm: <https://www.npmjs.com/package/dsh-workbench-plus>

In DSH, open **Plugins → Add plugin** and enter the package name:

```
dsh-workbench-plus
```

Or from a terminal:

```powershell
dsh plugin --profile desktop add dsh-workbench-plus
```

This route needs **no git** on the machine and does not touch GitHub.

### Option 2 — install a local tarball from the DSH UI

1. Download `dsh-workbench-plus-0.9.32.tgz` from [Releases](https://github.com/Administrator-Y/dsh-workbench-plus/releases) to anywhere stable on the machine.
2. Open DSH → **Plugins** in the left sidebar → **Add plugin**.
3. Paste the **absolute path** of the tarball, or the absolute path of the unpacked directory, then click **Install**.
4. Under **Installed**, make sure the **Workbench Plus** switch is **on**.
5. Reload the page (`Ctrl+R`). If nothing changes, **quit DSH completely and reopen it**.

A `link:` install (pointing at an unpacked directory) has one extra benefit: later source edits only
need a page reload instead of a repack.

### Option 3 — install from GitHub

```powershell
dsh plugin --profile desktop add github:Administrator-Y/dsh-workbench-plus
```

This route requires git installed and on PATH, since DSH resolves the repository with
`git ls-remote`, and it installs a snapshot of the repository. When git is a problem, use Option 1.

### Option 4 — edit the profile by hand (only if the options above fail)

Edit `%USERPROFILE%\.dsh\profiles\<profile>\package.json`:

```json
{
  "dependencies": {
    "dsh-workbench-plus": "link:C:\\where-you-unpacked\\dsh-workbench-plus"
  },
  "dsh": {
    "profile": {
      "bundles": ["...", "dsh-workbench-plus"]
    }
  }
}
```

Run `pnpm install` once in the profile directory, then restart DSH.

> Do **not** also add a `workbench-plus` insert row to the profile's `cordis.patch.yml`. The bundle
> already inserts that loader row; a duplicate makes the Plugins page toggle ineffective (turning the
> switch off would leave the features running).

### Migrating from dsh-sidebar-plus

This plugin is a renamed `dsh-sidebar-plus` 0.1.0, and **the two must not be enabled at the same
time** — both add terminal-menu entries and sidebar behavior, so features would appear twice. Disable
or uninstall the old one first. The sidebar preference key changed from `dsh.sidebar-plus.v1` to
`dsh.workbench-plus.v1`, so the dock position and height need to be set once more.

## Disable / uninstall

- **Disable**: turn off **Workbench Plus** on the **Plugins** page (equivalent to removing the bundle from `dsh.profile.bundles`).
- **Uninstall**: remove it on the Plugins page, or delete `dsh-workbench-plus` from both `dependencies`
  and `dsh.profile.bundles`, then run `pnpm install` once and restart DSH.
- After disabling or uninstalling:
  - `terminalController.shells` is restored and the shell menu returns to DSH's stock contents;
  - the dock `data-*` attributes, injected stylesheet, drag handle and CSS variables are removed and
    the right sidebar returns to its original layout;
  - the local-link capture listener is removed, so `file://` links go back to DSH's native (inert) behavior;
  - the localStorage preference key may be kept or deleted by hand.

## Compatibility

- Target DSH: `>=0.2.1-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (`engines.dsh`). Every branch starts at an explicit prerelease; without that, semver excludes `0.3.0-rc.1` / `0.4.0-rc.1` and refuses the whole package as `incompatible-version`.
- Compatibility record: the 8-item source audit for 0.2.2 (including the 0.2.2-rc.3 / rc.5 re-checks) stays in [docs/compat-dsh-0.2.2-rc.1.md](docs/compat-dsh-0.2.2-rc.1.md); 0.3.x support has shipped, 0.9.26 was functionally verified on **DSH 0.3.0-rc.3** with every marketplace screenshot retaken there, and 0.9.28 was installed and verified on **DSH 0.4.0-rc.1**. When moving to a newer DSH release, re-check the DOM / service dependencies listed below item by item.
- Local-link Host opener: DSH 0.4 uses `remote.desktopFiles.open({ path })` (omitting `action` means the system default application), bound through the new colon-associated key `remote:desktopFiles` with the old `remote.desktopFiles` key registered as the 0.2.x / 0.3.x compatibility branch; 0.2.x still uses the legacy `session.openWorkspacePath`. The two host faces are mutually exclusive and whichever exists is bound; when both are missing (for example a pure Web `/` deployment or a Host without desktop-opening capability) the plugin **does not claim the click** and links keep DSH's stock behavior.
- The pre-check uses `remote.workspaceFiles.stat`: DSH 0.4 takes `(sessionId, { path, hostId? }, signal)`, while 0.2.x / 0.3.x took `(sessionId, path, signal)`. The plugin asks in the new shape first and falls back to the string path only when that shape is rejected as malformed.
- Primarily validated on Windows. macOS/Linux get Nushell detection; other shells stay with DSH's stock discovery.
- Bottom docking relies on first-party data attributes: `[data-rightbar-col]`, `[data-sidebar-right-panel]` (`push`/`fullscreen`), `[data-sidebar-right-open]`, `[data-rightbar-collapsed]`, `[data-rightbar-fullscreen]`, `[data-side="rightbar"]` (used only to hide DSH's own rightbar resize handle).
- The top-strip Dock side control has no public first-party slot. It uses `[data-dockkit-strip-chrome]` (the host's top-right strip chrome) and `[data-dockkit-split-control]` (the split control) as anchors, with its own `[data-wbp-dock-side]` root containing two `role="radio"` buttons (`data-wbp-dock-side-pos` = `right` / `bottom`). The plugin observes only the child list of the `[data-rightbar-col]` subtree; content changes elsewhere in the sidebar do not schedule it. If the top-strip structure changes the control is not shown; docking and the other features keep working (fail-open).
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
cd <插件目录>
npm ci              # installs only the local test stub for @deepseek-ai/schemastery
npm test            # 281 Node unit tests (fake DOM, no browser)
npm run test:ui     # 150 real-browser layout / palette checks (headless Chrome/Chromium/Edge)
npm run verify:pack # market screenshot assets + tarball contents + clean-install verification (does not publish)
npm run verify      # syntax check + all of the above
```

Read-only discovery smoke check (does not launch a shell):

```powershell
node -e "import('./lib/shells.js').then(async m => console.log(await m.detectInstalledShells()))"
```

## License

MIT
