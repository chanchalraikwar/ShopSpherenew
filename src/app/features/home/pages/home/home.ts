import {
  Component,
  computed,
  inject,
  signal,
  effect,
  untracked,
  DestroyRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { LocalizationService } from '../../../../core/localization/localization.service';
import { RegionSelector } from '../../../../core/localization/region-selector';
import { StarRating } from '../../../products/components/star-rating';
import { LocalizedPricePipe } from '../../../../core/localization/localized-price.pipe';

import {
  Product,
  ProductResponse
} from '../../../../core/models/product.model';

import { ProductService } from '../../../../core/services/product.service';
import { CartService } from '../../../cart/services/cart.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [StarRating,
    RegionSelector,
    LocalizedPricePipe,
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class Home {

  readonly region = inject(LocalizationService);

  private readonly productService = inject(ProductService);
  private readonly cartService = inject(CartService);
  private readonly destroyRef = inject(DestroyRef);

  private productSubscription?: Subscription;

  readonly products = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly selectedCategory = signal('All');
  readonly notification = signal('');

  readonly categories = computed(() => [
    ...new Set(
      this.products()
        .map(product => product.category)
        .filter(Boolean)
    )
  ]);

  readonly visibleProducts = computed(() => {
    const category = this.selectedCategory();

    return category === 'All'
      ? this.products()
      : this.products().filter(
          product => product.category === category
        );
  });

  readonly featuredProducts = computed(() =>
    this.products().slice(0, 12)
  );

  readonly heroProducts = computed(() =>
    this.products().slice(0, 3)
  );

  slideProducts(rail: HTMLElement, direction: number): void {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.scrollBy({ left: direction * rail.clientWidth * 0.8, behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  constructor() {

    // Load initially and whenever the country changes.
    effect(() => {
      const country = this.region.country();

      console.log('Selected country:', country);

      untracked(() => {
        this.selectedCategory.set('All');
        this.loadProducts(this.searchTerm().trim());
      });
    });

    this.destroyRef.onDestroy(() => {
      this.productSubscription?.unsubscribe();
    });
  }

  loadProducts(search = ''): void {

    // Cancel any previous pending product request.
    this.productSubscription?.unsubscribe();

    this.products.set([]);
    this.loading.set(true);
    this.errorMessage.set('');

    console.log('Loading products:', {
      country: this.region.country(),
      search
    });

    this.productSubscription =
      this.productService.getProducts({
        search,
        page: 1,
        pageSize: 12
      }).subscribe({

        next: (response: ProductResponse) => {

          console.log('Homepage API response:', response);

          const items = Array.isArray(response.items)
            ? response.items
            : [];

          const activeProducts = items.filter(
            product => product.isActive === true
          );

          this.products.set(activeProducts);
          this.selectedCategory.set('All');
          this.loading.set(false);

          console.log(
            'Homepage products loaded:',
            activeProducts.length
          );
        },

        error: error => {

          console.error(
            'Homepage products API error:',
            error
          );

          this.products.set([]);

          this.errorMessage.set(
            'Unable to load products. Please try again.'
          );

          this.loading.set(false);
        }
      });
  }

  searchProducts(event?: Event): void {
    event?.preventDefault();

    this.loadProducts(this.searchTerm().trim());
  }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  resetProducts(): void {
    this.searchTerm.set('');
    this.selectedCategory.set('All');
    this.loadProducts();
  }

  addToCart(product: Product): void {

    if (!product.isActive || product.stockQuantity <= 0) {
      this.notification.set(
        'This product is currently out of stock.'
      );
      return;
    }

    this.cartService.addToCart(product);

    this.notification.set(
      `${product.name} added to your cart!`
    );
  }

  dismissNotification(): void {
    this.notification.set('');
  }

  categoryImage(category: string): string {

    const value = category.toLowerCase();

    if (value.includes('electronic'))
      return 'images/headphones.jpg';

    if (value.includes('fashion') || value.includes('cloth'))
      return 'images/running-shoes.jpg';

    if (value.includes('home'))
      return 'images/desk-lamp.jpg';

    if (value.includes('sport') || value.includes('fitness'))
      return 'images/yoga-mat.jpg';

    return 'images/horizon-placeholder.svg';
  }

  getCategoryIcon(category: string): string {

    const value = category.toLowerCase();

    if (value.includes('electronic')) return '⌘';
    if (value.includes('fashion')) return '◈';
    if (value.includes('cloth')) return '◈';
    if (value.includes('home')) return '⌂';
    if (value.includes('sport')) return '⚡';
    if (value.includes('beauty')) return '✦';
    if (value.includes('accessor')) return '◇';

    return '✧';
  }

  onImageError(event: Event): void {

    const image = event.target as HTMLImageElement;

    if (!image.src.endsWith('/images/horizon-placeholder.svg')) {
      image.src = 'images/horizon-placeholder.svg';
    }
  }
}