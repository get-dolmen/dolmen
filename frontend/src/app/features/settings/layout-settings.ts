import { Component, inject } from '@angular/core';
import { Ui } from '../../core/ui';

/** Where the explorer, the scratch files and query results appear. */
@Component({
  selector: 'dm-layout-settings',
  template: `
    <section>
      <h4 class="card-title">Scratch files</h4>
      <div class="choices two" role="radiogroup" aria-label="Scratch panel position">
        <button
          type="button"
          class="choice"
          role="radio"
          [class.on]="uiState.scratchPosition() === 'explorer'"
          [attr.aria-checked]="uiState.scratchPosition() === 'explorer'"
          (click)="uiState.scratchPosition.set('explorer')"
        >
          <span class="preview dock" aria-hidden="true">
            <span class="work"
              ><span class="block fill"></span
              ><span class="block side"><span class="hot"></span></span
            ></span>
          </span>
          <span class="name">In the explorer</span>
          <span class="hint">At the bottom of the right island</span>
        </button>
        <button
          type="button"
          class="choice"
          role="radio"
          [class.on]="uiState.scratchPosition() === 'left'"
          [attr.aria-checked]="uiState.scratchPosition() === 'left'"
          (click)="uiState.scratchPosition.set('left')"
        >
          <span class="preview dock" aria-hidden="true">
            <span class="work"
              ><span class="block side hot"></span><span class="block fill"></span
              ><span class="block side"></span
            ></span>
          </span>
          <span class="name">Own island</span>
          <span class="hint">A full-height island on the left</span>
        </button>
      </div>
    </section>

    <section>
      <h4 class="card-title">Query results</h4>
      <div class="choices two" role="radiogroup" aria-label="Where query results are shown">
        <button
          type="button"
          class="choice"
          role="radio"
          [class.on]="!uiState.inlineResults()"
          [attr.aria-checked]="!uiState.inlineResults()"
          (click)="uiState.inlineResults.set(false)"
        >
          <span class="preview dock" aria-hidden="true">
            <span class="work col"
              ><span class="code"></span><span class="code"></span><span class="spacer"></span
              ><span class="results hot"></span
            ></span>
          </span>
          <span class="name">Bottom panel</span>
          <span class="hint">Results, messages and history under the editor</span>
        </button>
        <button
          type="button"
          class="choice"
          role="radio"
          [class.on]="uiState.inlineResults()"
          [attr.aria-checked]="uiState.inlineResults()"
          (click)="uiState.inlineResults.set(true)"
        >
          <span class="preview dock" aria-hidden="true">
            <span class="work col"
              ><span class="code"></span><span class="inline hot"></span><span class="code"></span
            ></span>
          </span>
          <span class="name">Inline</span>
          <span class="hint">Under each statement, in the editor</span>
        </button>
      </div>
    </section>

    <section>
      <h4 class="card-title">Panels</h4>
      <div class="card">
        <label class="row">
          <span class="row-text">
            <span class="row-label">Show the explorer</span>
            <span class="row-hint">Connections, schemas and tables, on the right.</span>
          </span>
          <input
            type="checkbox"
            class="switch"
            [checked]="uiState.sidebarOpen()"
            (change)="uiState.sidebarOpen.set($any($event.target).checked)"
          />
        </label>
      </div>
    </section>
  `,
  styleUrl: './settings-choices.scss',
})
export class LayoutSettings {
  public readonly uiState = inject(Ui);
}
