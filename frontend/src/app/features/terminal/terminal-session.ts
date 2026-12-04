import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { WebglAddon } from '@xterm/addon-webgl';
import { Terminal, type ITheme } from '@xterm/xterm';
import { Browser, Clipboard } from '@wailsio/runtime';
import { isMac, isWindows } from '../../core/ui';

const FONT_SIZE = 13;
const SCROLLBACK_LINES = 10_000;
const RESIZE_DEBOUNCE_MILLISECONDS = 50;
/** A program has drawn its prompt once its output paused this long. */
const SETTLED_MILLISECONDS = 600;
/** Pastes wait at most this long for the program to settle. */
const PASTE_WAIT_LIMIT_MILLISECONDS = 10_000;
const PASTE_POLL_MILLISECONDS = 150;

/** What a session needs from the backend. */
export interface TerminalBackend {
  /** Starts the process at the size of the view. */
  start(columns: number, rows: number): Promise<unknown>;
  write(data: string): void;
  resize(columns: number, rows: number): void;
}

/** One xterm.js instance wired to one backend terminal. */
export class TerminalSession {
  private readonly terminal: Terminal;
  private readonly fitAddon = new FitAddon();
  private readonly disposers: (() => void)[] = [];
  private resizeTimer: ReturnType<typeof setTimeout> | undefined;
  private started = false;
  /** Pastes waiting for the program to draw its prompt. */
  private pendingPastes: string[] = [];
  private pasteTimer: ReturnType<typeof setInterval> | undefined;
  private startedAt = 0;
  private lastOutputAt = 0;

  public constructor(
    private readonly backend: TerminalBackend,
    theme: ITheme,
  ) {
    this.terminal = new Terminal({
      allowProposedApi: true,
      cursorBlink: true,
      fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-mono'),
      fontSize: FONT_SIZE,
      lineHeight: 1.15,
      macOptionIsMeta: true,
      scrollback: SCROLLBACK_LINES,
      theme,
      // Links printed as OSC 8 hyperlinks open in the browser, not in the window.
      linkHandler: { activate: (_event, url) => void Browser.OpenURL(url) },
    });
    this.terminal.attachCustomKeyEventHandler((event) => this.handleClipboardKeys(event));
    const input = this.terminal.onData((data) => this.backend.write(data));
    this.disposers.push(() => input.dispose());
  }

  /** Opens the terminal in an element, then starts the process at its size. */
  public async attach(element: HTMLElement) {
    this.terminal.loadAddon(this.fitAddon);
    this.terminal.loadAddon(new WebLinksAddon((_event, url) => void Browser.OpenURL(url)));
    this.terminal.open(element);
    this.loadRenderer();
    const observer = new ResizeObserver(() => this.scheduleFit());
    observer.observe(element);
    this.disposers.push(() => observer.disconnect());

    const dimensions = this.fitAddon.proposeDimensions();
    if (dimensions?.cols && dimensions.rows) this.fitAddon.fit();
    try {
      await this.backend.start(this.terminal.cols, this.terminal.rows);
      this.started = true;
      this.startedAt = Date.now();
    } catch (error) {
      this.terminal.writeln(`\x1b[31m${String(error)}\x1b[0m`);
    }
  }

  public write(data: Uint8Array) {
    this.lastOutputAt = Date.now();
    this.terminal.write(data);
  }

  /** Prints a dimmed line once the process ended. */
  public exited(exitCode: number) {
    this.terminal.write(`\r\n\x1b[2m[Process exited with code ${exitCode}]\x1b[0m\r\n`);
  }

  /** Types text as if it were pasted, so shells and agents take it as one block. */
  public paste(text: string) {
    this.pendingPastes.push(text);
    this.pasteTimer ??= setInterval(() => this.flushPastes(), PASTE_POLL_MILLISECONDS);
    this.flushPastes();
  }

  /**
   * Pastes once the program started and its output paused, so an agent that
   * is still booting does not lose the text.
   */
  private flushPastes() {
    if (!this.started) return;
    const now = Date.now();
    const settled = this.lastOutputAt > 0 && now - this.lastOutputAt >= SETTLED_MILLISECONDS;
    if (!settled && now - this.startedAt < PASTE_WAIT_LIMIT_MILLISECONDS) return;
    clearInterval(this.pasteTimer);
    this.pasteTimer = undefined;
    this.pendingPastes.forEach((text) => this.terminal.paste(text));
    this.pendingPastes = [];
  }

  public hasSelection(): boolean {
    return this.terminal.hasSelection();
  }

  public copySelection() {
    const selection = this.terminal.getSelection();
    if (selection) void Clipboard.SetText(selection);
  }

  public async pasteClipboard() {
    const text = await Clipboard.Text().catch(() => '');
    if (text) this.terminal.paste(text);
  }

  public selectAll() {
    this.terminal.selectAll();
  }

  /** Clears the screen and the scrollback, keeping the prompt line. */
  public clear() {
    this.terminal.clear();
  }

  public focus() {
    this.terminal.focus();
  }

  public setTheme(theme: ITheme) {
    this.terminal.options.theme = theme;
  }

  public dispose() {
    clearTimeout(this.resizeTimer);
    clearInterval(this.pasteTimer);
    this.disposers.forEach((dispose) => dispose());
    this.terminal.dispose();
  }

  /**
   * On Windows and Linux, Ctrl+C copies a selection (and interrupts without
   * one), Ctrl+Shift+C / Ctrl+Shift+V copy and paste, and Ctrl+V lets the web
   * view paste instead of typing ^V. macOS uses Command, which xterm.js
   * leaves to the web view.
   */
  private handleClipboardKeys(event: KeyboardEvent): boolean {
    if (isMac || !event.ctrlKey || event.altKey || event.metaKey) return true;
    const key = event.key.toLowerCase();
    const plain = isWindows && !event.shiftKey;
    if (key === 'c' && (event.shiftKey || (plain && this.terminal.hasSelection()))) {
      if (event.type === 'keydown') {
        event.preventDefault();
        const selection = this.terminal.getSelection();
        if (selection) {
          void Clipboard.SetText(selection);
          this.terminal.clearSelection();
        }
      }
      return false;
    }
    return !(key === 'v' && (event.shiftKey || plain));
  }

  private loadRenderer() {
    try {
      const webgl = new WebglAddon();
      webgl.onContextLoss(() => webgl.dispose());
      this.terminal.loadAddon(webgl);
    } catch {
      // The DOM renderer stays in place when WebGL is unavailable.
    }
  }

  private scheduleFit() {
    clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(() => this.fit(), RESIZE_DEBOUNCE_MILLISECONDS);
  }

  /** Fits the grid to the element; a hidden element (no size) is left alone. */
  private fit() {
    const dimensions = this.fitAddon.proposeDimensions();
    if (!dimensions?.cols || !dimensions.rows) return;
    this.fitAddon.fit();
    if (this.started) this.backend.resize(this.terminal.cols, this.terminal.rows);
  }
}
