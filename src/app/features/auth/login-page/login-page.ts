import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../core/services/auth-store';
import { CartStore } from '../../../core/services/cart-store';
import { NotificationService } from '../../../core/services/notification.service';
import { isLoginVerificationRequired } from '../../../core/models/auth';
import { EmailOtp } from '../../../shared/components/email-otp/email-otp';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, EmailOtp],
  template: `
    <main class="auth">
      <div class="auth-card auth-card--login surface-strong fade-in">
        <header class="auth-heading">
          <span class="eyebrow">Welcome back</span>
          <h1 class="auth-title">Sign in to QuantumCart</h1>
        </header>

        @if (!verificationRequired()) {
          <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="field">
              <label class="field-label" for="email">Email</label>
              <input
                id="email"
                class="input"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="you@example.com"
                [attr.aria-invalid]="emailInvalid()"
                [attr.aria-describedby]="emailInvalid() ? 'email-error' : null"
              />
              @if (emailInvalid()) {
                <p class="error-text" id="email-error" role="alert">Enter a valid email address.</p>
              }
            </div>

            <div class="field">
              <label class="field-label" for="password">Password</label>
              <input
                id="password"
                class="input"
                type="password"
                formControlName="password"
                autocomplete="current-password"
                placeholder="••••••••"
                [attr.aria-invalid]="passwordInvalid()"
                [attr.aria-describedby]="passwordInvalid() ? 'password-error' : null"
              />
              @if (passwordInvalid()) {
                <p class="error-text" id="password-error" role="alert">Password is required.</p>
              }
            </div>

            <button class="btn submit" type="submit" [disabled]="form.invalid || loading()">
              {{ loading() ? 'Signing in…' : 'Sign in' }}
            </button>
          </form>

          @if (registerAgainEmail()) {
            <p class="switch">
              Didn’t finish registering?
              <a
                routerLink="/register"
                [queryParams]="{
                  email: registerAgainEmail(),
                  returnUrl: safeReturnUrl,
                }"
                >Register again with {{ registerAgainEmail() }}</a
              >
            </p>
          }

          <p class="switch">
            New here?
            <a routerLink="/register" [queryParams]="{ returnUrl: safeReturnUrl }"
              >Create an account</a
            >
          </p>
        } @else {
          <p class="auth-subtitle">
            We sent a new verification code to {{ verificationEmail() }}. Enter it below to finish
            signing in.
          </p>

          <div class="auth-form">
            <app-email-otp
              [email]="verificationEmail()"
              purpose="REGISTRATION"
              [autoSend]="false"
              [alreadySent]="true"
              [resendAfterSeconds]="verificationResendAfterSeconds()"
              (verified)="completeVerification()"
              (expired)="restartRegistration($event)"
            />
          </div>

          <p class="switch">
            Need a different account?
            <a routerLink="/register" [queryParams]="{ returnUrl: safeReturnUrl }"
              >Create an account</a
            >
          </p>
        }
      </div>
    </main>
  `,
  styles: [
    `
      .auth-card--login {
        gap: var(--qc-space-5);
      }

      .auth-heading {
        display: flex;
        flex-direction: column;
        gap: var(--qc-space-2);
      }

      .auth-card--login .auth-form {
        margin-top: 0;
      }
    `,
  ],
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthStore);
  private readonly cart = inject(CartStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notify = inject(NotificationService);

  private readonly emailHint =
    this.route.snapshot.queryParamMap.get('email')?.trim().toLowerCase() ?? '';

  readonly loading = signal(false);
  readonly verificationRequired = signal(false);
  readonly verificationEmail = signal('');
  readonly verificationResendAfterSeconds = signal(60);
  readonly registerAgainEmail = signal(
    this.route.snapshot.queryParamMap.get('register') === '1' ? this.emailHint : '',
  );

  readonly form = this.fb.group({
    email: [this.emailHint, [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  readonly safeReturnUrl = this.safeUrl(this.route.snapshot.queryParamMap.get('returnUrl') ?? '/');

  emailInvalid(): boolean {
    const c = this.form.controls.email;
    return c.touched && c.invalid;
  }

  passwordInvalid(): boolean {
    const c = this.form.controls.password;
    return c.touched && c.invalid;
  }

  private safeUrl(url: string): string {
    return url.startsWith('/') && !url.startsWith('//') ? url : '/';
  }

  private cooldownSeconds(seconds: number): number {
    return typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
      ? Math.ceil(seconds)
      : 60;
  }

  async submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);

    try {
      const result = await this.auth.login({
        email: this.form.value.email!,
        password: this.form.value.password!,
      });

      if (isLoginVerificationRequired(result)) {
        this.verificationEmail.set(result.email);
        this.verificationResendAfterSeconds.set(this.cooldownSeconds(result.resendAfterSeconds));
        this.verificationRequired.set(true);
        return;
      }

      await this.completeSignIn();
    } catch {
      // interceptor surfaces error
    } finally {
      this.loading.set(false);
    }
  }

  async completeVerification(): Promise<void> {
    this.loading.set(true);

    try {
      const result = await this.auth.login({
        email: this.verificationEmail(),
        password: this.form.value.password!,
      });

      if (isLoginVerificationRequired(result)) {
        this.verificationEmail.set(result.email);
        this.verificationResendAfterSeconds.set(this.cooldownSeconds(result.resendAfterSeconds));
        return;
      }

      this.verificationRequired.set(false);
      await this.completeSignIn();
    } catch {
      this.notify.showError('Email verified, but we could not sign you in. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  async restartRegistration(email: string): Promise<void> {
    this.verificationRequired.set(false);
    this.verificationEmail.set('');
    this.registerAgainEmail.set(email.trim().toLowerCase());

    await this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        email: this.registerAgainEmail(),
        register: '1',
        returnUrl: this.safeReturnUrl,
      },
      queryParamsHandling: 'merge',
    });
  }

  private async completeSignIn(): Promise<void> {
    await this.cart.mergeGuestIntoServer();
    this.notify.showSuccess('Signed in successfully');
    await this.router.navigateByUrl(this.safeReturnUrl);
  }
}
