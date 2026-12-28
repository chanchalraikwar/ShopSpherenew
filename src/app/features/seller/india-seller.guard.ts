import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { LocalizationService } from '../../core/localization/localization.service';
import { AuthService } from '../auth/services/auth.service';
export const indiaSellerGuard: CanActivateFn = () => inject(LocalizationService).country()==='IN' ? true : inject(Router).createUrlTree(['/seller/apply']);
export const sellerMarketGuard: CanActivateFn = () => inject(LocalizationService).country()==='IN' && inject(AuthService).currentUser()?.role?.toLowerCase()==='customer' ? inject(Router).createUrlTree(['/seller/register/india']) : true;
