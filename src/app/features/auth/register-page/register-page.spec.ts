import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { AuthStore } from '../../../core/services/auth-store';
import { CartStore } from '../../../core/services/cart-store';
import { NotificationService } from '../../../core/services/notification.service';
import { RegisterPage } from './register-page';

const queryParams: Record<string, string> = {};

const activatedRouteStub = {
  snapshot: {
    queryParamMap: {
      get: (key: string) => queryParams[key] ?? null,
    },
  },
};

describe('RegisterPage', () => {
  const register = vi.fn();
  const login = vi.fn();
  const loadProfile = vi.fn();
  const mergeGuestIntoServer = vi.fn();
  const showSuccess = vi.fn();
  const showError = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(queryParams)) {
      delete queryParams[key];
    }
    register.mockResolvedValue({
      id: 'u1',
      email: 'asha@example.com',
      phone: '9876543210',
      firstName: 'Asha',
      lastName: 'Rao',
      verificationRequired: true,
    });
    login.mockResolvedValue(undefined);
    loadProfile.mockResolvedValue(null);
    mergeGuestIntoServer.mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: activatedRouteStub },
        {
          provide: AuthStore,
          useValue: {
            register,
            login,
            loadProfile,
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

  it('creates the account with a normalized mobile and enters email verification', async () => {
    const fixture = TestBed.createComponent(RegisterPage);
    const component = fixture.componentInstance;

    component.form.setValue({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'Asha@Example.com',
      phone: '+91 98765 43210',
      password: 'Password@123',
    });

    await component.submit();

    expect(register).toHaveBeenCalledWith({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha@example.com',
      phone: '9876543210',
      password: 'Password@123',
    });
    expect(component.registrationCreated()).toBe(true);
    expect(component.otpEmail()).toBe('asha@example.com');
    expect(login).not.toHaveBeenCalled();
  });

  it('allows registration without a mobile number', async () => {
    const fixture = TestBed.createComponent(RegisterPage);
    const component = fixture.componentInstance;

    component.form.setValue({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha@example.com',
      phone: '',
      password: 'Password@123',
    });

    await component.submit();

    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: null,
      }),
    );
  });

  it('logs in and merges the guest cart after email verification', async () => {
    const fixture = TestBed.createComponent(RegisterPage);
    const component = fixture.componentInstance;

    component.form.setValue({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha@example.com',
      phone: '',
      password: 'Password@123',
    });
    await component.submit();
    await component.completeRegistration('asha@example.com');

    expect(login).toHaveBeenCalledWith({
      email: 'asha@example.com',
      password: 'Password@123',
    });
    expect(loadProfile).toHaveBeenCalled();
    expect(mergeGuestIntoServer).toHaveBeenCalled();
    expect(showSuccess).toHaveBeenCalledWith('Account created — welcome to QuantumCart');
  });

  it('prefills the email when restarting registration from login', () => {
    queryParams['email'] = 'Ada@Example.com';

    const fixture = TestBed.createComponent(RegisterPage);

    expect(fixture.componentInstance.form.controls.email.value).toBe('ada@example.com');
  });

  it('redirects to login with the same email when the registration OTP expires', async () => {
    const fixture = TestBed.createComponent(RegisterPage);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    await fixture.componentInstance.restartRegistration('Ada@Example.com');

    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: {
        email: 'ada@example.com',
        register: '1',
        returnUrl: '/',
      },
    });
  });
});
