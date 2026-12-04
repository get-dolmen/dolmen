import { Injectable, computed, inject } from '@angular/core';
import { Api, errorText } from './api';
import { ConnectionStore } from './connection.store';
import { EditorBridge } from './editor-bridge';
import { AGENT_LABELS, KIND_LABELS, type AgentContext } from './models';
import { SchemaStore } from './schema.store';
import { TabStore } from './tab.store';
import { TerminalStore } from './terminal.store';
import { Toasts } from './toast';
import { Ui } from './ui';
import { statementAround } from '../features/editor/completion';

/** Starts coding agents in the terminal island and hands them SQL. */
@Injectable({ providedIn: 'root' })
export class AgentStore {
  private api = inject(Api);
  private uiState = inject(Ui);
  private terminalStore = inject(TerminalStore);
  private connectionStore = inject(ConnectionStore);
  private schemaStore = inject(SchemaStore);
  private tabStore = inject(TabStore);
  private editorBridge = inject(EditorBridge);
  private toastService = inject(Toasts);

  public readonly label = computed(() => AGENT_LABELS[this.uiState.agentKind()]);

  /** The connection, database and schema of the active tab. */
  public context(): AgentContext {
    const tab = this.tabStore.active();
    const connection = this.connectionStore.get(tab?.connId);
    if (!connection) {
      return { connection: '', driver: '', database: '', schema: '', readOnly: false };
    }
    const database = tab?.database ?? '';
    return {
      connection: connection.name,
      driver: KIND_LABELS[connection.kind],
      database,
      schema: tab?.schema || this.schemaStore.defaultSchemaFor(connection.id, database) || '',
      readOnly: !!connection.readOnly,
    };
  }

  /** Starts the chosen agent in a new terminal, briefed on the active tab. */
  public async launch() {
    const kind = this.uiState.agentKind();
    if (kind === 'custom' && !this.uiState.agentCommand().trim()) {
      this.toastService.error('Set the command of the custom agent first.');
      this.uiState.openSettings('agent');
      return;
    }
    let serverRunning = false;
    try {
      serverRunning = (await this.api.mcpStatus()).running;
    } catch {
      // Launched anyway: the agent is told the server is off.
    }
    const id = crypto.randomUUID();
    const context = this.context();
    const command = this.uiState.agentCommand();
    this.terminalStore.add({
      id,
      title: context.connection ? `${this.label()} · ${context.connection}` : this.label(),
      agent: true,
      withoutDatabases: !serverRunning,
      start: (columns, rows) =>
        this.api
          .launchAgent({ id, agent: kind, command, columns, rows, context })
          .catch((error) => {
            this.toastService.error(errorText(error));
            throw error;
          }),
    });
  }

  /**
   * Pastes the selection, else the statement under the cursor, into the
   * active agent, starting one when none runs.
   */
  public async sendSql() {
    const target = this.editorBridge.runTarget('cursor');
    const sql = (
      target && target.cursor >= 0 ? statementAround(target.sql, target.cursor).text : target?.sql
    )?.trim();
    if (!sql) {
      this.toastService.error('Nothing to send: the editor is empty.');
      return;
    }
    const text = '```sql\n' + sql + '\n```\n';
    const active = this.terminalStore.active();
    const agent = active?.agent && active.exitCode === undefined ? active : undefined;
    const running =
      agent ?? this.terminalStore.tabs().find((tab) => tab.agent && tab.exitCode === undefined);
    if (running) {
      this.terminalStore.show();
      this.terminalStore.activate(running.id);
      this.terminalStore.pasteInto(running.id, text);
      return;
    }
    await this.launch();
    const launched = this.terminalStore.active();
    if (launched?.agent) this.terminalStore.pasteInto(launched.id, text);
  }
}
