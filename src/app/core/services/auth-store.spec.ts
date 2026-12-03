import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../config/app-config';
import { AuthStore } from './auth-store';

describe('AuthStore', () => {
  let store: AuthStore;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://test' },
      ],
    });
    store = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts unauthenticated', () => {
    expect(store.isAuthenticated()).toBe(false);
  });

  it('logs in, persists tokens and exposes the user', async () => {
    const promise = store.login({ email: 'a@b.com', password: 'secret' });

    const req = http.expectOne('http://test/api/v1/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush({
      success: true,
      message: 'ok',
      data: {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: { id: 'u1', email: 'a@b.com', phone: '123', firstName: 'Ada', lastName: 'Lovelace' },
      },
    });

    await promise;
    expect(store.isAuthenticated()).toBe(true);
    expect(store.accessToken()).toBe('access-token');
    expect(store.user()?.firstName).toBe('Ada');
    expect(localStorage.getItem('qc_access_token')).toBe('access-token');
  });

  it('returns a verification requirement without creating a session', async () => {
    const promise = store.login({ email: 'a@b.com', password: 'secret' });

    const req = http.expectOne('http://test/api/v1/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush({
      success: true,
      message: 'Verification required',
      data: {
        verificationRequired: true,
        email: 'a@b.com',
        purpose: 'REGISTRATION',
        expiresInSeconds: 300,
        resendAfterSeconds: 60,
      },
    });

    await expect(promise).resolves.toMatchObject({
      verificationRequired: true,
      email: 'a@b.com',
      purpose: 'REGISTRATION',
    });
    expect(store.isAuthenticated()).toBe(false);
    expect(store.accessToken()).toBeNull();
    expect(localStorage.getItem('qc_access_token')).toBeNull();
  });

  it('requests a registration email OTP', async () => {
    const promise = store.requestRegistrationEmailOtp('ada@example.com');

    const req = http.expectOne('http://test/api/v1/auth/email-otp/registration/request');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: 'ada@example.com',
    });
    req.flush({
      success: true,
      message: 'Verification code sent successfully',
      data: {
        email: 'ada@example.com',
        purpose: 'REGISTRATION',
        expiresInSeconds: 300,
        resendAfterSeconds: 60,
      },
    });

    await expect(promise).resolves.toMatchObject({
      email: 'ada@example.com',
      purpose: 'REGISTRATION',
    });
  });

  it('verifies a registration email OTP without creating a session', async () => {
    const promise = store.verifyRegistrationEmailOtp('ada@example.com', '123456');

    const req = http.expectOne('http://test/api/v1/auth/email-otp/registration/verify');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: 'ada@example.com',
      code: '123456',
    });
    req.flush({
      success: true,
      message: 'Email verified successfully',
      data: {
        email: 'ada@example.com',
        emailVerified: true,
        purpose: 'REGISTRATION',
      },
    });

    await expect(promise).resolves.toMatchObject({
      email: 'ada@example.com',
      emailVerified: true,
    });
    expect(store.isAuthenticated()).toBe(false);
  });

  it('requests a change email OTP', async () => {
    const promise = store.requestEmailChangeOtp('new@example.com');

    const req = http.expectOne('http://test/api/v1/auth/email-otp/change/request');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: 'new@example.com',
    });
    req.flush({
      success: true,
      message: 'Verification code sent successfully',
      data: {
        email: 'new@example.com',
        purpose: 'EMAIL_CHANGE',
        expiresInSeconds: 300,
        resendAfterSeconds: 60,
      },
    });

    await expect(promise).resolves.toMatchObject({
      email: 'new@example.com',
      purpose: 'EMAIL_CHANGE',
    });
  });

  it('verifies an email change and updates the cached user and profile', async () => {
    const loginPromise = store.login({ email: 'a@b.com', password: 'secret' });
    http.expectOne('http://test/api/v1/auth/login').flush({
      success: true,
      message: 'ok',
      data: {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: {
          id: 'u1',
          email: 'a@b.com',
          phone: '9876543210',
          firstName: 'Ada',
          lastName: 'Lovelace',
        },
      },
    });
    await loginPromise;

    const profilePromise = store.loadProfile();
    http.expectOne('http://test/api/v1/auth/me').flush({
      success: true,
      message: 'ok',
      data: {
        id: 'u1',
        email: 'a@b.com',
        phone: '9876543210',
        firstName: 'Ada',
        lastName: 'Lovelace',
        status: 'ACTIVE',
        emailVerified: true,
        phoneVerified: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    });
    await profilePromise;

    const promise = store.verifyEmailChangeOtp('new@example.com', '123456');

    const req = http.expectOne('http://test/api/v1/auth/email-otp/change/verify');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: 'new@example.com',
      code: '123456',
    });
    req.flush({
      success: true,
      message: 'Email updated successfully',
      data: {
        email: 'new@example.com',
        emailVerified: true,
        purpose: 'EMAIL_CHANGE',
      },
    });

    await expect(promise).resolves.toMatchObject({
      email: 'new@example.com',
      emailVerified: true,
    });
    expect(store.user()?.email).toBe('new@example.com');
    expect(store.profile()?.email).toBe('new@example.com');
    expect(store.profile()?.emailVerified).toBe(true);
    expect(JSON.parse(localStorage.getItem('qc_user')!)).toMatchObject({
      email: 'new@example.com',
    });
  });

  it('updates the cached user and profile names', async () => {
    const loginPromise = store.login({ email: 'a@b.com', password: 'secret' });
    http.expectOne('http://test/api/v1/auth/login').flush({
      success: true,
      message: 'ok',
      data: {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: {
          id: 'u1',
          email: 'a@b.com',
          phone: '9876543210',
          firstName: 'Ada',
          lastName: 'Lovelace',
        },
      },
    });
    await loginPromise;

    const promise = store.updateProfile({
      firstName: 'Augusta',
      lastName: 'King',
    });

    const req = http.expectOne('http://test/api/v1/auth/me');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      firstName: 'Augusta',
      lastName: 'King',
    });
    req.flush({
      success: true,
      message: 'Profile updated successfully',
      data: {
        id: 'u1',
        email: 'a@b.com',
        phone: '9876543210',
        firstName: 'Augusta',
        lastName: 'King',
        status: 'ACTIVE',
        emailVerified: true,
        phoneVerified: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
      },
    });

    await expect(promise).resolves.toMatchObject({
      firstName: 'Augusta',
      lastName: 'King',
    });
    expect(store.user()?.firstName).toBe('Augusta');
    expect(store.user()?.lastName).toBe('King');
    expect(store.profile()?.firstName).toBe('Augusta');
    expect(JSON.parse(localStorage.getItem('qc_user')!)).toMatchObject({
      firstName: 'Augusta',
      lastName: 'King',
    });
  });

  it('clears session on logout', async () => {
    const loginPromise = store.login({ email: 'a@b.com', password: 'secret' });
    http.expectOne('http://test/api/v1/auth/login').flush({
      success: true,
      message: 'ok',
      data: {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: { id: 'u1', email: 'a@b.com', phone: '123', firstName: 'Ada', lastName: 'Lovelace' },
      },
    });
    await loginPromise;

    store.logout();
    http.expectOne('http://test/api/v1/auth/logout').flush({ success: true, message: 'bye' });

    expect(store.isAuthenticated()).toBe(false);
    expect(store.accessToken()).toBeNull();
    expect(localStorage.getItem('qc_access_token')).toBeNull();
  });
});
