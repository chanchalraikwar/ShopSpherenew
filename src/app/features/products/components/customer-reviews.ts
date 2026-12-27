import {
  Component,
  Input,
  OnChanges,
  inject,
  signal,
  DestroyRef,
  Output,
  EventEmitter
} from '@angular/core';

import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { API_BASE_URL } from '../../../core/config/api.config';
import { AuthService } from '../../auth/services/auth.service';

interface Review {
  id: string;
  rating: number;
  title: string;
  comment: string;
  status?: string;
}

interface ReviewResponse {
  items: Review[];
  total: number;
  averageRating: number;
}

@Component({
  selector: 'app-customer-reviews',
  standalone: true,
  imports: [FormsModule],

  template: `
    <section class="reviews">

      <h2>Customer reviews</h2>

      <!-- Rating summary -->
      <div class="rating-summary">

        <span class="rating-number">
          {{ average().toFixed(1) }}
        </span>

        <div>
          <div class="rating-stars">
            @for (n of starValues; track n) {
              <span
                class="star"
                [class.filled]="n <= roundedRating(average())">
                ★
              </span>
            }
          </div>

          <span class="review-count">
            {{ total() }} customer
            {{ total() === 1 ? 'review' : 'reviews' }}
          </span>
        </div>

      </div>

      <!-- Loading -->
      @if (loading()) {
        <p class="loading-message">
          Loading customer reviews...
        </p>
      }

      <!-- Public review error -->
      @if (loadError()) {
        <div class="error-message" role="alert">
          {{ loadError() }}

          <button
            type="button"
            class="secondary-button"
            (click)="load()">
            Retry
          </button>
        </div>
      }

      <!-- Action messages -->
      @if (message()) {
        <div
          class="notification"
          [class.error-message]="actionFailed()"
          [class.success-message]="!actionFailed()"
          role="status">

          {{ message() }}

        </div>
      }

      <!-- Published reviews -->
      @for (r of rows(); track r.id) {

        <article class="review-card">

          <div class="review-header">

            <div class="customer-avatar">
              C
            </div>

            <div>
              <strong>Customer</strong>

              <div class="verified-purchase">
                ✓ Verified purchase
              </div>
            </div>

          </div>

          <div class="rating-stars small-stars">

            @for (n of starValues; track n) {
              <span
                class="star"
                [class.filled]="n <= roundedRating(r.rating)">
                ★
              </span>
            }

          </div>

          <h4>{{ r.title }}</h4>

          <p class="review-comment">
            {{ r.comment }}
          </p>

        </article>

      }

      @if (loaded() && !rows().length) {
        <div class="empty-reviews">
          <div class="empty-stars">★★★★★</div>
          <h3>No published reviews yet.</h3>
          <p>Be the first to share your experience.</p>
        </div>
      }

      <!-- Pagination -->
      @if (total() > pageSize) {

        <div class="pagination">

          <button
            type="button"
            class="secondary-button"
            [disabled]="page === 1 || loading() || busy()"
            (click)="previousPage()">
            Previous
          </button>

          <span>
            Page {{ page }} of {{ totalPages() }}
          </span>

          <button
            type="button"
            class="secondary-button"
            [disabled]="page >= totalPages() || loading() || busy()"
            (click)="nextPage()">
            Next
          </button>

        </div>

      }

      <!-- Customer and seller review form -->
      @if (auth.isRegisteredUser()) {

        <div class="review-form">

          <h3>
            {{ status() ? 'Edit your review' : 'Write a review' }}
          </h3>

          <p class="form-description">
            Available after a paid, delivered purchase.
            Reviews are published after purchase verification.
          </p>

          @if (myReviewError()) {
            <p class="error-message">
              {{ myReviewError() }}
            </p>
          }

          @if (status()) {
            <div class="review-status">
              Your review status:
              <strong>{{ status() }}</strong>
            </div>
          }

          <form (ngSubmit)="save()">

            <label>Your rating</label>

            <div
              class="interactive-stars"
              role="group"
              aria-label="Product rating">

              @for (n of starValues; track n) {

                <button
                  type="button"
                  class="rating-button"
                  [class.selected]="n <= rating"
                  [attr.aria-label]="'Rate ' + n + ' out of 5 stars'"
                  [attr.aria-pressed]="rating === n"
                  [disabled]="busy()"
                  (click)="setRating(n)">

                  ★

                </button>

              }

              <span class="selected-rating">
                {{ rating }} / 5
              </span>

            </div>

            <label for="review-title">
              Review title
            </label>

            <input
              id="review-title"
              name="title"
              [(ngModel)]="title"
              placeholder="Summarize your experience"
              required
              maxlength="120"
              [disabled]="busy()">

            <label for="review-comment">
              Your review
            </label>

            <textarea
              id="review-comment"
              name="comment"
              [(ngModel)]="comment"
              placeholder="Tell other customers about this product..."
              rows="5"
              required
              maxlength="2000"
              [disabled]="busy()">
            </textarea>

            <div class="character-count">
              {{ comment.length }} / 2000
            </div>

            <div class="form-actions">

              <button
                type="submit"
                class="primary-button"
                [disabled]="
                  busy() ||
                  !title.trim() ||
                  !comment.trim()
                ">

                @if (busy()) {
                  Saving...
                } @else {
                  {{ status() ? 'Update Review' : 'Submit Review' }}
                }

              </button>

              @if (status()) {

                <button
                  type="button"
                  class="danger-button"
                  [disabled]="busy()"
                  (click)="remove()">

                  Delete My Review

                </button>

              }

            </div>

          </form>

        </div>

      } @else {

        <div class="sign-in-message">
          Sign in to review a purchased product.
        </div>

      }

      <!-- Admin review moderation -->
      @if (auth.isAdmin()) {

        <div class="moderation-section">

          <h3>Pending reviews</h3>

          @if (moderationError()) {
            <p class="error-message">
              {{ moderationError() }}
            </p>
          }

          @for (r of pending(); track r.id) {

            <article class="review-card">

              <div class="rating-stars small-stars">

                @for (n of starValues; track n) {
                  <span
                    class="star"
                    [class.filled]="n <= roundedRating(r.rating)">
                    ★
                  </span>
                }

              </div>

              <h4>{{ r.title }}</h4>

              <p>{{ r.comment }}</p>

              <div class="form-actions">

                <button
                  type="button"
                  class="approve-button"
                  [disabled]="busy()"
                  (click)="moderate(r.id, true)">
                  Approve
                </button>

                <button
                  type="button"
                  class="danger-button"
                  [disabled]="busy()"
                  (click)="moderate(r.id, false)">
                  Reject
                </button>

              </div>

            </article>

          } @empty {

            <p>No pending reviews.</p>

          }

        </div>

      }

    </section>
  `,

  styles: [`
    :host {
      display: block;
    }

    .reviews {
      padding: 24px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      margin: 24px 0;
      color: #202124;
    }

    h2 {
      margin: 0 0 24px;
      font-size: 24px;
      font-weight: 700;
    }

    h3 {
      margin: 0 0 12px;
      font-size: 19px;
    }

    h4 {
      margin: 12px 0 8px;
      font-size: 16px;
    }

    .rating-summary {
      display: flex;
      align-items: center;
      gap: 20px;
      padding: 24px;
      background: #f8fafc;
      border-radius: 12px;
      margin-bottom: 24px;
    }

    .rating-number {
      font-size: 46px;
      font-weight: 700;
      line-height: 1;
    }

    .rating-stars {
      display: flex;
      align-items: center;
      gap: 3px;
      font-size: 28px;
    }

    .star {
      color: #d1d5db;
      line-height: 1;
    }

    .star.filled {
      color: #eab308;
    }

    .small-stars {
      font-size: 20px;
      margin-top: 14px;
    }

    .review-count {
      display: block;
      margin-top: 8px;
      color: #64748b;
      font-size: 14px;
    }

    .review-card {
      padding: 20px 0;
      border-bottom: 1px solid #e5e7eb;
    }

    .review-header {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .customer-avatar {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: #f1f2f4;
      color: #475569;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
    }

    .verified-purchase {
      color: #16803d;
      font-size: 12px;
      margin-top: 4px;
    }

    .review-comment {
      color: #475569;
      line-height: 1.6;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .empty-reviews {
      text-align: center;
      padding: 32px 12px;
      color: #64748b;
    }

    .empty-stars {
      color: #d1d5db;
      font-size: 30px;
      letter-spacing: 4px;
      margin-bottom: 16px;
    }

    .review-form {
      margin-top: 28px;
      padding-top: 24px;
      border-top: 1px solid #e5e7eb;
    }

    .form-description {
      color: #64748b;
      font-size: 14px;
      line-height: 1.6;
    }

    .review-status {
      padding: 12px;
      margin: 16px 0;
      background: #f1f5f9;
      border-radius: 8px;
    }

    .interactive-stars {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      margin-bottom: 20px;
    }

    .rating-button {
      background: transparent;
      border: none;
      padding: 0 3px;
      font-size: 34px;
      line-height: 1.2;
      color: #d1d5db;
      cursor: pointer;
      transition: color .15s, transform .15s;
    }

    .rating-button.selected {
      color: #eab308;
    }

    .rating-button:hover:not(:disabled) {
      color: #eab308;
      transform: scale(1.12);
    }

    .selected-rating {
      font-weight: 600;
      color: #64748b;
      margin-left: 10px;
    }

    label {
      display: block;
      font-weight: 600;
      font-size: 14px;
      margin: 16px 0 8px;
    }

    input,
    textarea {
      display: block;
      width: 100%;
      box-sizing: border-box;
      padding: 13px 14px;
      border: 1px solid #d1d5db;
      border-radius: 9px;
      background: #ffffff;
      color: #202124;
      font-family: inherit;
      font-size: 14px;
      outline: none;
    }

    input:focus,
    textarea:focus {
      border-color: #f45d32;
      box-shadow: 0 0 0 3px rgba(244, 93, 50, .1);
    }

    textarea {
      resize: vertical;
    }

    .character-count {
      text-align: right;
      font-size: 12px;
      color: #94a3b8;
      margin-top: 6px;
    }

    .form-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 20px;
    }

    .primary-button,
    .secondary-button,
    .danger-button,
    .approve-button {
      padding: 12px 20px;
      border-radius: 9px;
      font-family: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: background .2s;
    }

    .primary-button {
      background: #f45d32;
      color: #ffffff;
      border: 1px solid #f45d32;
    }

    .primary-button:hover:not(:disabled) {
      background: #db4b24;
    }

    .secondary-button {
      background: #ffffff;
      color: #334155;
      border: 1px solid #d1d5db;
    }

    .danger-button {
      background: #ffffff;
      color: #dc2626;
      border: 1px solid #fecaca;
    }

    .approve-button {
      background: #16a34a;
      color: #ffffff;
      border: 1px solid #16a34a;
    }

    button:disabled {
      opacity: .5;
      cursor: not-allowed;
    }

    .notification,
    .error-message,
    .success-message {
      padding: 12px 16px;
      border-radius: 8px;
      margin: 16px 0;
      font-size: 14px;
    }

    .error-message {
      color: #b91c1c;
      background: #fef2f2;
      border: 1px solid #fecaca;
    }

    .success-message {
      color: #166534;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
    }

    .loading-message,
    .sign-in-message {
      color: #64748b;
      padding: 16px 0;
    }

    .pagination {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 16px;
      margin: 24px 0;
      font-size: 14px;
    }

    .moderation-section {
      border-top: 1px solid #e5e7eb;
      margin-top: 28px;
      padding-top: 24px;
    }

    @media (max-width: 600px) {
      .reviews {
        padding: 16px;
      }

      .rating-summary {
        padding: 16px;
        gap: 14px;
      }

      .rating-number {
        font-size: 36px;
      }

      .rating-stars {
        font-size: 23px;
      }

      .form-actions {
        flex-direction: column;
      }

      .form-actions button {
        width: 100%;
      }

      .pagination {
        gap: 8px;
      }

      .pagination button {
        padding: 10px 12px;
      }
    }
  `]
})
export class CustomerReviews implements OnChanges {

