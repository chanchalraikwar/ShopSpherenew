import { Component, DestroyRef, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { API_BASE_URL } from '../../../../core/config/api.config';
import { AuthService } from '../../../auth/services/auth.service';

interface TrackingResult { orderNumber: string; status: string; }

@Component({
  selector: 'app-guest-order-tracking', standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './guest-order-tracking.html', styleUrl: './guest-order-tracking.scss'
})
export class GuestOrderTracking {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);
  readonly isGuest = this.auth.isGuest;
  readonly isRegisteredUser = this.auth.isRegisteredUser;
  readonly trackingForm = inject(FormBuilder).nonNullable.group({
    orderNumber: ['', [Validators.required, Validators.maxLength(100)]]
  });
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly trackedOrder = signal<TrackingResult | null>(null);
  readonly steps = ['Order placed', 'Processing', 'Shipped', 'Delivered'];
  readonly stage = computed(() => {
    switch (this.trackedOrder()?.status.toLowerCase()) {
      case 'pendingpayment': return 0;
      case 'processing': return 1;
      case 'shipped': return 2;
      case 'delivered': return 3;
      default: return -1;
    }
  });
  trackOrder(): void {
    if (this.loading()) return;
    this.trackingForm.markAllAsTouched();
    this.trackedOrder.set(null);
    this.errorMessage.set('');
    const raw = this.trackingForm.controls.orderNumber.value.trim().toUpperCase();
    const orderNumber = raw.startsWith('SS-') ? raw : `SS-${raw}`;
    if (this.trackingForm.invalid || !/^SS-[0-9A-F]{24}$/.test(orderNumber)) {
      this.errorMessage.set('Enter a valid ShopSphere order number.'); return;
    }
    this.loading.set(true);
    this.http.post<TrackingResult>(`${API_BASE_URL}/orders/track-by-number`, { orderNumber })
      .pipe(timeout(30000), takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)))
      .subscribe({ next: result => {
        if (result?.orderNumber !== orderNumber || typeof result.status !== 'string') {
          this.errorMessage.set('Invalid tracking response. Please try again.'); return;
        }
        this.trackedOrder.set(result);
      }, error: (e: unknown) => {
        const status = e instanceof HttpErrorResponse ? e.status : 0;
        this.errorMessage.set(status === 429 ? 'Too many attempts. Please try again later.' :
          [401,403,404].includes(status) ? 'Order not found or unavailable. Sign in to track registered orders.' :
          'Unable to track your order. Please try again.');
      }});
  }
  resetTracking(): void {
    if (this.loading()) return;
    this.trackingForm.reset(); this.trackedOrder.set(null); this.errorMessage.set('');
  }
}
