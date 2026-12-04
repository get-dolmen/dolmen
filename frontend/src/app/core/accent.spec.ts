import { describe, expect, it } from 'vitest';
import { accentShades, isAccent, textOn, withAlpha } from './accent';

describe('accent', () => {
  it('accepts presets and #rrggbb colours only', () => {
    expect(isAccent('ocean')).toBe(true);
    expect(isAccent('#12abEF')).toBe(true);
    expect(isAccent('#fff')).toBe(false);
    expect(isAccent('neon')).toBe(false);
  });

  it('lightens a custom colour for dark mode', () => {
    expect(accentShades('#000000')).toEqual({ light: '#000000', dark: '#595959' });
  });

  it('falls back to the default accent', () => {
    expect(accentShades('nonsense')).toEqual(accentShades('moss'));
  });

  it('picks a readable text colour', () => {
    expect(textOn('#ffe066')).toBe('#111418');
    expect(textOn('#2f6bb0')).toBe('#ffffff');
  });

  it('adds an alpha channel', () => {
    expect(withAlpha('#467a55', 0.25)).toBe('#467a5540');
  });
});
