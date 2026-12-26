
import {
  Injectable,
  inject
} from '@angular/core';

import {
  HttpClient,
  HttpErrorResponse
} from '@angular/common/http';

import {
  Observable,
  throwError,
  map, switchMap, from
} from 'rxjs';

import {
  CheckoutSessionResponse
} from '../models/order.model';

import {
  API_BASE_URL
} from '../../../core/config/api.config';

@Injectable({
  providedIn: 'root'
})
export class PaymentService {

  // ==========================================
  // DEPENDENCY INJECTION
  // ==========================================

  private readonly http =
    inject(HttpClient);

  private readonly apiUrl =
    `${API_BASE_URL.replace(/\/+$/, '')}/payments`;

  // ==========================================
  // CREATE STRIPE CHECKOUT SESSION
  //
  // Supports:
  // - Registered Customer
  // - Seller purchasing products
  // - Guest Customer
  //
  // Account ownership is validated by
  // the backend using the JWT token.
  // ==========================================

  createCheckoutSession(

    orderId: string

  ): Observable<CheckoutSessionResponse> {

    const normalizedOrderId =
      orderId?.trim().toLowerCase();

    if (
      !normalizedOrderId ||
      !this.isValidObjectId(normalizedOrderId)
    ) {

      return throwError(() =>

        new Error('Invalid order ID.')
      );
    }

    return this.http
      .post<CheckoutSessionResponse>(

        `${this.apiUrl}/checkout-session/${encodeURIComponent(normalizedOrderId)}`,

        {}

      )
      .pipe(

        map(response => {

          this.validateCheckoutSession(
            response,
            normalizedOrderId
          );

          return response;

        })

      );
  }

