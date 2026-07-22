import { HttpInterceptorFn } from '@angular/common/http';

// The auth session lives in an httpOnly cookie (server/src/controllers/auth.controller.js)
// rather than a token in localStorage — Angular's HttpClient doesn't send
// cookies cross-origin by default, so every request needs withCredentials.
export const credentialsInterceptor: HttpInterceptorFn = (req, next) => next(req.clone({ withCredentials: true }));
