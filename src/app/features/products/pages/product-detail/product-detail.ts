import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../../../core/config/api.config';
import { CustomerReviews } from '../../components/customer-reviews';
import { StarRating } from '../../components/star-rating';
import { LocalizedPricePipe } from '../../../../core/localization/localized-price.pipe';

import {
  Component,
  OnInit,
  inject,
  signal
} from '@angular/core';

import { CommonModule, CurrencyPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
  Product,
  ProductResponse
} from '../../../../core/models/product.model';

import { ProductService } from '../../../../core/services/product.service';
import { CartService } from '../../../cart/services/cart.service';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [CustomerReviews, StarRating,LocalizedPricePipe,
    CommonModule,
    CurrencyPipe,
    RouterLink
  ],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.scss'
})
export class ProductDetail implements OnInit {

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly productService = inject(ProductService);
  private readonly cartService = inject(CartService);

  private readonly wishlistHttp=inject(HttpClient);
  saveWishlist(){const p=this.product();if(!p)return;this.wishlistHttp.put(`${API_BASE_URL}/wishlist/${p.id}`,{}).subscribe({next:()=>this.notification.set('Saved to wishlist.'),error:e=>this.notification.set(e.status===401||e.status===403?'Sign in to save products.':'Unable to save product.')});}
  readonly selectedImage = signal('');
  readonly dragOffset = signal(0);
  readonly dragging = signal(false);
  private pointerStart: { id: number; x: number; y: number; width: number } | null = null;
  private wheelTotal = 0;
  private wheelLast = 0;
  private wheelLocked = false;

  galleryTransform(product: Product): string {
    return `translate3d(calc(${-100 * this.imageIndex(product)}% + ${this.dragOffset()}px), 0, 0)`;
  }

