import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const orderTrackingGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const destination = () => auth.isRegisteredUser()
    ? router.createUrlTree(['/orders'])
    : auth.isGuest()
      ? router.createUrlTree(['/guest/orders'])
      : router.createUrlTree(['/login'], { queryParams: { returnUrl: '/guest/track-order' } });
  if (auth.isRegisteredUser() || auth.isGuest()) return destination();
  return auth.ensureAuthenticated().pipe(
    map(() => destination()),
    catchError(() => of(destination()))
  );
};
