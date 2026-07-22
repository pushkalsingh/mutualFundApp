import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './forgot-password.component.html',
  styleUrl: './auth-form.scss',
})
export class ForgotPasswordComponent {
  private readonly authService = inject(AuthService);

  email = '';
  submitting = signal(false);
  submitted = signal(false);

  submit(): void {
    this.submitting.set(true);
    this.authService.forgotPassword(this.email).subscribe({
      // Always shows the same "check your email" message regardless of
      // whether the address has an account — same enumeration-prevention
      // the backend already applies (server/src/services/authService.js).
      next: () => {
        this.submitting.set(false);
        this.submitted.set(true);
      },
      error: () => {
        this.submitting.set(false);
        this.submitted.set(true);
      },
    });
  }
}
