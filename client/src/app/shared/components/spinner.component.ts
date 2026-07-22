import { Component, Input } from '@angular/core';

// Replaces plain "Loading..." text across the app with a small animated
// indicator — purely cosmetic (no behavior change), but a plain-text
// loading state is one of the more common "feels unfinished" tells in an
// otherwise polished UI.
@Component({
  selector: 'app-spinner',
  standalone: true,
  template: `
    <div class="app-spinner">
      <span class="app-spinner__ring"></span>
      @if (label) {
        <span class="app-spinner__label">{{ label }}</span>
      }
    </div>
  `,
  styleUrl: './spinner.component.scss',
})
export class SpinnerComponent {
  @Input() label = 'Loading...';
}
