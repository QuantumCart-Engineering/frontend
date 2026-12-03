import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EmailOtp } from './email-otp';
import { API_BASE_URL } from '../../../core/config/app-config';
import { AuthStore } from '../../../core/services/auth-store';
import { NotificationService } from '../../../core/services/notification.service';

describe('EmailOtp', () => {
  const requestRegistrationEmailOtp = vi.fn();
  const verifyRegistrationEmailOtp = vi.fn();
  const requestEmailChangeOtp = vi.fn();
  const verifyEmailChangeOtp = vi.fn();
  const showSuccess = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    requestRegistrationEmailOtp.mockResolvedValue({
      email: 'ada@example.com',
      purpose: 'REGISTRATION',
      expiresInSeconds: 300,
      resendAfterSeconds: 60,
    });
    verifyRegistrationEmailOtp.mockResolvedValue({
      email: 'ada@example.com',
      emailVerified: true,
      purpose: 'REGISTRATION',
    });
    requestEmailChangeOtp.mockResolvedValue({
      email: 'new@example.com',
      purpose: 'EMAIL_CHANGE',
      expiresInSeconds: 300,
      resendAfterSeconds: 60,
    });
    verifyEmailChangeOtp.mockResolvedValue({
      email: 'new@example.com',
      emailVerified: true,
      purpose: 'EMAIL_CHANGE',
    });

    TestBed.configureTestingModule({
      imports: [EmailOtp],
      providers: [
        {
          provide: AuthStore,
          useValue: {
            requestRegistrationEmailOtp,
            verifyRegistrationEmailOtp,
            requestEmailChangeOtp,
            verifyEmailChangeOtp,
          },
        },
        {
          provide: NotificationService,
          useValue: { showSuccess, showError: vi.fn() },
        },
      ],
    });
  });

  it('automatically requests a registration code and starts the cooldown', async () => {
    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'Ada@Example.com');
    fixture.componentRef.setInput('autoSend', true);

    fixture.detectChanges();

    await vi.waitFor(() => {
      expect(requestRegistrationEmailOtp).toHaveBeenCalledWith('ada@example.com');
    });

    const component = fixture.componentInstance;
    expect(component.otpSent()).toBe(true);
    expect(component.cooldown()).toBe(60);

    fixture.destroy();
  });

  it('starts in the sent state when a code was already sent by login', () => {
    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'ada@example.com');
    fixture.componentRef.setInput('alreadySent', true);
    fixture.componentRef.setInput('resendAfterSeconds', 45);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    expect(component.otpSent()).toBe(true);
    expect(component.cooldown()).toBe(45);
    expect(requestRegistrationEmailOtp).not.toHaveBeenCalled();
    expect(element.querySelector('input[inputmode="numeric"]')).not.toBeNull();
    expect(element.textContent).toContain('Verify code');
    expect(element.textContent).toContain('Resend in 45s');

    fixture.destroy();
  });

  it('shows the OTP input and Verify button after a successful send', async () => {
    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'ada@example.com');
    fixture.detectChanges();

    const sendButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    sendButton.click();

    await vi.waitFor(() => {
      expect(requestRegistrationEmailOtp).toHaveBeenCalledWith('ada@example.com');
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.otpSent()).toBe(true);
    expect(fixture.nativeElement.querySelector('input[inputmode="numeric"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Verify code');

    fixture.destroy();
  });

  it('verifies the entered code through the existing verification API', async () => {
    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'ada@example.com');
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const verified = vi.fn();
    component.verified.subscribe(verified);

    await component.send();
    component.cooldown.set(0);
    fixture.detectChanges();

    const otpInput = fixture.nativeElement.querySelector(
      'input[inputmode="numeric"]',
    ) as HTMLInputElement;
    otpInput.value = '123456';
    otpInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const buttons = Array.from(element.querySelectorAll('button')) as HTMLButtonElement[];
    const verifyButton = buttons.find((button) => button.textContent?.includes('Verify code'))!;

    expect(verifyButton.disabled).toBe(false);

    verifyButton.click();

    await vi.waitFor(() => {
      expect(verifyRegistrationEmailOtp).toHaveBeenCalledWith('ada@example.com', '123456');
    });
    expect(verified).toHaveBeenCalledWith('ada@example.com');

    fixture.destroy();
  });

  it('resends a registration code through the same request endpoint', async () => {
    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'ada@example.com');

    const component = fixture.componentInstance;

    await component.send();
    component.cooldown.set(0);
    await component.send();

    expect(requestRegistrationEmailOtp).toHaveBeenCalledTimes(2);
    expect(requestRegistrationEmailOtp).toHaveBeenNthCalledWith(1, 'ada@example.com');
    expect(requestRegistrationEmailOtp).toHaveBeenNthCalledWith(2, 'ada@example.com');
    expect(component.otpSent()).toBe(true);

    fixture.destroy();
  });

  it('verifies a registration code and emits the verified email', async () => {
    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'ada@example.com');

    const component = fixture.componentInstance;
    const verified = vi.fn();
    component.verified.subscribe(verified);

    component.code.set('123456');
    await component.verify();

    expect(verifyRegistrationEmailOtp).toHaveBeenCalledWith('ada@example.com', '123456');
    expect(verified).toHaveBeenCalledWith('ada@example.com');
    expect(showSuccess).toHaveBeenCalledWith('Email verified');
    expect(component.message()).toBe('Email verified.');

    fixture.destroy();
  });

  it('requests and verifies an email change code', async () => {
    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'EMAIL_CHANGE');
    fixture.componentRef.setInput('email', 'new@example.com');
    fixture.componentRef.setInput('editable', true);

    const component = fixture.componentInstance;
    const verified = vi.fn();
    component.verified.subscribe(verified);

    await component.send();
    expect(requestEmailChangeOtp).toHaveBeenCalledWith('new@example.com');

    component.code.set('654321');
    await component.verify();

    expect(verifyEmailChangeOtp).toHaveBeenCalledWith('new@example.com', '654321');
    expect(verified).toHaveBeenCalledWith('new@example.com');
    expect(showSuccess).toHaveBeenCalledWith('Email address updated');

    fixture.destroy();
  });

  it('emits expired when verification reports an expired code', async () => {
    verifyRegistrationEmailOtp.mockRejectedValueOnce({
      error: {
        success: false,
        message: 'OTP has expired. Request a new code',
        code: 'EMAIL_OTP_EXPIRED',
      },
    });

    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'ada@example.com');

    const component = fixture.componentInstance;
    const expired = vi.fn();
    component.expired.subscribe(expired);

    component.code.set('123456');
    await component.verify();

    expect(expired).toHaveBeenCalledWith('ada@example.com');
    expect(component.error()).toBe('OTP has expired. Request a new code');

    fixture.destroy();
  });

  it('does not request a code for an invalid email address', async () => {
    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'not-an-email');

    await fixture.componentInstance.send();

    expect(requestRegistrationEmailOtp).not.toHaveBeenCalled();

    fixture.destroy();
  });

  it('surfaces request errors', async () => {
    requestRegistrationEmailOtp.mockRejectedValue({
      error: { message: 'Email provider unavailable' },
    });

    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'ada@example.com');

    await fixture.componentInstance.send();

    expect(fixture.componentInstance.error()).toBe('Email provider unavailable');

    fixture.destroy();
  });
});

describe('EmailOtp with AuthStore HTTP', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [EmailOtp],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://test' },
        {
          provide: NotificationService,
          useValue: { showSuccess: vi.fn(), showError: vi.fn() },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('renders the OTP form after a successful request response', async () => {
    const fixture = TestBed.createComponent(EmailOtp);
    fixture.componentRef.setInput('purpose', 'REGISTRATION');
    fixture.componentRef.setInput('email', 'ada@example.com');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const sendButton = element.querySelector('button')!;
    sendButton.click();

    const request = http.expectOne('http://test/api/v1/auth/email-otp/registration/request');
    expect(request.request.body).toEqual({ email: 'ada@example.com' });
    request.flush({
      success: true,
      message: 'Verification code sent successfully',
      data: {
        email: 'ada@example.com',
        purpose: 'REGISTRATION',
        expiresInSeconds: 300,
        resendAfterSeconds: 60,
      },
    });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.otpSent()).toBe(true);
    expect(element.querySelector('input[inputmode="numeric"]')).not.toBeNull();
    expect(element.textContent).toContain('Verify code');

    fixture.destroy();
  });
});
