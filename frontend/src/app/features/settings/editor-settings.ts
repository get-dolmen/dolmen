import { Component, inject } from '@angular/core';
import { FORMAT_WIDTH, clampFormatWidth } from '../../core/sql-format';
import { Ui } from '../../core/ui';

/** How SQL is written and formatted. */
@Component({
  selector: 'dm-editor-settings',
  template: `
    <h4 class="card-title">Formatting</h4>
    <div class="card">
      <div class="row">
        <span class="row-text">
          <label class="row-label" for="format-width">Line width</label>
          <span class="row-hint"
            >Function arguments and <span class="mono">IN (…)</span> lists longer than this are
            split one item per line ({{ bounds.min }}–{{ bounds.max }}).</span
          >
        </span>
        <input
          id="format-width"
          class="input mono width"
          type="number"
          [min]="bounds.min"
          [max]="bounds.max"
          [value]="uiState.formatWidth()"
          (change)="setFormatWidth($event)"
        />
      </div>
    </div>
  `,
  styles: `
    .width {
      width: 88px;
    }
  `,
})
export class EditorSettings {
  public readonly uiState = inject(Ui);
  public readonly bounds = FORMAT_WIDTH;

  /** Applies the typed width once the field is committed, clamped to the supported range. */
  public setFormatWidth(event: Event) {
    const input = event.target as HTMLInputElement;
    const width = clampFormatWidth(input.value);
    this.uiState.formatWidth.set(width);
    input.value = String(width);
  }
}
