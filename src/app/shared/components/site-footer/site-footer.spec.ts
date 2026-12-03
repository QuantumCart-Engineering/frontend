import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import { SiteFooter } from './site-footer';

@Component({
  template: '<app-site-footer /><app-confirm-dialog />',
  standalone: true,
  imports: [SiteFooter, ConfirmDialog],
})
class FooterHarness {}

const ACCESS_KEY = 'qc_access_token';
const USER_KEY = 'qc_user';

const seedSession = () => {
  localStorage.setItem(ACCESS_KEY, 'token');
  localStorage.setItem(
    USER_KEY,
    JSON.stringify({
      id: 'u1',
      email: 'customer@example.com',
      firstName: 'Ada',
      lastName: 'Lovelace',
    }),
  );
};

const dialogButtons = (element: HTMLElement) =>
  Array.from(element.querySelectorAll('[role="alertdialog"] button')) as HTMLButtonElement[];

describe('SiteFooter', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [FooterHarness],
      providers: [provideRouter([{ path: '', component: FooterHarness }]), provideHttpClient()],
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('shows sign-in and account creation to visitors without protected links', async () => {
    const fixture = TestBed.createComponent(FooterHarness);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('a[href="/login"]')).toBeTruthy();
    expect(element.querySelector('a[href="/register"]')).toBeTruthy();
    expect(element.querySelector('a[href="/account"]')).toBeNull();
    expect(element.querySelector('a[href="/orders"]')).toBeNull();
    expect(element.querySelector('.footer-link')).toBeNull();
  });

  it('shows account, orders and logout to signed-in customers', async () => {
    seedSession();
    const fixture = TestBed.createComponent(FooterHarness);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('a[href="/account"]')).toBeTruthy();
    expect(element.querySelector('a[href="/orders"]')).toBeTruthy();
    expect(element.querySelector('.footer-link')?.textContent).toContain('Logout');
    expect(element.querySelector('a[href="/login"]')).toBeNull();
    expect(element.querySelector('a[href="/register"]')).toBeNull();
  });

  it('renders the stored session correctly on the first change detection', () => {
    seedSession();
    const fixture = TestBed.createComponent(FooterHarness);

    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('a[href="/login"]')).toBeNull();
    expect(element.querySelector('a[href="/account"]')).toBeTruthy();
    expect(element.querySelector('a[href="/orders"]')).toBeTruthy();
  });

  it('opens the confirmation modal and keeps the session on cancel', async () => {
    seedSession();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(FooterHarness);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    (element.querySelector('.footer-link') as HTMLButtonElement).click();
    fixture.detectChanges();

    const dialog = element.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('Sign out');
    expect(dialogButtons(element).map((button) => button.textContent?.trim())).toEqual([
      'Cancel',
      'Sign out',
    ]);

    dialogButtons(element)
      .find((button) => button.textContent?.trim() === 'Cancel')!
      .click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
    expect(localStorage.getItem(ACCESS_KEY)).toBe('token');
    expect(localStorage.getItem(USER_KEY)).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('clears the session and opens login after confirmation', async () => {
    seedSession();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(FooterHarness);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    (element.querySelector('.footer-link') as HTMLButtonElement).click();
    fixture.detectChanges();

    dialogButtons(element)
      .find((button) => button.textContent?.trim() === 'Sign out')!
      .click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
    expect(localStorage.getItem(ACCESS_KEY)).toBeNull();
    expect(localStorage.getItem(USER_KEY)).toBeNull();
    expect(element.querySelector('a[href="/login"]')).toBeTruthy();
    expect(element.querySelector('a[href="/account"]')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
