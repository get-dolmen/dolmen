import type { ITheme } from '@xterm/xterm';
import { isDarkTheme } from '../../core/ui';
import { withAlpha } from '../../core/accent';

function cssVariable(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** ANSI colours tuned for each appearance, so prompts and agents stay readable. */
const ANSI_LIGHT = {
  black: '#22262c',
  red: '#b4392f',
  green: '#3f7a4c',
  yellow: '#8f6410',
  blue: '#2f62b8',
  magenta: '#8a4aa8',
  cyan: '#1f7a80',
  white: '#8b919b',
  brightBlack: '#5a616c',
  brightRed: '#c9483d',
  brightGreen: '#467a55',
  brightYellow: '#a8761b',
  brightBlue: '#3d72cc',
  brightMagenta: '#9b5bb8',
  brightCyan: '#2a8b91',
  brightWhite: '#22262c',
};

const ANSI_DARK = {
  black: '#2a2e35',
  red: '#ef7f72',
  green: '#86c096',
  yellow: '#e0ad55',
  blue: '#7aa7f0',
  magenta: '#c79be0',
  cyan: '#6fc3c9',
  white: '#dadde2',
  brightBlack: '#646b76',
  brightRed: '#f59a8f',
  brightGreen: '#a0d0ad',
  brightYellow: '#ecc277',
  brightBlue: '#9abdf5',
  brightMagenta: '#d7b3ea',
  brightCyan: '#8fd5da',
  brightWhite: '#ffffff',
};

/** The xterm.js theme matching the current appearance of the window. */
export function terminalTheme(): ITheme {
  const background = cssVariable('--terminal-bg');
  const accent = cssVariable('--accent');
  return {
    ...(isDarkTheme() ? ANSI_DARK : ANSI_LIGHT),
    background,
    foreground: cssVariable('--text'),
    cursor: accent,
    cursorAccent: background,
    selectionBackground: withAlpha(accent, isDarkTheme() ? 0.31 : 0.22),
  };
}
