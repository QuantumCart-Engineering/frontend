import {
  ChangeDetectorRef,
  Component,
  computed,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { AuthStore } from '../../../core/services/auth-store';
import { NotificationService } from '../../../core/services/notification.service';
import { extractErrorCode } from '../../../core/models/api';
import type { EmailOtpPurpose } from '../../../core/models/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-email-otp',
  standalone: true,
  template: `
    <div class="otp-panel">
      <div class="otp-head">
        <div>
          <p class="otp-label">Email verification</p>
          <p class="otp-email">{{ email || 'Enter your email address' }}</p>
        </div>
        @if (showOtpForm()) {
          <span class="badge badge-primary">Code sent</span>
        }
      </div>

      @if (editable) {
        <label class="otp-field">
          <span>New email address</span>
          <input
            class="input"
            type="email"
            autocomplete="email"
            [value]="email"
            [disabled]="sending() || verifying()"
            (input)="updateEmail($event)"
          />
        </label>
      } @else {
        <p class="otp-copy">We’ll send a 6-digit code to this address. It expires in 5 minutes.</p>
      }

      <div class="otp-actions">
        <button
          class="btn btn-inline"
          type="button"
          [disabled]="!isValidEmail() || sending() || cooldown() > 0"
          (click)="send()"
        >
          {{ sendLabel() }}
        </button>
      </div>

      @if (showOtpForm()) {
        <label class="otp-field">
          <span>Enter the 6-digit code</span>
          <input
            class="input"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            placeholder="000000"
            [value]="code()"
            [disabled]="verifying()"
            (input)="updateCode($event)"
            (keydown.enter)="verify()"
          />
        </label>

        <div class="otp-actions">
          <button class="btn btn-inline" type="button" [disabled]="!canVerify()" (click)="verify()">
            {{ verifying() ? 'Verifying…' : 'Verify code' }}
          </button>
        </div>
      }

      @if (message()) {
        <p class="otp-message">{{ message() }}</p>
      }
      @if (error()) {
        <p class="otp-error" role="alert">{{ error() }}</p>
      }
    </div>
  `,
  styles: [
    `
      .otp-panel {
        display: flex;
        flex-direction: column;
        gap: var(--qc-space-4);
        padding: var(--qc-space-5);
        border: 1px solid var(--qc-border);
        border-radius: var(--qc-radius-sm);
        background: var(--qc-panel);
      }
      .otp-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--qc-space-3);
      }
      .otp-label {
        color: var(--qc-text-muted);
        font-size: 0.8rem;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .otp-email {
        font-weight: 700;
        overflow-wrap: anywhere;
      }
      .otp-copy {
        color: var(--qc-text-muted);
        font-size: 0.9rem;
      }
      .otp-field {
        display: flex;
        flex-direction: column;
        gap: var(--qc-space-2);
        font-weight: 600;
      }
      .otp-actions {
        display: flex;
        flex-wrap: wrap;
        gap: var(--qc-space-3);
      }
      .otp-message {
        color: var(--qc-text-muted);
        font-size: 0.9rem;
      }
      .otp-error {
        color: var(--qc-danger, #d14343);
        font-size: 0.9rem;
      }
    `,
  ],
})
export class EmailOtp implements OnInit, OnChanges, OnDestroy {
  private readonly auth = inject(AuthStore);
  private readonly notify = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);

  @Input({ required: true }) purpose!: EmailOtpPurpose;
  @Input() email = '';
  @Input() editable = false;
  @Input() autoSend = false;
  @Input() alreadySent = false;
  @Input() resendAfterSeconds = 0;
  @Input() sendLabelText = 'Send verification code';

  @Output() readonly verified = new EventEmitter<string>();
  @Output() readonly expired = new EventEmitter<string>();

  readonly code = signal('');
  readonly otpSent = signal(false);
  readonly sending = signal(false);
  readonly verifying = signal(false);
  readonly cooldown = signal(0);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly showOtpForm = computed(() => this.otpSent());
  readonly canVerify = computed(
    () => this.otpSent() && this.code().length === 6 && !this.verifying(),
  );

  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    if (!this.alreadySent && this.autoSend) {
      void this.send();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.alreadySent && (changes['alreadySent'] || changes['resendAfterSeconds'])) {
      this.markCodeSent(this.resendAfterSeconds);
    }
  }

  ngOnDestroy(): void {
    this.stopCooldown();
  }

  sendLabel(): string {
    if (this.sending()) {
      return 'Sending…';
    }
    if (this.cooldown() > 0) {
      return `Resend in ${this.cooldown()}s`;
    }
    return this.otpSent() ? 'Resend code' : this.sendLabelText;
  }

  isValidEmail(): boolean {
    return EMAIL_REGEX.test(this.email.trim());
  }

  updateEmail(event: Event): void {
    this.email = (event.target as HTMLInputElement).value;
    this.resetCode();
  }

  updateCode(event: Event): void {
    this.code.set((event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6));
  }

  async send(): Promise<void> {
    const email = this.email.trim().toLowerCase();

    if (!EMAIL_REGEX.test(email) || this.sending() || this.cooldown() > 0) {
      return;
    }

    this.email = email;
    this.sending.set(true);
    this.error.set(null);
    this.message.set(null);

    try {
      const result =
        this.purpose === 'REGISTRATION'
          ? await this.auth.requestRegistrationEmailOtp(email)
          : await this.auth.requestEmailChangeOtp(email);

      const resendAfterSeconds =
        typeof result?.resendAfterSeconds === 'number' && Number.isFinite(result.resendAfterSeconds)
          ? result.resendAfterSeconds
          : 60;

      this.markCodeSent(resendAfterSeconds);
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.sending.set(false);
      this.cdr.markForCheck();
    }
  }

  async verify(): Promise<void> {
    if (this.code().length !== 6 || this.verifying()) {
      return;
    }

    const email = this.email.trim().toLowerCase();

    this.verifying.set(true);
    this.error.set(null);

    try {
      const result =
        this.purpose === 'REGISTRATION'
          ? await this.auth.verifyRegistrationEmailOtp(email, this.code())
          : await this.auth.verifyEmailChangeOtp(email, this.code());

      const successMessage =
        this.purpose === 'REGISTRATION' ? 'Email verified.' : 'Email address updated.';

      this.notify.showSuccess(
        this.purpose === 'REGISTRATION' ? 'Email verified' : 'Email address updated',
      );
      this.verified.emit(result.email);
      this.resetCode();
      this.message.set(successMessage);
    } catch (error) {
      this.error.set(this.errorMessage(error));
      if (extractErrorCode(error) === 'EMAIL_OTP_EXPIRED') {
        this.expired.emit(email);
      }
    } finally {
      this.verifying.set(false);
      this.cdr.markForCheck();
    }
  }

  private markCodeSent(seconds: number): void {
    const cooldownSeconds =
      typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
        ? Math.ceil(seconds)
        : 60;

    this.otpSent.set(true);
    this.message.set('Verification code sent. Check your inbox.');
    this.startCooldown(cooldownSeconds);
    this.cdr.markForCheck();
  }

  private resetCode(): void {
    this.code.set('');
    this.otpSent.set(false);
    this.message.set(null);
    this.error.set(null);
    this.stopCooldown();
    this.cooldown.set(0);
  }

  private startCooldown(seconds: number): void {
    this.stopCooldown();
    this.cooldown.set(Math.max(0, Math.ceil(seconds)));

    this.timer = setInterval(() => {
      const next = this.cooldown() - 1;
      if (next <= 0) {
        this.stopCooldown();
        this.cooldown.set(0);
        return;
      }
      this.cooldown.set(next);
    }, 1000);
  }

  private stopCooldown(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private errorMessage(error: unknown): string {
    const body = (error as { error?: { message?: string; error?: { message?: string } } })?.error;
    return (
      body?.error?.message ||
      body?.message ||
      (error as Error)?.message ||
      'We could not process the verification code. Please try again.'
    );
  }
}
