import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { AuthStore } from '../../../core/services/auth-store';
import { CartStore } from '../../../core/services/cart-store';
import { NotificationService } from '../../../core/services/notification.service';
import { EmailOtp } from '../../../shared/components/email-otp/email-otp';
import { LoginPage } from './login-page';

const queryParams: Record<string, string> = {};

const activatedRouteStub = {
  snapshot: {
    queryParamMap: {
      get: (key: string) => queryParams[key] ?? null,
    },
  },
};

describe('LoginPage', () => {
  const login = vi.fn();
  const requestRegistrationEmailOtp = vi.fn();
  const verifyRegistrationEmailOtp = vi.fn();
  const mergeGuestIntoServer = vi.fn();
  const showSuccess = vi.fn();
  const showError = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(queryParams)) {
      delete queryParams[key];
    }

    queryParams['returnUrl'] = '/cart';

    mergeGuestIntoServer.mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: activatedRouteStub },
        {
          provide: AuthStore,
          useValue: {
            login,
            requestRegistrationEmailOtp,
            verifyRegistrationEmailOtp,
          },
        },
        {
          provide: CartStore,
          useValue: { mergeGuestIntoServer },
        },
        {
          provide: NotificationService,
          useValue: { showSuccess, showError },
        },
      ],
    });
  });

  it('prefills the email and offers registration again from the query string', () => {
    queryParams['email'] = 'Ada@Example.com';
    queryParams['register'] = '1';

    const fixture = TestBed.createComponent(LoginPage);
    const component = fixture.componentInstance;

    expect(component.form.controls.email.value).toBe('ada@example.com');
    expect(component.registerAgainEmail()).toBe('ada@example.com');
  });

  it('shows the OTP screen without signing in when login requires verification', async () => {
    login.mockResolvedValueOnce({
      verificationRequired: true,
      email: 'ada@example.com',
      purpose: 'REGISTRATION',
      expiresInSeconds: 300,
      resendAfterSeconds: 60,
    });

    const fixture = TestBed.createComponent(LoginPage);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.form.setValue({
      email: 'ada@example.com',
      password: 'Password@123',
    });
    await component.submit();

    expect(component.verificationRequired()).toBe(true);
    expect(component.verificationEmail()).toBe('ada@example.com');
    expect(mergeGuestIntoServer).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(showSuccess).not.toHaveBeenCalled();
  });

  it('shows the already-sent OTP form and countdown when login requires verification', async () => {
    login.mockResolvedValueOnce({
      verificationRequired: true,
      email: 'ada@example.com',
      purpose: 'REGISTRATION',
      expiresInSeconds: 300,
      resendAfterSeconds: 45,
    });

    const fixture = TestBed.createComponent(LoginPage);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.form.setValue({
      email: 'ada@example.com',
      password: 'Password@123',
    });
    await component.submit();
    fixture.detectChanges();

    const otp = fixture.debugElement.query(By.directive(EmailOtp)).componentInstance as EmailOtp;
    const element = fixture.nativeElement as HTMLElement;

    expect(component.verificationRequired()).toBe(true);
    expect(component.verificationResendAfterSeconds()).toBe(45);
    expect(otp.otpSent()).toBe(true);
    expect(otp.cooldown()).toBe(45);
    expect(requestRegistrationEmailOtp).not.toHaveBeenCalled();
    expect(element.querySelector('input[inputmode="numeric"]')).not.toBeNull();
    expect(element.textContent).toContain('Verify code');
    expect(element.textContent).toContain('Resend in 45s');
    expect(mergeGuestIntoServer).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();

    fixture.destroy();
  });

  it('reapplies the countdown if re-login still requires verification', async () => {
    login
      .mockResolvedValueOnce({
        verificationRequired: true,
        email: 'ada@example.com',
        purpose: 'REGISTRATION',
        expiresInSeconds: 300,
        resendAfterSeconds: 45,
      })
      .mockResolvedValueOnce({
        verificationRequired: true,
        email: 'ada@example.com',
        purpose: 'REGISTRATION',
        expiresInSeconds: 300,
        resendAfterSeconds: 30,
      });

    const fixture = TestBed.createComponent(LoginPage);
    const component = fixture.componentInstance;

    component.form.setValue({
      email: 'ada@example.com',
      password: 'Password@123',
    });
    await component.submit();
    fixture.detectChanges();

    const otp = fixture.debugElement.query(By.directive(EmailOtp)).componentInstance as EmailOtp;
    otp.code.set('123456');
    otp.cooldown.set(0);

    await component.completeVerification();
    fixture.detectChanges();

    expect(component.verificationRequired()).toBe(true);
    expect(component.verificationResendAfterSeconds()).toBe(30);
    expect(otp.otpSent()).toBe(true);
    expect(otp.cooldown()).toBe(30);
    expect(requestRegistrationEmailOtp).not.toHaveBeenCalled();

    fixture.destroy();
  });

  it('reuses the entered credentials to sign in after OTP verification', async () => {
    login
      .mockResolvedValueOnce({
        verificationRequired: true,
        email: 'ada@example.com',
        purpose: 'REGISTRATION',
        expiresInSeconds: 300,
        resendAfterSeconds: 60,
      })
      .mockResolvedValueOnce({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: {
          id: 'u1',
          email: 'ada@example.com',
          phone: null,
          firstName: 'Ada',
          lastName: 'Lovelace',
        },
      });

    const fixture = TestBed.createComponent(LoginPage);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.form.setValue({
      email: 'ada@example.com',
      password: 'Password@123',
    });
    await component.submit();
    await component.completeVerification();

    expect(login).toHaveBeenCalledTimes(2);
    expect(login).toHaveBeenNthCalledWith(1, {
      email: 'ada@example.com',
      password: 'Password@123',
    });
    expect(login).toHaveBeenNthCalledWith(2, {
      email: 'ada@example.com',
      password: 'Password@123',
    });
    expect(mergeGuestIntoServer).toHaveBeenCalled();
    expect(navigateByUrl).toHaveBeenCalledWith('/cart');
    expect(showSuccess).toHaveBeenCalledWith('Signed in successfully');
  });

  it('returns to registration with the same email when the OTP expires', async () => {
    const fixture = TestBed.createComponent(LoginPage);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    await component.restartRegistration('Ada@Example.com');

    expect(component.registerAgainEmail()).toBe('ada@example.com');
    expect(navigate).toHaveBeenCalledWith([], {
      relativeTo: activatedRouteStub,
      queryParams: {
        email: 'ada@example.com',
        register: '1',
        returnUrl: '/cart',
      },
      queryParamsHandling: 'merge',
    });
  });
});
