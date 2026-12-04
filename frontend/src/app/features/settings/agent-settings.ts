import { Component, inject, signal } from '@angular/core';
import { Api } from '../../core/api';
import { AGENT_LABELS, type AgentKind, type McpStatus } from '../../core/models';
import { Ui } from '../../core/ui';

const AGENT_OPTIONS: { value: AgentKind; hint: string }[] = [
  { value: 'claude', hint: 'Anthropic’s coding agent' },
  { value: 'codex', hint: 'OpenAI’s coding agent' },
  { value: 'custom', hint: 'Any command line' },
];

/** Which coding agent the terminal starts, and how it reaches the databases. */
@Component({
  selector: 'dm-agent-settings',
  templateUrl: './agent-settings.html',
  styleUrls: ['./settings-choices.scss', './settings-form.scss'],
})
export class AgentSettings {
  public readonly uiState = inject(Ui);
  private api = inject(Api);

  public readonly options = AGENT_OPTIONS;
  public readonly labels = AGENT_LABELS;
  /** Agents the login shell can run; null while looking. */
  public readonly installed = signal<AgentKind[] | null>(null);
  public readonly mcp = signal<McpStatus | null>(null);

  public constructor() {
    void this.api
      .detectAgents()
      .then((found) => this.installed.set(found ?? []))
      .catch(() => this.installed.set([]));
    void this.api
      .mcpStatus()
      .then((status) => this.mcp.set(status))
      .catch(() => undefined);
  }

  public availability(kind: AgentKind): string {
    if (kind === 'custom') return '';
    const installed = this.installed();
    if (!installed) return 'Looking…';
    return installed.includes(kind) ? 'Installed' : 'Not found';
  }
}
