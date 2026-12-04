import { Component, computed, inject } from '@angular/core';
import { ACCENT_PRESETS, accentShades } from '../../core/accent';
import { Ui, isDarkTheme, type Theme } from '../../core/ui';

const THEME_OPTIONS: { value: Theme; label: string; hint: string }[] = [
  { value: 'system', label: 'System', hint: 'Follows the operating system' },
  { value: 'light', label: 'Light', hint: 'Graphite on white' },
  { value: 'dark', label: 'Dark', hint: 'For low light' },
];

/** Colours of the window and the editor. */
@Component({
  selector: 'dm-appearance-settings',
  template: `
    <section>
      <h4 class="card-title">Theme</h4>
      <div class="choices" role="radiogroup" aria-label="Theme">
        @for (option of themeOptions; track option.value) {
          <button
            type="button"
            class="choice"
            role="radio"
            [class.on]="uiState.theme() === option.value"
            [attr.aria-checked]="uiState.theme() === option.value"
            (click)="uiState.theme.set(option.value)"
          >
            @if (option.value === 'system') {
              <!-- Half light, half dark: a dark preview clipped over a light one. -->
              <span class="stack" aria-hidden="true">
                <span class="preview" data-preview="light">
                  <span class="island side"></span><span class="island main"></span>
                </span>
                <span class="preview half" data-preview="dark">
                  <span class="island side"></span><span class="island main"></span>
                </span>
              </span>
            } @else {
              <span class="preview" [attr.data-preview]="option.value" aria-hidden="true">
                <span class="island side"></span><span class="island main"></span>
              </span>
            }
            <span class="name">{{ option.label }}</span>
            <span class="hint">{{ option.hint }}</span>
          </button>
        }
      </div>
    </section>

    <section>
      <h4 class="card-title">Accent colour</h4>
      <div class="card">
        <div class="row">
          <span class="row-text">
            <span class="row-label">{{ accentLabel() }}</span>
            <span class="row-hint">Focus, selection and primary buttons.</span>
          </span>
          <div class="swatches" role="radiogroup" aria-label="Accent colour">
            @for (preset of presets; track preset.id) {
              <button
                type="button"
                class="swatch"
                role="radio"
                [style.--swatch]="dark() ? preset.dark : preset.light"
                [attr.aria-checked]="uiState.accent() === preset.id"
                [attr.aria-label]="preset.label"
                [title]="preset.label"
                (click)="uiState.accent.set(preset.id)"
              ></button>
            }
            <label
              class="swatch custom"
              [attr.aria-checked]="isCustom()"
              title="Custom colour"
              [style.--swatch]="isCustom() ? uiState.accent() : null"
            >
              <input
                type="color"
                aria-label="Custom accent colour"
                [value]="customValue()"
                (input)="uiState.accent.set($any($event.target).value)"
              />
            </label>
          </div>
        </div>
      </div>
    </section>
  `,
  styleUrl: './settings-choices.scss',
})
export class AppearanceSettings {
  public readonly uiState = inject(Ui);
  public readonly themeOptions = THEME_OPTIONS;
  public readonly presets = ACCENT_PRESETS;
  public readonly isCustom = computed(() => this.uiState.accent().startsWith('#'));
  public readonly accentLabel = computed(() =>
    this.isCustom()
      ? 'Custom'
      : (ACCENT_PRESETS.find((preset) => preset.id === this.uiState.accent())?.label ?? ''),
  );
  /** The colour input starts from the current accent. */
  public readonly customValue = computed(() => accentShades(this.uiState.accent()).light);
  /** Swatches show the shade the current appearance uses. */
  public readonly dark = computed(() => {
    this.uiState.theme();
    return isDarkTheme();
  });
}
