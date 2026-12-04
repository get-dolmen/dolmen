import { Component, inject } from '@angular/core';
import { Ui, type Theme } from '../../core/ui';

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
  `,
  styleUrl: './settings-choices.scss',
})
export class AppearanceSettings {
  public readonly uiState = inject(Ui);
  public readonly themeOptions = THEME_OPTIONS;
}
