import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-email-verification-banner',
  standalone: true,
  templateUrl: './email-verification-banner.component.html',
  styleUrl: './email-verification-banner.component.scss',
})
export class EmailVerificationBannerComponent {
  private readonly authService = inject(AuthService);

  readonly currentUser = this.authService.currentUser;
  dismissed = signal(false);
  sending = signal(false);
  sent = signal(false);

  resend(): void {
    this.sending.set(true);
    this.authService.resendVerification().subscribe({
      next: () => {
        this.sending.set(false);
        this.sent.set(true);
      },
      error: () => {
        this.sending.set(false);
      },
    });
  }

  dismiss(): void {
    this.dismissed.set(true);
  }
}
