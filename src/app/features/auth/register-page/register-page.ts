import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../core/services/auth-store';
import { CartStore } from '../../../core/services/cart-store';
import { NotificationService } from '../../../core/services/notification.service';
import { INDIAN_MOBILE_REGEX, normalizeMobile } from '../../../core/utils/mobile';
import { EmailOtp } from '../../../shared/components/email-otp/email-otp';

const indianMobileValidator = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }
  return INDIAN_MOBILE_REGEX.test(normalizeMobile(value)) ? null : { indianMobile: true };
};

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, EmailOtp],
  template: `
    <main class="auth">
      <div class="auth-card wide surface-strong fade-in register-card">
        <header class="auth-header">
          <p class="auth-kicker"><span class="auth-kicker-dot" aria-hidden="true"></span>Get started</p>
          <h1 class="auth-title">Create your account</h1>
          <p class="auth-subtitle">Join QuantumCart to shop, track orders and save addresses.</p>
        </header>

        @if (registrationCreated()) {
          <div class="auth-form verify-block">
            <p class="auth-kicker auth-kicker--muted"><span class="auth-kicker-dot" aria-hidden="true"></span>One last step</p>
            <h2 class="auth-title verify-title">Verify your email</h2>
            <p class="auth-subtitle verify-subtitle">
              Your account is ready. Verify {{ otpEmail() }} to finish creating your account.
            </p>
            <app-email-otp
              [email]="otpEmail()"
              purpose="REGISTRATION"
              [autoSend]="true"
              (verified)="completeRegistration($event)"
              (expired)="restartRegistration($event)"
            />
          </div>
        }

        @if (!registrationCreated()) {
          <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="form-row">
              <div class="field">
                <label class="field-label" for="firstName">First name</label>
                <input
                  id="firstName"
                  class="input"
                  type="text"
                  formControlName="firstName"
                  autocomplete="given-name"
                  [attr.aria-invalid]="invalid('firstName')"
                  [attr.aria-describedby]="invalid('firstName') ? 'firstName-error' : null"
                />
                @if (invalid('firstName')) {
                  <p class="error-text" id="firstName-error" role="alert">
                    First name is required.
                  </p>
                }
              </div>
              <div class="field">
                <label class="field-label" for="lastName">Last name</label>
                <input
                  id="lastName"
                  class="input"
                  type="text"
                  formControlName="lastName"
                  autocomplete="family-name"
                  [attr.aria-invalid]="invalid('lastName')"
                  [attr.aria-describedby]="invalid('lastName') ? 'lastName-error' : null"
                />
                @if (invalid('lastName')) {
                  <p class="error-text" id="lastName-error" role="alert">Last name is required.</p>
                }
              </div>
            </div>

            <div class="field">
              <label class="field-label" for="email">Email</label>
              <input
                id="email"
                class="input"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="you@example.com"
                [attr.aria-invalid]="invalid('email')"
                [attr.aria-describedby]="invalid('email') ? 'email-error' : null"
              />
              @if (invalid('email')) {
                <p class="error-text" id="email-error" role="alert">Enter a valid email address.</p>
              }
            </div>

            <div class="field">
              <label class="field-label" for="phone">Phone (optional)</label>
              <input
                id="phone"
                class="input"
                type="tel"
                formControlName="phone"
                autocomplete="tel"
                placeholder="+91 98765 43210"
                [attr.aria-invalid]="invalid('phone')"
                [attr.aria-describedby]="invalid('phone') ? 'phone-error' : null"
              />
              @if (invalid('phone')) {
                <p class="error-text" id="phone-error" role="alert">
                  Enter a valid 10-digit Indian mobile number, or leave this blank.
                </p>
              }
            </div>

            <div class="field">
              <label class="field-label" for="password">Password</label>
              <input
                id="password"
                class="input"
                type="password"
                formControlName="password"
                autocomplete="new-password"
                [attr.aria-invalid]="invalid('password')"
                [attr.aria-describedby]="invalid('password') ? 'password-error' : 'password-hint'"
              />
              @if (invalid('password')) {
                <p class="error-text" id="password-error" role="alert">
                  Use at least 8 characters.
                </p>
              } @else {
                <p class="field-hint" id="password-hint">At least 8 characters.</p>
              }
            </div>

            <button class="btn submit" type="submit" [disabled]="form.invalid || loading()">
              {{ loading() ? 'Creating account…' : 'Create account' }}
            </button>
          </form>

          <p class="switch">
            Already have an account?
            <a routerLink="/login" [queryParams]="{ returnUrl: safeReturnUrl }">Sign in</a>
          </p>
        }
      </div>
    </main>
  `,
  styles: [
    `
      .register-card {
        gap: var(--qc-space-6);
        padding: clamp(1.5rem, 4vw, 2.75rem);
        border: 1px solid var(--qc-border);
        box-shadow: var(--qc-shadow-md);
      }

      .auth-header {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: var(--qc-space-3);
        padding-bottom: var(--qc-space-5);
        border-bottom: 1px solid var(--qc-border);
      }

      .auth-kicker {
        margin: 0;
        display: inline-flex;
        align-items: center;
        gap: var(--qc-space-2);
        padding: 0.45rem 0.95rem;
        border-radius: 999px;
        border: 1px solid var(--qc-primary-border);
        background: linear-gradient(180deg, var(--qc-surface), var(--qc-primary-soft));
        color: var(--qc-primary-700);
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        line-height: 1;
      }

      .auth-kicker-dot {
        width: 0.4rem;
        height: 0.4rem;
        border-radius: 999px;
        background: var(--qc-primary);
        box-shadow: 0 0 0 3px rgba(47, 111, 109, 0.12);
        flex-shrink: 0;
      }

      .auth-kicker--muted {
        align-self: flex-start;
      }

      .register-card .auth-title {
        margin: 0;
        letter-spacing: -0.02em;
        line-height: 1.15;
      }

      .register-card .auth-subtitle {
        margin: 0;
        max-width: 30rem;
        line-height: 1.7;
      }

      .register-card .auth-form {
        margin-top: 0;
        gap: var(--qc-space-5);
      }

      .register-card .auth-form .submit {
        margin-top: var(--qc-space-3);
        min-height: 3rem;
      }

      .register-card .switch {
        margin: 0;
        padding-top: var(--qc-space-4);
        border-top: 1px solid var(--qc-border);
      }

      .verify-block {
        gap: var(--qc-space-3);
      }

      .verify-title {
        font-size: clamp(1.35rem, 3.5vw, 1.75rem);
      }

      .verify-subtitle {
        max-width: none;
      }

      @media (max-width: 640px) {
        .register-card {
          gap: var(--qc-space-5);
        }

        .auth-header {
          align-items: flex-start;
          text-align: left;
        }

        .register-card .auth-subtitle {
          max-width: none;
        }
      }
    `,
  ],
})
export class RegisterPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthStore);
  private readonly cart = inject(CartStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notify = inject(NotificationService);

  readonly loading = signal(false);
  readonly registrationCreated = signal(false);
  readonly otpEmail = signal('');
  private readonly pendingPassword = signal('');
  private readonly emailHint =
    this.route.snapshot.queryParamMap.get('email')?.trim().toLowerCase() ?? '';

  readonly form = this.fb.group({
    firstName: ['', [Validators.required]],
    lastName: ['', [Validators.required]],
    email: [this.emailHint, [Validators.required, Validators.email]],
    phone: ['', [indianMobileValidator]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  readonly safeReturnUrl = this.safeUrl(this.route.snapshot.queryParamMap.get('returnUrl') ?? '/');

  invalid(name: 'firstName' | 'lastName' | 'email' | 'phone' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }

  private safeUrl(url: string): string {
    return url.startsWith('/') && !url.startsWith('//') ? url : '/';
  }

  async submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    try {
      const email = this.form.value.email!.trim().toLowerCase();
      const phoneValue = this.form.value.phone?.trim() ?? '';
      const phone = phoneValue ? normalizeMobile(phoneValue) : null;
      await this.auth.register({
        firstName: this.form.value.firstName!.trim(),
        lastName: this.form.value.lastName!.trim(),
        email,
        phone,
        password: this.form.value.password!,
      });
      this.pendingPassword.set(this.form.value.password!);
      this.otpEmail.set(email);
      this.registrationCreated.set(true);
    } catch {
      // interceptor surfaces error
    } finally {
      this.loading.set(false);
    }
  }

  async restartRegistration(email: string): Promise<void> {
    await this.router.navigate(['/login'], {
      queryParams: {
        email: email.trim().toLowerCase(),
        register: '1',
        returnUrl: this.safeReturnUrl,
      },
    });
  }

  async completeRegistration(email: string): Promise<void> {
    this.otpEmail.set(email);
    this.loading.set(true);
    try {
      await this.auth.login({ email, password: this.pendingPassword() });
      await this.auth.loadProfile().catch(() => undefined);
      await this.cart.mergeGuestIntoServer().catch(() => undefined);
      this.notify.showSuccess('Account created — welcome to QuantumCart');
      await this.router.navigateByUrl(this.safeReturnUrl);
    } catch {
      this.notify.showError('Email verified, but we could not sign you in. Please log in.');
    } finally {
      this.loading.set(false);
    }
  }
}