  reconcileUpi(orderId: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/razorpay/reconcile/${encodeURIComponent(orderId)}`, {});
  }

  // ==========================================
  // START PAYMENT
  //
  // Creates a Stripe checkout session
  // and redirects the customer to Stripe.
  // ==========================================

  startPayment(

    orderId: string

  ): Observable<CheckoutSessionResponse> {

    return this.createCheckoutSession(orderId).pipe(
      switchMap(response => {
        if (response.provider === 'razorpay') {
          return from(this.openRazorpay(response)).pipe(
            switchMap(() => this.reconcileUpi(orderId)),
            map(() => response)
          );
        }
        this.redirectToCheckout(response.url);
        return from(Promise.resolve(response));
      })
    );
  }

  private async openRazorpay(response: CheckoutSessionResponse): Promise<void> {
    type Checkout = { open(): void; on(event: string, callback: () => void): void };
    type RazorpayConstructor = new (options: Record<string, unknown>) => Checkout;
    const w = window as Window & { Razorpay?: RazorpayConstructor };
    if (!w.Razorpay) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.onload = () => resolve();
        script.onerror = () => { script.remove(); reject(new Error('Unable to load Razorpay checkout.')); };
        document.head.appendChild(script);
      });
    }
    const Razorpay = w.Razorpay;
    if (!Razorpay) throw new Error('Razorpay checkout unavailable.');
    await new Promise<void>((resolve, reject) => {
      const checkout = new Razorpay({
        key: response.keyId, order_id: response.sessionId,
        amount: response.amount, currency: 'INR', name: 'ShopSphere',
        config: { display: { blocks: { upi: { name: 'UPI', instruments: [{ method: 'upi' }] } }, sequence: ['block.upi'], preferences: { show_default_blocks: true } } },
        handler: () => resolve(),
        modal: { ondismiss: () => reject(new Error('Payment window closed. Refresh payment status before retrying.')) },
        theme: { color: '#F45D32' }
      });
      checkout.open();
    });
  }

  // ==========================================
  // REDIRECT TO STRIPE CHECKOUT
  // ==========================================

  redirectToCheckout(
    checkoutUrl: string
  ): void {

    const validatedUrl =
      this.validateStripeUrl(checkoutUrl);

    if (typeof window === 'undefined') {

      throw new Error(
        'Payment redirection requires a browser.'
      );
    }

    window.location.assign(
      validatedUrl
    );
  }

  // ==========================================
  // VALIDATE CHECKOUT SESSION RESPONSE
  // ==========================================

  private validateCheckoutSession(

    response: CheckoutSessionResponse,

    expectedOrderId: string

  ): void {

    if (!response) {

      throw new Error(
        'The server returned an empty payment response.'
      );
    }

    if (
      typeof response.sessionId !== 'string' ||
      !(response.sessionId.startsWith('cs_') || response.sessionId.startsWith('plink_') || (response.provider === 'razorpay' && response.sessionId.startsWith('order_')))
    ) {

      throw new Error(
        'Invalid payment session.'
      );
    }

    if (
      typeof response.orderId !== 'string' ||
      response.orderId.toLowerCase() !== expectedOrderId
    ) {

      throw new Error(
        'The payment session does not match your order.'
      );
    }

    if (
      response.accountType !== 'Registered' &&
      response.accountType !== 'Guest'
    ) {

      throw new Error(
        'Invalid payment account type.'
      );
    }

    if (
      response.isGuest !==
      (response.accountType === 'Guest')
    ) {

      throw new Error(
        'Invalid payment account information.'
      );
    }

    if (response.provider === 'razorpay') {
      if (!response.sessionId.startsWith('order_') || !response.keyId || response.currency !== 'INR' || !Number.isSafeInteger(response.amount) || (response.amount ?? 0) <= 0) throw new Error('Invalid Razorpay checkout response.');
    } else this.validateStripeUrl(response.url);
  }

  // ==========================================
  // VALIDATE STRIPE CHECKOUT URL
  //
  // Prevent redirection to unexpected
  // external websites.
  // ==========================================

  private validateStripeUrl(

    checkoutUrl: string

  ): string {

    if (
      typeof checkoutUrl !== 'string' ||
      !checkoutUrl.trim()
    ) {

      throw new Error(
        'Stripe checkout URL is missing.'
      );
    }

    let url: URL;

    try {

      url = new URL(checkoutUrl);

    } catch {

      throw new Error(
        'Invalid Stripe checkout URL.'
      );
    }

    if (
      url.protocol !== 'https:' ||
      !['checkout.stripe.com', 'rzp.io', 'rzp.link', 'pay.razorpay.com'].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.port
    ) {

      throw new Error(
        'The payment URL is not a trusted payment checkout URL.'
      );
    }

    return url.href;
  }

  // ==========================================
  // MONGODB OBJECT ID VALIDATION
  // ==========================================

  private isValidObjectId(

    value: string

  ): boolean {

    return /^[a-fA-F0-9]{24}$/.test(value);
  }

  // ==========================================
  // PAYMENT ERROR HANDLING
  // ==========================================

  getErrorMessage(

    error: unknown

  ): string {

    if (error instanceof HttpErrorResponse) {

      switch (error.status) {

        case 0:

          return (
            'Unable to connect to the payment server. ' +
            'Please check your internet connection.'
          );

        case 400:

          return (
            error.error?.message ||
            'Unable to create a payment session.'
          );

        case 401:

          return (
            'Your session has expired. ' +
            'Please restore your guest session or sign in ' +
            'using the account that created this order.'
          );

        case 403:

          return (
            'You do not have permission to pay for this order.'
          );

        case 404:

          return (
            'The requested order could not be found.'
          );

        case 409:

          return (
            error.error?.message ||
            'This payment session is no longer available. ' +
            'Please check your order status.'
          );

        case 429:

          return (
            'Too many payment requests. ' +
            'Please wait and try again.'
          );

        case 500:

        case 502:

        case 503:

        case 504:

          return (
            'The payment service is temporarily unavailable. ' +
            'Please check your order status before trying again.'
          );

        default:

          return (
            'Unable to start payment. ' +
            'Please try again.'
          );
      }
    }

    if (error instanceof Error) {

      return error.message;
    }

    return 'An unexpected payment error occurred.';
  }
}
