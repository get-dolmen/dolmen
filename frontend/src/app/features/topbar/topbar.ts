import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Commands } from '../../core/commands';
import { ConnectionStore } from '../../core/connection.store';
import { TxStore } from '../../core/tx.store';
import { TabStore } from '../../core/tab.store';
import { AgentStore } from '../../core/agent.store';
import { TerminalStore } from '../../core/terminal.store';
import { Ui, MOD, isMac, isWindows } from '../../core/ui';
import { Toasts } from '../../core/toast';
import { ClickOutside, toggleMenuAt, type MenuPos } from '../../shared/click-outside';
import { Icon } from '../../shared/icon';
import { KIND_LABELS, type ConnectionView } from '../../core/models';
import { Window as WailsWindow } from '@wailsio/runtime';

/** Room kept for the connection menu when it is placed under its button. */
const MENU_WIDTH = 260;
const MENU_HEIGHT = 320;

@Component({
  selector: 'dm-topbar',
  imports: [ClickOutside, Icon],
  host: {
    '[class.mac]': 'isMacPlatform',
    '[class.win]': 'isWindowsPlatform',
    '(dblclick)': 'onDoubleClick($event)',
  },
  templateUrl: './topbar.html',
  styleUrl: './topbar.scss',
})
export class Topbar {
  public readonly uiState = inject(Ui);
  public readonly terminalStore = inject(TerminalStore);
  public readonly agentStore = inject(AgentStore);
  public readonly commandService = inject(Commands);
  public readonly connectionStore = inject(ConnectionStore);
  private tabStore = inject(TabStore);
  public readonly transactionStore = inject(TxStore);
  private toastService = inject(Toasts);
  public readonly modifierKey = MOD;
  public readonly isMacPlatform = isMac;
  public readonly isWindowsPlatform = isWindows;
  /** Windows: shows the restore glyph instead of maximise. */
  public readonly maximised = signal(false);

  public readonly connection = computed(() =>
    this.connectionStore.get(this.tabStore.active()?.connId),
  );
  public readonly database = computed(() => this.tabStore.active()?.database ?? '');
  public readonly locked = computed(() => !!this.tabStore.active()?.locked);
  public readonly menu = signal<MenuPos | null>(null);
  public readonly menuOpen = computed(() => this.menu() !== null);

  public constructor() {
    if (!isWindows) return;
    const syncMaximised = () =>
      void WailsWindow.IsMaximised()
        .then((maximised) => this.maximised.set(maximised))
        .catch(() => {});
    syncMaximised();
    window.addEventListener('resize', syncMaximised);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', syncMaximised));
  }

  /**
   * A title-bar double-click zooms (macOS) or maximises (Windows) the window;
   * the top bar drags the window itself, so this is done here.
   */
  public onDoubleClick(event: MouseEvent) {
    if (!isMac && !isWindows) return;
    const target = event.target as HTMLElement;
    if (target.closest('.nodrag, button, input, textarea, select, a')) return;
    void WailsWindow.ToggleMaximise();
  }

  // Windows caption buttons. Their areas are also declared as native caption
  // buttons (see topbar.scss), so Windows shows its hover states and Snap
  // Layouts; the click itself still reaches these handlers.
  public minimise() {
    void WailsWindow.Minimise();
  }
  public toggleMaximise() {
    void WailsWindow.ToggleMaximise();
  }
  public closeWindow() {
    void WailsWindow.Close();
  }

  public kindLabel(connection: ConnectionView) {
    return KIND_LABELS[connection.kind];
  }

  public toggleMenu(event: MouseEvent) {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.menu.set(toggleMenuAt(this.menu(), bounds, MENU_WIDTH, MENU_HEIGHT));
  }

  public async choose(connection: ConnectionView) {
    this.menu.set(null);
    const tab = this.tabStore.active();
    if (tab?.locked) {
      this.toastService.error(`${tab.name} is locked to its folder. Unlock it first.`);
      return;
    }
    if (tab && tab.connId !== connection.id && !(await this.transactionStore.confirmLeave(tab.id)))
      return;
    if (tab) this.tabStore.setConnection(tab.id, connection.id);
    void this.connectionStore.ensureConnected(connection.id);
  }
}
