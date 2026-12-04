import { Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { Commands } from './core/commands';
import { installContextMenuGuard } from './core/context-menu-guard';
import { ConnectionStore } from './core/connection.store';
import { Hotkeys } from './core/hotkeys';
import { TabStore } from './core/tab.store';
import { TerminalStore } from './core/terminal.store';
import { MOD, Ui } from './core/ui';
import { SchemaDiagram } from './features/diagram/schema-diagram';
import { SqlEditor } from './features/editor/sql-editor';
import { Palette } from './features/palette/palette';
import { ResultsPanelComponent } from './features/results/results-panel';
import { ScratchList } from './features/scratches/scratch-list';
import { SchemaSidebar } from './features/schema/schema-sidebar';
import { Statusbar } from './features/statusbar';
import { TabBar } from './features/tabs/tab-bar';
import { TableData } from './features/table-data/table-data';
import { SettingsPage } from './features/settings/settings-page';
import { TerminalPanel } from './features/terminal/terminal-panel';
import { Topbar } from './features/topbar/topbar';
import { Logo } from './shared/logo';

/** Window edge to the middle of the gap next to a side island: one gap and a half, in pixels. */
const ISLAND_EDGE = 9;

@Component({
  selector: 'app-root',
  imports: [
    Topbar,
    TabBar,
    SqlEditor,
    ResultsPanelComponent,
    SchemaSidebar,
    ScratchList,
    Statusbar,
    Palette,
    TableData,
    SchemaDiagram,
    Logo,
    SettingsPage,
    TerminalPanel,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  public readonly uiState = inject(Ui);
  public readonly tabStore = inject(TabStore);
  public readonly commandService = inject(Commands);
  public readonly terminalStore = inject(TerminalStore);
  public readonly modifierKey = MOD;
  private connectionStore = inject(ConnectionStore);
  private workArea = viewChild.required<ElementRef<HTMLElement>>('work');
  private centerArea = viewChild.required<ElementRef<HTMLElement>>('center');

  public readonly tableTabs = computed(() =>
    this.tabStore.tabs().filter((tab) => tab.kind === 'table'),
  );
  public readonly diagramTabs = computed(() =>
    this.tabStore.tabs().filter((tab) => tab.kind === 'diagram'),
  );
  public readonly readOnly = computed(
    () => !!this.connectionStore.get(this.tabStore.active()?.connId)?.readOnly,
  );

  public constructor() {
    inject(Hotkeys).install();
    installContextMenuGuard();
    void this.initialize();
  }

  private async initialize() {
    await this.connectionStore.refresh();
    // Nothing connects at startup: connections open on first use (explorer, switcher or run).
    // No tab is created either: the app opens empty until the user asks for one.
    await this.tabStore.load();
  }

  public dragRows(event: PointerEvent) {
    const bounds = this.workArea().nativeElement.getBoundingClientRect();
    const top = bounds.top;
    const height = bounds.bottom - top;
    this.drag(event, 'row-resize', (moveEvent) => {
      this.uiState.editorRatio.set(
        Math.min(0.85, Math.max(0.15, (moveEvent.clientY - top) / height)),
      );
    });
  }

  public dragTerminal(event: PointerEvent) {
    const bottom = this.centerArea().nativeElement.getBoundingClientRect().bottom;
    this.drag(event, 'row-resize', (moveEvent) => {
      const height = Math.min(window.innerHeight * 0.75, Math.max(120, bottom - moveEvent.clientY));
      this.uiState.terminalHeight.set(Math.round(height));
    });
  }

  public dragSidebar(event: PointerEvent) {
    this.drag(event, 'col-resize', (moveEvent) => {
      const width = Math.min(
        window.innerWidth * 0.6,
        Math.max(180, window.innerWidth - moveEvent.clientX - ISLAND_EDGE),
      );
      this.uiState.sidebarWidth.set(Math.round(width));
    });
  }

  public dragScratches(event: PointerEvent) {
    this.drag(event, 'col-resize', (moveEvent) => {
      const width = Math.min(
        window.innerWidth * 0.5,
        Math.max(180, moveEvent.clientX - ISLAND_EDGE),
      );
      this.uiState.scratchWidth.set(Math.round(width));
    });
  }

  private drag(event: PointerEvent, cursor: string, onMove: (moveEvent: PointerEvent) => void) {
    event.preventDefault();
    const target = event.target as HTMLElement;
    target.setPointerCapture(event.pointerId);
    document.body.style.cursor = cursor;
    const onPointerUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onPointerUp);
      document.body.style.cursor = '';
    };
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onPointerUp);
  }
}
