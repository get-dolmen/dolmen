# Dolmen

A desktop SQL client for **PostgreSQL, MySQL, Oracle and SQLite**, built with Go ([Wails v3](https://v3.wails.io)) and Angular.

- **Scratch files:** SQL files linked to a connection (and database), autosaved, kept when their tab closes. The _Scratches_ section of the explorer files them in connection → database → table folders (drag a scratch onto a folder to move it; _Select top 100_, _Show DDL_ and _New scratch for this table_ file theirs under the table): open, rename (F2), duplicate, save as a `.sql` file, delete; or open a `.sql` file from disk as a scratch. ⌘S saves immediately.
- **Explorer on the right:** connections (grouped in nested folders) → schemas → tables/views → columns, lazy-loaded, with a filter. The context menu has _Select top 100_, _Show DDL_, _Drop table/view_, _Insert name_ and _Copy name_.
- **Search palette (⌘P / Ctrl+P):** fuzzy search across tables of every open connection, tabs, connections and commands (`>` prefix = commands only).
- **Read-only connections:** enforced twice, by the database session (Postgres `default_transaction_read_only`, MySQL `transaction_read_only`, SQLite `mode=ro` + `query_only`, Oracle `SET TRANSACTION READ ONLY`) and by a statement guard that only lets queries through.
- **SSH tunnels:** reach a server through a jump host, authenticating with a password, a private key (with optional passphrase) or ssh-agent. Host keys are checked against `~/.ssh/known_hosts` when that file exists; a per-connection switch skips the check. Oracle connections also choose a service name or SID, and log in as SYSDBA or SYSOPER.
- **Execution:** run the statement at the cursor (⌘↵), the selection, or the whole script (⌘⇧↵). Cancel with Esc. Each tab has its own DB session, so `SET`, temp tables and transactions persist between runs.
- **Transactions:** per tab, _Tx: Auto_ (each statement commits) or _Tx: Manual_: a transaction stays open across runs until **Commit** / **Rollback** (typed `COMMIT` / `ROLLBACK` work too). Data tabs submit into that transaction (with a savepoint per batch) and show its uncommitted rows. Closing or switching a tab with an open transaction asks first.
- **Table data editor:** double-click a table to browse and edit it: server-side WHERE / ORDER BY and paging, add / delete rows, SET NULL, drag to select a block of cells (⌘C copies it), a SQL preview of pending changes, and Submit (⌘S). Click the row range to count the whole table, turn on auto refresh (5 s to a minute), and right-click a cell to copy it, filter on its value, set it to NULL, revert it or delete its row.
- **Results:** virtualised grid (AG Grid), 1,000-row pages with _Fetch more_, NULLs shown distinctly, copy as TSV, CSV, JSON or Markdown (⌘C), and export to CSV/JSON. Exports stream every remaining row.
- **Schema-aware autocomplete** in Monaco: tables, schemas and columns, resolving aliases (`o.` → columns of `orders o`).
- **Query history** per connection, searchable.
- **Appearance:** an island layout in graphite, light, dark or following the system, with an accent colour of your choice; the scratch files sit under the explorer (bottom right) or in their own island on the left. Both choices live in _Settings_ (⌘,) and are remembered per machine.
- **Terminal:** an island under the editor (``Ctrl+` ``) runs your login shell, one tab per terminal; terminals keep running while it is hidden.
- **Coding agents:** the sparkle button starts Claude Code, Codex or any command in the terminal, wired to Dolmen's MCP server when it is on and briefed on the active tab's connection, database and schema. _Send to the Agent_ (editor context menu) pastes the selection or the statement under the cursor into it. See [Agents](#agents).
- **Git sync (optional):** keep saved connections, their folders and every scratch file in a small git repository and exchange it with a remote. Each sync merges both sides by item (newest edit wins), propagates deletions, and pushes after pulling when the remote moved. Turning on the master password encrypts the bundle with AES-256-GCM (key derived with PBKDF2); without it, the repository holds connection passwords in plain text.
- **MCP server (optional):** expose saved connections to Model Context Protocol clients over a local HTTP endpoint. Read and write access are separate, database and schema allow-lists narrow what clients can touch, and every request needs a generated bearer token. Tools cover connection/schema metadata, table descriptions and DDL, read-only SQL and (when allowed) writes.
- **Updates in place:** the version button in the status bar checks GitHub for a newer release and installs it without leaving the app: the build for the platform is downloaded, checked against the release's `SHA256SUMS.txt`, and swapped in over the running app, which then restarts itself. On Windows the downloaded NSIS installer finishes the upgrade, since replacing a per-machine install needs its elevation.

## Install

**macOS and Linux**, from the latest release:

```sh
curl -fsSL https://raw.githubusercontent.com/get-dolmen/dolmen/main/install.sh | sh
```

The script downloads the release for the current platform, verifies its SHA-256 checksum, installs `dolmen.app` in `/Applications` (or `~/Applications` when `/Applications` is not writable) on macOS, and the `dolmen` binary in `~/.local/bin` on Linux. Use `--version v0.1.0` for a specific release, `--dir` to change the destination, or `--help` for all options.

**Windows**: download `dolmen-<version>-windows-amd64-setup.exe` from the [latest release](https://github.com/get-dolmen/dolmen/releases/latest) and run it. The NSIS installer adds Start Menu and desktop shortcuts, offers to launch Dolmen, and registers an uninstaller in _Apps & features_. A portable `.zip` is also available.

The macOS build is not signed or notarized. The install script clears the quarantine flag; when installing manually, right-click the app and choose _Open_ (or run `xattr -dr com.apple.quarantine /Applications/dolmen.app`).

## Shortcuts

| Action                    | macOS               | Windows / Linux  |
| ------------------------- | ------------------- | ---------------- |
| Search palette            | ⌘P                  | Ctrl+P           |
| Command palette           | ⌘⇧P                 | Ctrl+Shift+P     |
| Run statement / selection | ⌘↵                  | Ctrl+Enter       |
| Run whole script          | ⌘⇧↵                 | Ctrl+Shift+Enter |
| Cancel query              | Esc                 | Esc              |
| New / close tab           | ⌘T / ⌘W             | Ctrl+T / Ctrl+W  |
| Format SQL                | ⌘⇧F                 | Ctrl+Shift+F     |
| Next / previous tab       | Ctrl+Tab, ⌘⇧] / ⌘⇧[ | Ctrl+Tab         |
| Toggle explorer           | ⌘B                  | Ctrl+B           |
| Toggle terminal           | ``Ctrl+` ``         | ``Ctrl+` ``      |
| Settings                  | ⌘,                  | Ctrl+,           |

## Agents

The sparkle button (top bar or terminal) starts a coding agent in a new terminal tab. Pick it in _Settings › Agent_: **Claude Code**, **Codex**, or a **custom command** (run through your login shell).

Agents start in Dolmen's own workspace (the `agent` folder of Dolmen's settings directory), whose `AGENTS.md` (imported by `CLAUDE.md`) describes Dolmen's MCP tools, asks for care with writes, and names the connection, database and schema of the active tab. When the [MCP server](#mcp-server) is listening, each agent is wired to it:

- **Claude Code** gets `--mcp-config` pointing to an owner-only file in that workspace, so the token stays off the command line, and the read-only tools are pre-approved; `write_query` still asks.
- **Codex** gets the server URL through `-c mcp_servers.dolmen.url=…` and reads its token from `DOLMEN_MCP_TOKEN`.
- **Every agent**, custom ones included, receives `DOLMEN_MCP_URL`, `DOLMEN_MCP_TOKEN` and `DOLMEN_MCP_CONFIG` (a ready `mcpServers` file).

With the server off, the agent still starts, is told it cannot reach the databases, and the terminal offers to turn the server on.

## MCP server

Dolmen can expose its saved connections to [Model Context Protocol](https://modelcontextprotocol.io) clients. Turn it on in _Settings_ (⌘,): Dolmen listens on `http://127.0.0.1:8770/mcp` (the port is configurable) and every request must carry the generated bearer token. _Copy_ in the client configuration box gives a ready-to-paste entry:

```json
{
  "mcpServers": {
    "dolmen": {
      "type": "http",
      "url": "http://127.0.0.1:8770/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

The tools are `list_connections`, `list_databases`, `list_schemas`, `list_tables`, `describe_table`, `get_table_ddl`, `read_query` and `write_query`. Connections are opened on demand, and statements run by clients appear in the connection's query history.

Permissions are enforced by the app, not merely advertised:

- **Read** allows the metadata tools and `read_query`. Read statements go through the same guard as read-only connections, and run on a connection with the engine's read-only protection on.
- **Write** allows `write_query`, which runs all its statements in one transaction (or refuses the call when one fails); typed transaction control is refused. Write implies Read.
- **Allowed databases** and **allowed schemas** are allow-lists: an empty list allows everything. Metadata is filtered, SQL that names a hidden schema explicitly is refused, and on Postgres the session's `search_path` is pinned to the allowed schemas. On engines whose default schema cannot be swapped (Oracle, SQLite), SQL is refused when the connection's default schema is outside the list.
- The access token can be regenerated from the dialog; old tokens stop working on the next request.

For SQLite, the database name used by the allow-list is the file's base name.

The endpoint binds to `127.0.0.1` only. Settings and the token live in `mcp.json` (mode 0600) in the app data directory.

## Development

Requirements: Go 1.26+, Node 22+, the Wails v3 CLI (`go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0`). On Linux, also `libgtk-4-dev` and `libwebkitgtk-6.0-dev`.

```sh
wails3 dev                          # app window on the Angular dev server, rebuilt on Go changes
wails3 build                        # bin/dolmen
wails3 package                      # macOS: bin/dolmen.app; Windows: bin/dolmen-amd64-installer.exe (NSIS)
wails3 task darwin:package:universal  # macOS universal .app, as released
wails3 task common:generate:bindings  # refresh frontend/bindings after changing a bound Go method
```

The tasks live in `Taskfile.yml` and `build/*/Taskfile.yml`; project metadata is in `build/config.yml`.

All database drivers are pure Go (pgx, go-sql-driver/mysql, go-ora, modernc.org/sqlite): no Oracle Instant Client and no CGO for the drivers.

### Tests

```sh
go test ./internal/...                     # splitter, read-only guard, executor (SQLite)
cd frontend && npx ng test --watch=false   # completion parsing, palette ranking

docker compose up -d                       # Postgres, MySQL, Oracle Free
go test -tags integration ./internal/query/
```

## Releases

`.github/workflows/build.yml` runs the tests and builds macOS (universal), Linux (amd64) and Windows (amd64) on every push and pull request; the builds are downloadable from the run's _Artifacts_. Pushing a tag publishes a GitHub release with all three builds, the Windows NSIS installer and a `SHA256SUMS.txt`:

```sh
git tag v0.1.0 && git push origin v0.1.0
```

The version, repository and commit are stamped into the binary (`-ldflags -X main.version=… -X main.repo=…`). The version button in the status bar shows them and, when clicked, asks GitHub for the latest release. A newer release offers _Download & install_: Dolmen downloads the asset for the platform, checks its SHA-256 against the release's `SHA256SUMS.txt` (both come from the same release, so this catches a corrupted download, not a compromised release), and swaps it in over the running app — the `.app` bundle on macOS, the binary on Linux — then restarts itself. On Windows it downloads and opens the NSIS installer instead, because a per-machine install needs its elevation; the update completes after Dolmen closes. _Release page_ stays one click away, and is the only option for platforms without a published build. Tags with a suffix (`v1.2.0-rc.1`) are published as pre-releases and are not offered as updates. Local builds report `dev build` and cannot update themselves.

## Layout

```
install.sh               macOS / Linux installer (downloads the latest release)
app.go, main.go          Wails bindings (thin) and window setup
internal/driver          per-engine DSN, read-only session, metadata queries
internal/sqlsplit        dialect-aware statement splitter + read-only guard
internal/query           per-tab sessions, execution, cancel, paging, value normalisation
internal/conn            saved connections (JSON) and open pools
internal/sshtunnel       jump-host tunnels (password, key or ssh-agent) for connections
internal/history         query history (SQLite)
internal/scratch         tab files + manifest
internal/gitsync         git bundle, merge, tombstone and master-password encryption
internal/mcp             local MCP server: permissions, tools and JSON-RPC transport
internal/selfupdate      release download, checksum check and in-place install
internal/export          CSV / JSON writers
frontend/src/app/core    stores (signals), API wrapper, commands, hotkeys
frontend/src/app/features  topbar, tabs, editor (Monaco), results (AG Grid), schema sidebar, palette, dialogs
```

App data lives in the OS config directory (`~/Library/Application Support/dolmen` on macOS). Connection passwords are currently stored in `connections.json` (mode 0600); OS keychain support is planned. Git sync keeps its repository in `sync/` and its settings in `sync.json` (the master password is never stored). The repository tracks one bundle, `dolmen.json` or `dolmen.enc.json`; use a private remote when the bundle is not encrypted. Turning the master password on only encrypts new commits: earlier commits may still hold plain text, so start from a fresh remote (or rewrite its history) when that matters.