  onGalleryPointerDown(event: PointerEvent, product: Product): void {
    if (!event.isPrimary || event.button !== 0 || this.galleryImages(product).length < 2 ||
        (event.target as HTMLElement).closest('button')) return;
    const element = event.currentTarget as HTMLElement;
    this.pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY, width: element.clientWidth };
    element.setPointerCapture(event.pointerId);
    this.dragging.set(true);
  }

  onGalleryPointerMove(event: PointerEvent, product: Product): void {
    const start = this.pointerStart;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.3) {
      this.cancelGalleryTouch();
      return;
    }
    const index = this.imageIndex(product);
    const edge = (index === 0 && dx > 0) || (index === this.galleryImages(product).length - 1 && dx < 0);
    this.dragOffset.set(Math.max(-start.width, Math.min(start.width, dx)) * (edge ? 0.25 : 1));
  }

  onGalleryPointerUp(event: PointerEvent, product: Product): void {
    const start = this.pointerStart;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    this.cancelGalleryTouch();
    if (Math.abs(dx) >= Math.min(60, start.width * 0.2) && Math.abs(dx) > Math.abs(dy) * 1.2) {
      this.moveImage(product, dx < 0 ? 1 : -1);
    }
  }

  onGalleryWheel(event: WheelEvent, product: Product): void {
    if (event.ctrlKey || this.dragging() || this.galleryImages(product).length < 2) return;
    const delta = event.shiftKey && Math.abs(event.deltaX) < Math.abs(event.deltaY) ? event.deltaY : event.deltaX;
    if (!delta || (!event.shiftKey && Math.abs(delta) <= Math.abs(event.deltaY))) return;
    event.preventDefault();
    const now = performance.now();
    if (now - this.wheelLast > 180) { this.wheelTotal = 0; this.wheelLocked = false; }
    this.wheelLast = now;
    if (this.wheelLocked) return;
    this.wheelTotal += delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1);
    if (Math.abs(this.wheelTotal) >= 35) {
      this.moveImage(product, this.wheelTotal > 0 ? 1 : -1);
      this.wheelLocked = true;
    }
  }

  imageIndex(product: Product): number {
    return Math.max(0, this.galleryImages(product).indexOf(this.selectedImage()));
  }

  selectImage(product: Product, index: number): void {
    const images = this.galleryImages(product);
    if (!images.length) return;
    this.selectedImage.set(images[(index + images.length) % images.length]);
  }

  moveImage(product: Product, direction: number): void {
    this.selectImage(product, this.imageIndex(product) + direction);
  }

  cancelGalleryTouch(): void {
    this.pointerStart = null;
    this.dragging.set(false);
    this.dragOffset.set(0);
  }

  galleryImages(product: Product): string[] {
    return [...new Set([product.imageUrl, ...(product.imageUrls ?? [])].filter(Boolean))];
  }
  readonly product = signal<Product | null>(null);
  readonly relatedProducts = signal<Product[]>([]);

  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly quantity = signal(1);
  readonly notification = signal('');

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');

      if (id) {
        this.loadProduct(id);
      } else {
        this.loading.set(false);
        this.errorMessage.set('Product not found.');
      }
    });
  }

  loadProduct(id: string): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.product.set(null);
    this.selectedImage.set('');
    this.cancelGalleryTouch();
    this.quantity.set(1);

    this.productService.getProductById(id).subscribe({
      next: product => {
        this.product.set(product);
        this.loading.set(false);

        this.loadRelatedProducts(product);
      },

      error: error => {
        console.error('Product detail API error:', error);

        this.errorMessage.set(
          'We could not find this product. It may have been removed or is temporarily unavailable.'
        );

        this.loading.set(false);
      }
    });
  }

  loadRelatedProducts(currentProduct: Product): void {
    this.productService.getProducts({
      page: 1,
      pageSize: 12
    }).subscribe({
      next: (response: ProductResponse) => {
        const related = (response.items ?? [])
          .filter(product =>
            product.isActive &&
            product.id !== currentProduct.id &&
            product.category === currentProduct.category
          )
          .slice(0, 4);

        this.relatedProducts.set(related);
      },

      error: error => {
        console.error('Related products API error:', error);
        this.relatedProducts.set([]);
      }
    });
  }

  updateRating(event: {productId:string; averageRating:number; reviewCount:number}): void {
    this.product.update(p => p && p.id === event.productId ? {...p, averageRating:event.averageRating, reviewCount:event.reviewCount} : p);
  }

  increaseQuantity(): void {
    const product = this.product();

    if (!product) return;

    this.quantity.update(current =>
      Math.min(current + 1, product.stockQuantity)
    );
  }

  decreaseQuantity(): void {
    this.quantity.update(current =>
      Math.max(1, current - 1)
    );
  }

  addToCart(): void {
    const product = this.product();

    if (!product || !product.isActive || product.stockQuantity <= 0) {
      this.notification.set('This product is currently unavailable.');
      return;
    }

    if (this.quantity() > product.stockQuantity) {
      this.notification.set('Requested quantity exceeds available stock.');
      return;
    }

    for (let i = 0; i < this.quantity(); i++) {
      this.cartService.addToCart(product);
    }

    this.notification.set(
      `${this.quantity()} × ${product.name} added to your cart!`
    );
  }

  buyNow(): void {
    const product = this.product();

    if (!product || !product.isActive || product.stockQuantity <= 0) {
      this.notification.set('This product is currently unavailable.');
      return;
    }

    if (this.quantity() > product.stockQuantity) {
      this.notification.set('Requested quantity exceeds available stock.');
      return;
    }

    this.addToCart();

    if (this.cartService.items().some(
      item => item.product.id === product.id
    )) {
      this.router.navigate(['/cart']);
    }
  }

  onImageError(event: Event): void {
    const image = event.target as HTMLImageElement;

    if (!image.src.endsWith('/images/horizon-placeholder.svg')) image.src = 'images/horizon-placeholder.svg';
  }

  dismissNotification(): void {
    this.notification.set('');
  }
}
