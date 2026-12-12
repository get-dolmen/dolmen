# Changelog

Notable changes to Dolmen. Versions follow [semantic versioning](https://semver.org); each
release is published on the [GitHub releases page](https://github.com/get-dolmen/dolmen/releases).

## [0.7.1] - 2026-12-12

### Fixed

- **Settings › MCP server** applies each change at once, like the other settings pages: turning
  the server on no longer needed a Save button at the bottom of the page, and leaving without it
  silently undid the change.

## [0.7.0] - 2026-12-04

### Added

- **Terminal**: an island under the editor runs your login shell, with a tab per terminal. Toggle
  it with ``Ctrl+` `` (or the top bar button); its terminals keep running while it is hidden.
- **Coding agents in the terminal**: the sparkle button starts Claude Code, Codex or a command of
  your choice, wired to Dolmen's MCP server when it listens (Claude Code may read without asking;
  writes always ask) and briefed on the connection, database and schema of the active tab.
  _Send to the Agent_, in the editor's context menu, pastes the selection or the statement under
  the cursor into it.
- **Accent colour** (Settings › Appearance): eight presets or any colour of your own.
- **Context menus** on query result cells (copy value, column name, row, selected rows) and in the
  terminal (copy, paste, select all, clear, close).
- **Settings › Agent** picks the agent, shows which ones are installed and whether agents can
  reach your databases.
- **Windows title bar**: the window is frameless and the top bar is its title bar, with minimise,
  maximise and close buttons in the Windows 11 style that Windows treats as its own (Snap Layouts
  on maximise). Double-click the top bar to maximise.

### Fixed

- **Windows updates** install in place and silently, into the folder Dolmen runs from, instead of
  opening the setup wizard reset to Program Files; Dolmen restarts afterwards, not elevated.
- Right-clicking where Dolmen has no menu of its own no longer shows the webview's menu (Reload,
  Inspect Element); it stays only in text fields and on selected text.

### Changed

- **Refreshed interface**: a graphite and moss palette, and an island layout where the explorer,
  the editor, the scratches and the terminal float as rounded cards on the window. Tabs are pills
  underlined with their connection's colour.
- **New logo**, and a welcome screen when no tab is open.
- **Settings** open as a page over the workspace, with iconned sections, cards of switches and
  picture choices. Esc or ⌘, closes them.

## [0.6.0] - 2026-11-23

### Added

- **Schema per scratch**: a picker next to the database picker chooses the schema a scratch runs
  in (`search_path` on Postgres, `USE` on MySQL, `CURRENT_SCHEMA` on Oracle). The choice is saved
  with the tab and used by completion for unqualified names; a scratch created for a table starts
  in that table's schema. Not offered on SQLite.
- **Create schemas** from the explorer: on a Postgres database, and on MySQL and Oracle
  connections. Oracle schemas are created as schema-only users (`CREATE USER … NO
  AUTHENTICATION`, 18c+).
- **Create databases** from a Postgres connection's menu, or open the `CREATE DATABASE` as a script.
- **New table** from a schema's context menu.
- **Format SQL** from the editor's context menu (also ⌘⇧F / Ctrl+Shift+F).
- **Formatter line width** setting (Settings › Editor): how long function arguments and `IN (…)`
  lists may get before they are split one item per line. Defaults to 80, up from a fixed 50.
- **Pinned tabs** stay at the front of the tab bar.

### Changed

- **Built on Wails v3** instead of v2. On Linux, Dolmen now needs GTK 4 and WebKitGTK 6.0
  (`libgtk-4-1`, `libwebkitgtk-6.0-4`) instead of GTK 3 and WebKitGTK 4.1. The webview storage
  moved, so appearance and layout preferences (theme, panel sizes, result placement) may return
  to their defaults on first launch; connections, scratches and history are not affected.
- **Settings** are split into sections listed on the left: Appearance, Layout and Editor, then
  Git sync and MCP server.
- A database's context menu creates schemas only; databases are created from the connection's
  menu.
- Notifications no longer have a coloured left border.

### Fixed

- The Copy and Export menus of inline results are no longer clipped by the result, and closing
  them no longer blanks the whole window.
- Inline results are removed together with the statement they belong to.
- The editor's context menu no longer shows a focus outline above and below it.
- Restarting the MCP server on the same port (for example after saving its settings) could fail
  with "address already in use".

[0.7.1]: https://github.com/get-dolmen/dolmen/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/get-dolmen/dolmen/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/get-dolmen/dolmen/compare/v0.5.0...v0.6.0
