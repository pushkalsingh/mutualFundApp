import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';

// Guards /portfolio. If the session hasn't been checked yet (e.g. a direct
// page load / refresh landed here first), performs the check itself
// before deciding — avoids a race where the guard reads a not-yet-set
// "logged out" signal on first paint.
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.sessionChecked()) {
    return authService.isAuthenticated() ? true : router.createUrlTree(['/login']);
  }

  return authService.checkSession().pipe(map((user) => (user ? true : router.createUrlTree(['/login']))));
};
