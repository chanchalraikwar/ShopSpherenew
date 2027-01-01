import {
  Injectable,
  computed,
  signal
} from '@angular/core';

import { COUNTRIES } from './countries';

@Injectable({
  providedIn: 'root'
})
export class LocalizationService {

  readonly countries = COUNTRIES;

  readonly country = signal(this.initialCountry());

  readonly currency = computed(() =>
    this.currencyFor(this.country())
  );

  readonly currencies = computed(() =>
    [...new Set(COUNTRIES.map(c => c.currency))]
  );

  readonly status = computed(() =>
    `Shopping in ${this.countryName()} · ${this.currency() === 'INR' ? '₹' : this.currency()}`
  );

  private initialCountry(): string {

    try {

      const savedCountry =
        localStorage.getItem('shopsphere.country');

      if (COUNTRIES.some(c => c.code === savedCountry)) {
        return savedCountry!;
      }

      localStorage.setItem('shopsphere.country', 'CA');

    } catch {
      // Storage may be unavailable.
    }

    return 'CA';
  }

  currencyFor(code: string): string {

    return COUNTRIES.find(c => c.code === code)
      ?.currency || 'CAD';
  }

  countryName(): string {

    return COUNTRIES.find(c => c.code === this.country())
      ?.name || 'Canada';
  }

  selectCountry(code: string): void {

    if (!COUNTRIES.some(c => c.code === code)) {
      return;
    }

    this.country.set(code);

    try {
      localStorage.setItem('shopsphere.country', code);
    } catch {
      // Storage may be unavailable.
    }
  }

  format(
    value: number | string | null | undefined,
    currency = this.currency()
  ): string {

    if (value == null || value === '') {
      return '';
    }

    const amount = Number(value);

    if (!Number.isFinite(amount)) {
      return '';
    }

    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : undefined, {
      style: 'currency',
      currency,
      currencyDisplay: currency === 'INR' ? 'narrowSymbol' : 'code'
    }).format(amount);
  }
}