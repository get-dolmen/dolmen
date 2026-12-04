import { Component, inject } from '@angular/core';
import { AgentStore } from '../../core/agent.store';
import { TerminalStore } from '../../core/terminal.store';
import { MOD, Ui } from '../../core/ui';
import { Icon } from '../../shared/icon';
import { TerminalView } from './terminal-view';

/** The terminal island: a tab per terminal, and the active one drawn below. */
@Component({
  selector: 'dm-terminal-panel',
  imports: [Icon, TerminalView],
  templateUrl: './terminal-panel.html',
  styleUrl: './terminal-panel.scss',
})
export class TerminalPanel {
  public readonly store = inject(TerminalStore);
  public readonly uiState = inject(Ui);
  public readonly agentStore = inject(AgentStore);
  public readonly modifierKey = MOD;
}
