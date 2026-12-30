import { API_ORIGIN } from '../../../../core/config/api.config';

import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import {
  CommonModule,
  CurrencyPipe,
  DatePipe
} from '@angular/common';

import { RouterLink, Router } from '@angular/router';

import { OrderService } from '../../../../core/services/order.service';

import {
  OrderResponse,
  OrderHistoryResponse
} from '../../../../core/models/order.model';

@Component({
  selector: 'app-order-history',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    RouterLink
  ],
  templateUrl: './order-history.html',
  styleUrl: './order-history.scss'
})
export class OrderHistory implements OnInit {
  imageSource(url: string): string {
    return url.startsWith('/') ? API_ORIGIN + url : url;
  }


  private readonly orderService = inject(OrderService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  orders: OrderResponse[] = [];

  loading = true;
  errorMessage = '';

  payingOrderId: string | null = null;
  paymentError = '';

  page = 1;
  pageSize = 10;
  totalCount = 0;
  totalPages = 0;

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {

    this.loading = true;
    this.errorMessage = '';

    this.cdr.detectChanges();

    console.log('Loading orders...');

    console.log(
      'Token exists:',
      !!sessionStorage.getItem('shopsphere-access-token')
    );

    this.orderService
      .getMyOrders(this.page, this.pageSize)
      .subscribe({

        next: (response: OrderHistoryResponse) => {

          console.log('Orders API response:', response);

          this.orders = response.items ?? [];
          this.page = response.page;
          this.pageSize = response.pageSize;
          this.totalCount = response.totalCount;
          this.totalPages = response.totalPages;

          this.loading = false;

          this.cdr.detectChanges();

          console.log(
            'Loading completed:',
            this.orders.length,
            'orders'
          );
        },

        error: error => {

          console.error('Order history error:', error);

          this.errorMessage =
            'Unable to load your orders. Please try again.';

          this.loading = false;

          this.cdr.detectChanges();
        }

      });
  }

  payNow(order: OrderResponse): void {

    if (
      this.payingOrderId !== null ||
      order.paymentMethod?.toLowerCase() === 'cashondelivery' ||
      order.paymentStatus !== 'Pending'
    ) {
      return;
    }

    this.payingOrderId = order.id;
    this.paymentError = '';

    void this.router.navigate(['/order-confirmation', order.id]).finally(() => {
      this.payingOrderId = null;
      this.cdr.detectChanges();
    });
  }

  previousPage(): void {

    if (this.page > 1 && !this.loading) {
      this.page--;
      this.loadOrders();
    }
  }

  nextPage(): void {

    if (this.page < this.totalPages && !this.loading) {
      this.page++;
      this.loadOrders();
    }
  }

  getStatusClass(status: string): string {

    return (status || 'unknown')
      .toLowerCase()
      .replace(/\s+/g, '-');
  }
}