  @Input({ required: true })
  productId!: string;

  @Output()
  ratingChanged = new EventEmitter<{
    productId: string;
    averageRating: number;
    reviewCount: number;
  }>();

  readonly auth = inject(AuthService);

  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);

  readonly starValues = [1, 2, 3, 4, 5];
  readonly pageSize = 20;

  readonly average = signal(0);
  readonly total = signal(0);

  readonly rows = signal<Review[]>([]);
  readonly pending = signal<Review[]>([]);

  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly busy = signal(false);

  readonly loadError = signal('');
  readonly myReviewError = signal('');
  readonly moderationError = signal('');

  readonly status = signal('');
  readonly message = signal('');
  readonly actionFailed = signal(false);

  private generation = 0;

  page = 1;
  rating = 5;
  title = '';
  comment = '';

  get url(): string {
    return `${API_BASE_URL}/products/${
      encodeURIComponent(this.productId)
    }/reviews`;
  }

  ngOnChanges(): void {

    this.page = 1;

    this.loaded.set(false);
    this.loadError.set('');
    this.myReviewError.set('');
    this.moderationError.set('');

    this.average.set(0);
    this.total.set(0);

    this.rows.set([]);
    this.pending.set([]);

    this.status.set('');
    this.message.set('');
    this.actionFailed.set(false);

    this.title = '';
    this.comment = '';
    this.rating = 5;

    this.load();
  }

  // Angular template-safe rating calculation
  roundedRating(value: number): number {

    const rating = Number(value);

    if (!Number.isFinite(rating)) {
      return 0;
    }

    return Math.max(
      0,
      Math.min(5, Math.round(rating))
    );
  }

  stars(value: number): string {

    const rating = this.roundedRating(value);

    return '★'.repeat(rating) +
           '☆'.repeat(5 - rating);
  }

  setRating(value: number): void {
    this.rating = Math.max(
      1,
      this.roundedRating(value)
    );
  }

  totalPages(): number {
    return Math.max(
      1,
      Math.ceil(this.total() / this.pageSize)
    );
  }

  previousPage(): void {

    if (this.page <= 1 || this.loading()) {
      return;
    }

    this.page--;
    this.load(false);
  }

  nextPage(): void {

    if (
      this.page >= this.totalPages() ||
      this.loading()
    ) {
      return;
    }

    this.page++;
    this.load(false);
  }

  // Load public reviews
  load(loadPrivateReviews = true): void {

    if (!this.productId) {
      return;
    }

    const id = this.productId;
    const generation = ++this.generation;

    this.loading.set(true);
    this.loaded.set(false);
    this.loadError.set('');

    this.http.get<ReviewResponse>(
      this.url,
      {
        params: {
          page: this.page,
          _: Date.now()
        }
      }
    )
    .pipe(takeUntilDestroyed(this.destroy))
    .subscribe({

      next: response => {

        if (
          id !== this.productId ||
          generation !== this.generation
        ) {
          return;
        }

        const reviews = Array.isArray(response.items)
          ? response.items
          : [];

        const rawAverage = Number(
          response.averageRating ?? 0
        );

        const rawTotal = Number(
          response.total ?? 0
        );

        const averageRating = Number.isFinite(rawAverage)
          ? Math.max(0, Math.min(5, rawAverage))
          : 0;

        const reviewCount = Number.isFinite(rawTotal)
          ? Math.max(0, Math.floor(rawTotal))
          : 0;

        this.rows.set(reviews);
        this.average.set(averageRating);
        this.total.set(reviewCount);

        this.loading.set(false);
        this.loaded.set(true);

        // Notify the parent product detail component.
        this.ratingChanged.emit({
          productId: id,
          averageRating,
          reviewCount
        });

        console.log(
          '[CustomerReviews] Published reviews:',
          {
            productId: id,
            averageRating,
            reviewCount,
            reviews
          }
        );
      },

      error: error => {

        if (
          id !== this.productId ||
          generation !== this.generation
        ) {
          return;
        }

        this.loading.set(false);

        this.loadError.set(
          `Unable to load published reviews ` +
          `(HTTP ${error.status}).`
        );

        console.error(
          '[CustomerReviews] Public review error:',
          error
        );
      }

    });

    if (loadPrivateReviews) {

      if (this.auth.isRegisteredUser()) {
        this.loadMyReview(id, generation);
      }

      if (this.auth.isAdmin()) {
        this.loadPendingReviews(id, generation);
      }
    }
  }

  // Load the current customer's review
  private loadMyReview(
    id: string,
    generation: number
  ): void {

    this.myReviewError.set('');

    this.http.get<{ review: Review | null }>(
      `${this.url}/mine`
    )
    .pipe(takeUntilDestroyed(this.destroy))
    .subscribe({

      next: response => {

        if (
          id !== this.productId ||
          generation !== this.generation
        ) {
          return;
        }

        const review = response.review;

        this.status.set(review?.status ?? '');

        this.rating = Math.max(
          1,
          this.roundedRating(review?.rating ?? 5)
        );

        this.title = review?.title ?? '';
        this.comment = review?.comment ?? '';
      },

      error: error => {

        if (
          id !== this.productId ||
          generation !== this.generation
        ) {
          return;
        }

        this.myReviewError.set(
          `Unable to load your review ` +
          `(HTTP ${error.status}).`
        );

        console.error(
          '[CustomerReviews] My review error:',
          error
        );
      }

    });
  }

  // Load reviews awaiting admin approval
  private loadPendingReviews(
    id: string,
    generation: number
  ): void {

    this.moderationError.set('');

    this.http.get<Review[]>(
      `${this.url}/moderation`
    )
    .pipe(takeUntilDestroyed(this.destroy))
    .subscribe({

      next: response => {

        if (
          id !== this.productId ||
          generation !== this.generation
        ) {
          return;
        }

        this.pending.set(
          Array.isArray(response) ? response : []
        );
      },

      error: error => {

        if (
          id !== this.productId ||
          generation !== this.generation
        ) {
          return;
        }

        this.moderationError.set(
          `Unable to load pending reviews ` +
          `(HTTP ${error.status}).`
        );

        console.error(
          '[CustomerReviews] Moderation error:',
          error
        );
      }

    });
  }

  // Submit or update a review
  save(): void {

    if (this.busy()) {
      return;
    }

    const title = this.title.trim();
    const comment = this.comment.trim();

    if (
      !title ||
      !comment ||
      title.length > 120 ||
      comment.length > 2000
    ) {
      this.actionFailed.set(true);
      this.message.set(
        'Please enter a valid review title and comment.'
      );
      return;
    }

    const request = {
      rating: this.roundedRating(this.rating),
      title,
      comment
    };

    if (request.rating < 1 || request.rating > 5) {
      this.actionFailed.set(true);
      this.message.set('Please select a valid rating.');
      return;
    }

    this.mutate(
      this.http.put(
        `${this.url}/mine`,
        request
      ),
      'Your review has been saved successfully.'
    );
  }

  // Delete the current customer's review
  remove(): void {

    if (
      this.busy() ||
      !confirm('Are you sure you want to delete your review?')
    ) {
      return;
    }

    this.mutate(
      this.http.delete(`${this.url}/mine`),
      'Your review has been deleted.'
    );
  }

  // Approve or reject a review
  moderate(id: string, approve: boolean): void {

    if (!this.auth.isAdmin() || this.busy()) {
      return;
    }

    this.mutate(
      this.http.put(
        `${this.url}/moderation/${encodeURIComponent(id)}`,
        { approve }
      ),
      approve
        ? 'Review approved successfully.'
        : 'Review rejected successfully.'
    );
  }

  // Shared mutation handler
  private mutate(
    request: Observable<unknown>,
    successMessage: string
  ): void {

    if (this.busy()) {
      return;
    }

    const id = this.productId;

    this.busy.set(true);
    this.message.set('');
    this.actionFailed.set(false);

    request
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({

        next: () => {

          this.busy.set(false);

          if (id !== this.productId) {
            return;
          }

          this.message.set(successMessage);
          this.actionFailed.set(false);

          this.page = 1;

          // Reload published reviews, average rating,
          // review count and the current user's review.
          this.load();
        },

        error: error => {

          this.busy.set(false);

          if (id !== this.productId) {
            return;
          }

          this.actionFailed.set(true);

          const serverMessage =
            typeof error.error?.message === 'string'
              ? error.error.message
              : typeof error.error === 'string'
                ? error.error
                : null;

          this.message.set(
            serverMessage ||
            `Review action failed ` +
            `(HTTP ${error.status}). Please try again.`
          );

          console.error(
            '[CustomerReviews] Review action failed:',
            error
          );
        }

      });
  }
}