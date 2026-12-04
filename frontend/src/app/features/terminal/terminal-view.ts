import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Api } from '../../core/api';
import { TerminalStore, type TerminalTab } from '../../core/terminal.store';
import { Ui, isMac } from '../../core/ui';
import { ClickOutside, clampMenu } from '../../shared/click-outside';
import { TerminalEvents } from './terminal-events';
import { TerminalSession } from './terminal-session';
import { terminalTheme } from './terminal-theme';

/** Draws one backend terminal with xterm.js. */
@Component({
  selector: 'dm-terminal-view',
  imports: [ClickOutside],
  template: `
    <div class="host" #host></div>
    @if (menu(); as position) {
      <div
        class="menu"
        role="menu"
        [style.left.px]="position.x"
        [style.top.px]="position.y"
        (dmClickOutside)="menu.set(null)"
      >
        <button
          class="menu-item"
          role="menuitem"
          [disabled]="!position.selection"
          (click)="act('copy')"
        >
          Copy<span class="hint">{{ copyHint }}</span>
        </button>
        <button class="menu-item" role="menuitem" (click)="act('paste')">
          Paste<span class="hint">{{ pasteHint }}</span>
        </button>
        <button class="menu-item" role="menuitem" (click)="act('selectAll')">Select all</button>
        <div class="menu-sep"></div>
        <button class="menu-item" role="menuitem" (click)="act('clear')">Clear</button>
        <button class="menu-item danger" role="menuitem" (click)="act('close')">
          Close terminal
        </button>
      </div>
    }
  `,
  host: {
    '[attr.data-terminal-id]': 'tab().id',
    '(contextmenu)': 'openMenu($event)',
  },
  styles: `
    :host {
      position: relative;
      display: block;
      min-height: 0;
      background: var(--terminal-bg);
      direction: ltr;
    }
    .host {
      position: absolute;
      inset: 6px 4px 4px 10px;
    }
  `,
})
export class TerminalView {
  public readonly tab = input.required<TerminalTab>();
  public readonly active = input(false);

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly api = inject(Api);
  private readonly store = inject(TerminalStore);
  private readonly uiState = inject(Ui);
  private readonly destroyRef = inject(DestroyRef);
  private session: TerminalSession | undefined;
  public readonly menu = signal<{ x: number; y: number; selection: boolean } | null>(null);
  public readonly copyHint = isMac ? '⌘C' : 'Ctrl+Shift+C';
  public readonly pasteHint = isMac ? '⌘V' : 'Ctrl+Shift+V';

  public constructor() {
    const events = inject(TerminalEvents);
    afterNextRender(() => {
      const id = this.tab().id;
      const start = this.tab().start;
      this.session = new TerminalSession(
        {
          start: (columns, rows) =>
            start ? start(columns, rows) : this.api.openTerminal(id, columns, rows),
          write: (data) => void this.api.writeTerminal(id, data).catch(() => undefined),
          resize: (columns, rows) => void this.api.resizeTerminal(id, columns, rows),
        },
        terminalTheme(),
      );
      const unregister = events.register(id, {
        output: (data) => this.session?.write(data),
        exited: (exitCode) => {
          this.session?.exited(exitCode);
          this.store.markExited(id, exitCode);
        },
      });
      this.destroyRef.onDestroy(unregister);
      void this.session.attach(this.host().nativeElement).then(() => {
        if (this.active()) this.session?.focus();
      });
      this.store.registerPaste(id, (text) => this.session?.paste(text));
    });

    // Follow the appearance: an explicit theme, or the OS one under "system".
    effect(() => {
      this.uiState.theme();
      this.uiState.accent();
      queueMicrotask(() => this.session?.setTheme(terminalTheme()));
    });
    const media = matchMedia('(prefers-color-scheme: dark)');
    const onSchemeChange = () => this.session?.setTheme(terminalTheme());
    media.addEventListener('change', onSchemeChange);

    effect(() => {
      this.store.focusRequest();
      if (this.active()) queueMicrotask(() => this.session?.focus());
    });

    this.destroyRef.onDestroy(() => {
      media.removeEventListener('change', onSchemeChange);
      this.store.registerPaste(this.tab().id, undefined);
      this.session?.dispose();
    });
  }

  public openMenu(event: MouseEvent) {
    event.preventDefault();
    this.menu.set({
      ...clampMenu(event.clientX, event.clientY, 200, 180),
      selection: !!this.session?.hasSelection(),
    });
  }

  public act(action: 'copy' | 'paste' | 'selectAll' | 'clear' | 'close') {
    this.menu.set(null);
    const session = this.session;
    if (action === 'close') {
      this.store.close(this.tab().id);
      return;
    }
    if (action === 'copy') session?.copySelection();
    else if (action === 'paste') void session?.pasteClipboard();
    else if (action === 'selectAll') session?.selectAll();
    else session?.clear();
    session?.focus();
  }
}
