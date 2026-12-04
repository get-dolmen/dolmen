import { Injectable, computed, inject } from '@angular/core';
import { Api, errorText } from './api';
import { ConnectionStore } from './connection.store';
import { AGENT_LABELS, KIND_LABELS, type AgentContext } from './models';
import { SchemaStore } from './schema.store';
import { TabStore } from './tab.store';
import { TerminalStore } from './terminal.store';
import { Toasts } from './toast';
import { Ui } from './ui';

/** Starts coding agents in the terminal island. */
@Injectable({ providedIn: 'root' })
export class AgentStore {
  private api = inject(Api);
  private uiState = inject(Ui);
  private terminalStore = inject(TerminalStore);
  private connectionStore = inject(ConnectionStore);
  private schemaStore = inject(SchemaStore);
  private tabStore = inject(TabStore);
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
}
