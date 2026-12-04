import { Injectable, effect, signal } from '@angular/core';
import { readJson, writeJson } from './storage';
import { clampFormatWidth } from './sql-format';
import type { AgentKind } from './models';
import { DEFAULT_ACCENT, applyAccent, isAccent, type Accent } from './accent';

const STORAGE_KEY = 'dolmen.ui';

export type Theme = 'system' | 'light' | 'dark';
/** The sections of the settings page. */
export type SettingsSection = 'appearance' | 'layout' | 'editor' | 'agent' | 'sync' | 'mcp';

/** Where the scratch files live: under the explorer (bottom right) or in their own left panel. */
export type ScratchPosition = 'explorer' | 'left';

interface Persisted {
  sidebarOpen: boolean;
  sidebarWidth: number;
  editorRatio: number;
  theme: Theme;
  scratchPosition: ScratchPosition;
  scratchWidth: number;
  /** Whether the scratch panel is expanded when docked on the left. */
  scratchOpen: boolean;
  /** Query results shown in the editor under each statement instead of the bottom panel. */
  inlineResults: boolean;
  /** Line width the SQL formatter fits parenthesised lists into. */
  formatWidth: number;
  /** Height of the terminal island under the editor, in pixels. */
  terminalHeight: number;
  /** Accent colour: a preset ID or #rrggbb. */
  accent: Accent;
  /** The coding agent the agent button starts. */
  agentKind: AgentKind;
  /** Command line of the custom agent. */
  agentCommand: string;
}

function loadPersisted(): Partial<Persisted> {
  return readJson<Partial<Persisted>>(STORAGE_KEY, {});
}

function isTheme(value: unknown): value is Theme {
  return value === 'system' || value === 'light' || value === 'dark';
}

function isAgentKind(value: unknown): value is AgentKind {
  return value === 'claude' || value === 'codex' || value === 'custom';
}

function isScratchPosition(value: unknown): value is ScratchPosition {
  return value === 'explorer' || value === 'left';
}

/** Sets the colour scheme on the document; "system" leaves the OS media query in charge. */
export function applyThemeAttribute(theme: Theme) {
  if (theme === 'system') delete document.documentElement.dataset['theme'];
  else document.documentElement.dataset['theme'] = theme;
}

/** Applies the saved theme before Angular bootstraps, so the window never flashes the wrong colours. */
export function applyStoredTheme() {
  const { theme, accent } = loadPersisted();
  applyThemeAttribute(isTheme(theme) ? theme : 'system');
  applyAccent(isAccent(accent) ? accent : DEFAULT_ACCENT);
}

/** True when the app currently renders dark colours (explicit setting or OS preference). */
export function isDarkTheme(): boolean {
  const theme = document.documentElement.dataset['theme'];
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return matchMedia('(prefers-color-scheme: dark)').matches;
}

export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
// Platform-specific tokens (the macOS top bar is taller) hang off the root element.
document.documentElement.classList.toggle('mac', isMac);
/** On Windows the window is frameless and the top bar carries the caption buttons. */
export const isWindows = /Win/.test(navigator.platform || navigator.userAgent);
/** Label for the platform's primary modifier. */
export const MOD = isMac ? '⌘' : 'Ctrl+';

/** Layout state, remembered per machine. */
@Injectable({ providedIn: 'root' })
export class Ui {
  private readonly saved = loadPersisted();
  public readonly sidebarOpen = signal(this.saved.sidebarOpen ?? true);
  public readonly sidebarWidth = signal(this.saved.sidebarWidth ?? 280);
  /** Editor share of the vertical space, 0..1. */
  public readonly editorRatio = signal(this.saved.editorRatio ?? 0.55);
  /** Light / dark appearance; "system" follows the OS. */
  public readonly theme = signal<Theme>(isTheme(this.saved.theme) ? this.saved.theme : 'system');
  /** Scratches sit under the explorer by default, or in a dedicated left panel. */
  public readonly scratchPosition = signal<ScratchPosition>(
    isScratchPosition(this.saved.scratchPosition) ? this.saved.scratchPosition : 'explorer',
  );
  public readonly scratchWidth = signal(this.saved.scratchWidth ?? 260);
  /** Collapses the dedicated scratch panel without moving it back under the explorer. */
  public readonly scratchOpen = signal(this.saved.scratchOpen ?? true);
  /** Results under each statement in the editor (DataGrip style) instead of the bottom panel. */
  public readonly inlineResults = signal(this.saved.inlineResults ?? false);
  /** How long a parenthesised list may get before the formatter splits it. */
  public readonly formatWidth = signal(clampFormatWidth(this.saved.formatWidth));
  /** The terminal island under the editor; its terminals live on while it is hidden. */
  public readonly terminalOpen = signal(false);
  public readonly terminalHeight = signal(this.saved.terminalHeight ?? 280);
  /** Accent colour of focus and primary actions. */
  public readonly accent = signal<Accent>(
    isAccent(this.saved.accent) ? this.saved.accent : DEFAULT_ACCENT,
  );
  public readonly agentKind = signal<AgentKind>(
    isAgentKind(this.saved.agentKind) ? this.saved.agentKind : 'claude',
  );
  public readonly agentCommand = signal(this.saved.agentCommand ?? '');
  public readonly paletteOpen = signal(false);
  /** The settings page covers the workspace while open. */
  public readonly settingsOpen = signal(false);
  /** The section the settings page shows; kept between openings. */
  public readonly settingsSection = signal<SettingsSection>('appearance');
  public readonly paletteQuery = signal('');
  /** Bumped to ask the sidebar to reveal a table. */
  public readonly reveal = signal<{
    connId: string;
    database: string;
    schema: string;
    table: string;
  } | null>(null);

  public constructor() {
    // Paint the remembered theme as soon as the store exists, then on every change.
    effect(() => applyThemeAttribute(this.theme()));
    effect(() => applyAccent(this.accent()));

    effect(() => {
      const persisted: Persisted = {
        sidebarOpen: this.sidebarOpen(),
        sidebarWidth: this.sidebarWidth(),
        editorRatio: this.editorRatio(),
        theme: this.theme(),
        scratchPosition: this.scratchPosition(),
        scratchWidth: this.scratchWidth(),
        scratchOpen: this.scratchOpen(),
        inlineResults: this.inlineResults(),
        formatWidth: this.formatWidth(),
        terminalHeight: this.terminalHeight(),
        accent: this.accent(),
        agentKind: this.agentKind(),
        agentCommand: this.agentCommand(),
      };
      writeJson(STORAGE_KEY, persisted);
    });
  }

  /** Opens the settings page, on a given section or the one shown last. */
  public openSettings(section?: SettingsSection) {
    if (section) this.settingsSection.set(section);
    this.paletteOpen.set(false);
    this.settingsOpen.set(true);
  }

  public openPalette(query = '') {
    this.paletteQuery.set(query);
    this.paletteOpen.set(true);
  }

  /** Moves the scratch files between the explorer and a dedicated left panel. */
  public toggleScratchPosition() {
    this.scratchPosition.update((position) => (position === 'left' ? 'explorer' : 'left'));
    // Docking on the left always shows the panel; it can then be collapsed on its own.
    if (this.scratchPosition() === 'left') this.scratchOpen.set(true);
  }
}
