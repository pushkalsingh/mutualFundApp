import { Component, ElementRef, EventEmitter, OnInit, Output, ViewChild, inject, signal } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

let gsiScriptPromise: Promise<void> | null = null;

function loadGsiScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiScriptPromise) {
    gsiScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
      document.head.appendChild(script);
    });
  }
  return gsiScriptPromise;
}

// Renders nothing until the server confirms GOOGLE_CLIENT_ID is actually
// configured (server/src/services/authService.js) — same "hidden unless
// configured" pattern as the affiliate CTA, so the app never ships a
// broken Google button by default. Uses Google Identity Services' ID-token
// flow (no server-side OAuth redirect, no client secret needed) — the
// token is verified server-side before any session is created.
@Component({
  selector: 'app-google-sign-in-button',
  standalone: true,
  template: `
    @if (configured()) {
      <div class="google-sign-in-divider"><span>or</span></div>
      <div #btnContainer class="google-sign-in-button"></div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .google-sign-in-button {
        display: flex;
        justify-content: center;
      }
      .google-sign-in-divider {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin: 1.25rem 0;
        color: var(--color-text-muted);
        font-size: 0.78rem;
      }
      .google-sign-in-divider::before,
      .google-sign-in-divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--color-border);
      }
    `,
  ],
})
export class GoogleSignInButtonComponent implements OnInit {
  private readonly authService = inject(AuthService);

  @ViewChild('btnContainer') private btnContainer?: ElementRef<HTMLDivElement>;
  @Output() readonly success = new EventEmitter<void>();
  @Output() readonly failure = new EventEmitter<string>();

  configured = signal(false);

  ngOnInit(): void {
    this.authService.getGoogleClientId().subscribe({
      next: ({ clientId }) => {
        if (!clientId) return;
        this.configured.set(true);
        // Wait a tick for the *ngIf-rendered container to exist in the DOM.
        setTimeout(() => {
          loadGsiScript()
            .then(() => this.renderButton(clientId))
            .catch(() => {});
        });
      },
      error: () => {},
    });
  }

  private renderButton(clientId: string): void {
    if (!window.google || !this.btnContainer) return;
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (response) => this.handleCredential(response.credential),
    });
    window.google.accounts.id.renderButton(this.btnContainer.nativeElement, {
      theme: 'outline',
      size: 'large',
      width: 280,
      text: 'continue_with',
    });
  }

  private handleCredential(idToken: string): void {
    this.authService.loginWithGoogle(idToken).subscribe({
      next: () => this.success.emit(),
      error: (err) => this.failure.emit(err?.error?.error?.message ?? 'Google Sign-In failed.'),
    });
  }
}
