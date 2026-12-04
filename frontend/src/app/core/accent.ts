/** An accent colour, with a shade for each appearance. */
export interface AccentPreset {
  id: string;
  label: string;
  light: string;
  dark: string;
}

/** Accents tuned to read on graphite: darker in light mode, lighter in dark mode. */
export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'moss', label: 'Moss', light: '#467a55', dark: '#86c096' },
  { id: 'teal', label: 'Teal', light: '#1f7a76', dark: '#6cc4bd' },
  { id: 'ocean', label: 'Ocean', light: '#2f6bb0', dark: '#7aa9e8' },
  { id: 'indigo', label: 'Indigo', light: '#4f58c2', dark: '#9aa3f0' },
  { id: 'violet', label: 'Violet', light: '#7a4cb0', dark: '#bb96e6' },
  { id: 'rose', label: 'Rose', light: '#b3456a', dark: '#ec8fae' },
  { id: 'ember', label: 'Ember', light: '#b9552b', dark: '#f0936a' },
  { id: 'graphite', label: 'Graphite', light: '#4a515c', dark: '#b4bac4' },
];

export const DEFAULT_ACCENT = 'moss';

/** A preset ID, or a custom colour as #rrggbb. */
export type Accent = string;

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

export function isAccent(value: unknown): value is Accent {
  return (
    typeof value === 'string' &&
    (HEX_COLOUR.test(value) || ACCENT_PRESETS.some((preset) => preset.id === value))
  );
}

/** The light and dark shades of an accent; a custom colour is lightened for dark mode. */
export function accentShades(accent: Accent): { light: string; dark: string } {
  const preset = ACCENT_PRESETS.find((entry) => entry.id === accent);
  if (preset) return { light: preset.light, dark: preset.dark };
  if (!HEX_COLOUR.test(accent)) return accentShades(DEFAULT_ACCENT);
  return { light: accent, dark: mix(accent, '#ffffff', 0.35) };
}

/** Paints the accent: styles.scss derives hover, soft and focus shades from these. */
export function applyAccent(accent: Accent) {
  const { light, dark } = accentShades(accent);
  const style = document.documentElement.style;
  style.setProperty('--accent-light', light);
  style.setProperty('--accent-dark', dark);
  style.setProperty('--accent-text-light', textOn(light));
  style.setProperty('--accent-text-dark', textOn(dark));
}

/** A #rrggbb colour with an alpha channel, for APIs that want plain colours. */
export function withAlpha(colour: string, alpha: number): string {
  const channel = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  return HEX_COLOUR.test(colour) ? colour + channel.toString(16).padStart(2, '0') : colour;
}

/** Near-black on a light accent, white on a dark one. */
export function textOn(colour: string): string {
  return luminance(colour) > 0.45 ? '#111418' : '#ffffff';
}

function channels(colour: string): number[] {
  return [1, 3, 5].map((start) => parseInt(colour.slice(start, start + 2), 16));
}

function luminance(colour: string): number {
  const [red, green, blue] = channels(colour).map((value) => {
    const linear = value / 255;
    return linear <= 0.03928 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function mix(colour: string, other: string, amount: number): string {
  const from = channels(colour);
  const to = channels(other);
  return (
    '#' +
    from
      .map((value, index) => Math.round(value + (to[index] - value) * amount))
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('')
  );
}
