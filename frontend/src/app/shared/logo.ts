import { Component, input } from '@angular/core';

/** The Dolmen mark: a capstone resting on two uprights, in the accent colour. */
@Component({
  selector: 'dm-logo',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="8" y="14.5" width="4.6" height="11" rx="1.2" fill="currentColor" opacity=".72" />
      <rect x="19.4" y="14.5" width="4.6" height="11" rx="1.2" fill="currentColor" opacity=".72" />
      <rect
        x="5"
        y="8.6"
        width="22"
        height="4.8"
        rx="1.6"
        fill="currentColor"
        transform="rotate(-4 16 11)"
      />
      <rect x="6" y="27" width="20" height="1.2" rx=".6" fill="currentColor" opacity=".4" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      color: var(--accent);
    }
  `,
})
export class Logo {
  public readonly size = input(16);
}
