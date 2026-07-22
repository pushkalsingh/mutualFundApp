import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { GoogleSignInButtonComponent } from '../../shared/components/google-sign-in-button.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, GoogleSignInButtonComponent],
  templateUrl: './login.component.html',
  styleUrl: './auth-form.scss',
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  submitting = signal(false);
  errorMessage = signal<string | null>(null);

  submit(): void {
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.authService.login(this.email, this.password).subscribe({
      next: () => {
        this.submitting.set(false);
        this.router.navigate(['/portfolio']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.error?.message ?? 'Login failed. Please try again.');
      },
    });
  }

  onGoogleSuccess(): void {
    this.router.navigate(['/portfolio']);
  }

  onGoogleFailure(message: string): void {
    this.errorMessage.set(message);
  }
}
