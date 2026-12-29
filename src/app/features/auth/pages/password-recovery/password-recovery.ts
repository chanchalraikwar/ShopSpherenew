import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { API_BASE_URL } from '../../../../core/config/api.config';

@Component({ selector: 'app-password-recovery', standalone: true,
  imports: [ReactiveFormsModule, RouterLink], templateUrl: './password-recovery.html', styleUrl: './password-recovery.scss' })
export class PasswordRecovery {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  readonly reset = this.route.snapshot.data['reset'] === true;
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    code: ['', this.reset ? [Validators.required, Validators.pattern(/^[a-fA-F0-9]{32}$/)] : []],
    newPassword: ['', this.reset ? [Validators.required, Validators.minLength(12), Validators.maxLength(128)] : []],
    confirmPassword: ['', this.reset ? [Validators.required] : []]
  });
  constructor() {
    const state = this.router.getCurrentNavigation()?.extras.state;
    if (this.reset && typeof state?.['email'] === 'string') this.form.controls.email.setValue(state['email']);
  }
  submit(): void {
    if (this.busy() || this.success()) return;
    this.error.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) { this.error.set('Please check the highlighted fields.'); return; }
    const { email, code, newPassword, confirmPassword } = this.form.getRawValue();
    if (this.reset && newPassword !== confirmPassword) { this.error.set('Passwords do not match.'); return; }
    this.busy.set(true);
    this.http.post<{message: string}>(`${API_BASE_URL}/auth/${this.reset ? 'reset-password' : 'forgot-password'}`,
      this.reset ? { email: email.trim(), code: code.trim(), newPassword } : { email: email.trim() })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false)))
      .subscribe({ next: response => {
        if (this.reset) { this.form.reset(); this.success.set(response.message); }
        else void this.router.navigate(['/reset-password'], { state: { email: email.trim() } });
      }, error: (e: HttpErrorResponse) => this.error.set(e.status === 429 ? 'Too many requests. Try again later.' : e.error?.message || 'Unable to complete the request. Please try again.') });
  }
}
