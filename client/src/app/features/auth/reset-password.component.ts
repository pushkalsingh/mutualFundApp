import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './reset-password.component.html',
  styleUrl: './auth-form.scss',
})
export class ResetPasswordComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  token = '';
  newPassword = '';
  submitting = signal(false);
  errorMessage = signal<string | null>(null);
  missingToken = signal(false);

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.missingToken.set(true);
      return;
    }
    this.token = token;
  }

  submit(): void {
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.authService.resetPassword(this.token, this.newPassword).subscribe({
      next: () => {
        this.submitting.set(false);
        this.router.navigate(['/portfolio']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.error?.message ?? 'Failed to reset password.');
      },
    });
  }
}
