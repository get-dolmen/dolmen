import { Injectable, computed, inject, signal } from '@angular/core';
import { Api } from './api';
import { Ui } from './ui';

/** One terminal of the terminal island. */
export interface TerminalTab {
  id: string;
  title: string;
  /** Set once the process ended, with its exit code. */
  exitCode?: number;
  /** Starts the process at the size of the view; a login shell when unset. */
  start?: (columns: number, rows: number) => Promise<unknown>;
  /** Set for a coding agent. */
  agent?: boolean;
  /** An agent started while the MCP server was off cannot see the databases. */
  withoutDatabases?: boolean;
}

/** The terminals of the session: which exist, which one shows. */
@Injectable({ providedIn: 'root' })
export class TerminalStore {
  private api = inject(Api);
  private uiState = inject(Ui);
  private shellCount = 0;
  private readonly pasters = new Map<string, (text: string) => void>();
  /** Text for a terminal whose view is not drawn yet. */
  private readonly pendingPastes = new Map<string, string>();

  public readonly tabs = signal<TerminalTab[]>([]);
  public readonly activeId = signal('');
  public readonly active = computed(() => this.tabs().find((tab) => tab.id === this.activeId()));
  /** Bumped to move the keyboard focus into the active terminal. */
  public readonly focusRequest = signal(0);

  /** Shows the terminal island, opening a first shell when there is none. */
  public show() {
    this.uiState.terminalOpen.set(true);
    if (this.tabs().length === 0) this.newShell();
    else this.focusRequest.update((count) => count + 1);
  }

  public toggle() {
    if (this.uiState.terminalOpen()) this.uiState.terminalOpen.set(false);
    else this.show();
  }

  /** Adds a shell; its view starts the process once it knows its size. */
  public newShell() {
    this.shellCount += 1;
    this.add({ id: crypto.randomUUID(), title: `Shell ${this.shellCount}` });
  }

  public activate(id: string) {
    this.activeId.set(id);
    this.focusRequest.update((count) => count + 1);
  }

  /** Views register how to paste into their terminal. */
  public registerPaste(id: string, paste: ((text: string) => void) | undefined) {
    if (!paste) {
      this.pasters.delete(id);
      return;
    }
    this.pasters.set(id, paste);
    const pending = this.pendingPastes.get(id);
    if (pending !== undefined) {
      this.pendingPastes.delete(id);
      paste(pending);
    }
  }

  /** Pastes text into the active terminal, opening a shell when there is none. */
  public pasteIntoActive(text: string) {
    this.show();
    this.pasteInto(this.activeId(), text);
  }

  /** Pastes text into a terminal, once its view is drawn. */
  public pasteInto(id: string, text: string) {
    const paste = this.pasters.get(id);
    if (paste) paste(text);
    else this.pendingPastes.set(id, (this.pendingPastes.get(id) ?? '') + text);
    this.focusRequest.update((count) => count + 1);
  }

  public markExited(id: string, exitCode: number) {
    this.tabs.update((tabs) => tabs.map((tab) => (tab.id === id ? { ...tab, exitCode } : tab)));
  }

  /** Stops a terminal and removes its tab; the island hides with the last one. */
  public close(id: string) {
    void this.api.closeTerminal(id);
    const tabs = this.tabs();
    const index = tabs.findIndex((tab) => tab.id === id);
    const remaining = tabs.filter((tab) => tab.id !== id);
    this.tabs.set(remaining);
    if (this.activeId() === id) {
      this.activeId.set(remaining[Math.min(index, remaining.length - 1)]?.id ?? '');
    }
    if (remaining.length === 0) this.uiState.terminalOpen.set(false);
    else this.focusRequest.update((count) => count + 1);
  }

  public add(tab: TerminalTab) {
    this.tabs.update((tabs) => [...tabs, tab]);
    this.uiState.terminalOpen.set(true);
    this.activate(tab.id);
  }
}
