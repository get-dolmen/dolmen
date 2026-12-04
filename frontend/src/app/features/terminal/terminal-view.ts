import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { Api } from '../../core/api';
import { TerminalStore, type TerminalTab } from '../../core/terminal.store';
import { Ui } from '../../core/ui';
import { TerminalEvents } from './terminal-events';
import { TerminalSession } from './terminal-session';
import { terminalTheme } from './terminal-theme';

/** Draws one backend terminal with xterm.js. */
@Component({
  selector: 'dm-terminal-view',
  template: '<div class="host" #host></div>',
  host: { '[attr.data-terminal-id]': 'tab().id' },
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
}
