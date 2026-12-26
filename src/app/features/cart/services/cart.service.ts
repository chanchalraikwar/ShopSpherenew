import { LocalizationService } from '../../../core/localization/localization.service';

import { Injectable, computed, signal, inject } from '@angular/core';
import { Product } from '../../../core/models/product.model';
import { CartItem } from '../models/cart-item.model';

@Injectable({
  providedIn: 'root'
})
export class CartService {

  private readonly storageKey = 'shopsphere-cart';

  private readonly cartItems = signal<CartItem[]>(
    this.loadCart()
  );

  readonly region = inject(LocalizationService);
  readonly items = computed(() => this.cartItems().filter(i => (i.product.countryCode || "CA") === this.region.country()));

  readonly itemCount = computed(() =>
    this.items().reduce(
      (total, item) => total + item.quantity,
      0
    )
  );

  readonly subtotal = computed(() =>
    this.items().reduce(
      (total, item) =>
        total + item.product.price * item.quantity,
      0
    )
  );

  addToCart(product: Product): void {
    if ((product.countryCode || "CA") !== this.region.country() || !product.isActive || product.stockQuantity <= 0) {
      return;
    }

    this.cartItems.update(items => {
      const existing = items.find(
        item => item.product.id === product.id
      );

      if (existing) {
        if (existing.quantity >= product.stockQuantity) {
          return items;
        }

        return items.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...items, { product, quantity: 1 }];
    });

    this.saveCart();
  }

  updateQuantity(productId: string, quantity: number): void {
    this.cartItems.update(items =>
      items
        .map(item =>
          item.product.id === productId
            ? {
                ...item,
                quantity: Math.min(
                  Math.max(1, quantity),
                  item.product.stockQuantity
                )
              }
            : item
        )
        .filter(item => item.product.stockQuantity > 0)
    );

    this.saveCart();
  }

  removeFromCart(productId: string): void {
    this.cartItems.update(items =>
      items.filter(item => item.product.id !== productId)
    );

    this.saveCart();
  }

  clearCart(): void {
    this.cartItems.update(items => items.filter(i => (i.product.countryCode || "CA") !== this.region.country()));
    this.saveCart();
  }

  private saveCart(): void {
    localStorage.setItem(
      this.storageKey,
      JSON.stringify(this.cartItems())
    );
  }

  private loadCart(): CartItem[] {
    try {
      const saved = localStorage.getItem(this.storageKey);
      return saved ? JSON.parse(saved) as CartItem[] : [];
    } catch {
      return [];
    }
  }
}
