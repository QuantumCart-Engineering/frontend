import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import { SiteHeader } from './site-header';

@Component({
  template: '<app-site-header /><app-confirm-dialog />',
  standalone: true,
  imports: [SiteHeader, ConfirmDialog],
})
class HeaderHarness {}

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

describe('SiteHeader', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HeaderHarness],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('opens the confirmation modal and keeps the session on cancel', async () => {
    seedSession();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HeaderHarness);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    (element.querySelector('.header-auth') as HTMLButtonElement).click();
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
    const fixture = TestBed.createComponent(HeaderHarness);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    (element.querySelector('.header-auth') as HTMLButtonElement).click();
    fixture.detectChanges();

    dialogButtons(element)
      .find((button) => button.textContent?.trim() === 'Sign out')!
      .click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
    expect(localStorage.getItem(ACCESS_KEY)).toBeNull();
    expect(localStorage.getItem(USER_KEY)).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('uses the same confirmation flow from the mobile navigation logout button', async () => {
    seedSession();
    const fixture = TestBed.createComponent(HeaderHarness);
    fixture.detectChanges();
    const header = fixture.debugElement.query(By.directive(SiteHeader))
      .componentInstance as SiteHeader;
    header.toggleMobile();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const mobileLogout = Array.from(element.querySelectorAll('.mobile-nav button')).find((button) =>
      button.textContent?.includes('Logout'),
    ) as HTMLButtonElement;
    mobileLogout.click();
    fixture.detectChanges();

    const dialog = element.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('Sign out');
    expect(localStorage.getItem(ACCESS_KEY)).toBe('token');

    dialogButtons(element)
      .find((button) => button.textContent?.trim() === 'Cancel')!
      .click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
    expect(localStorage.getItem(ACCESS_KEY)).toBe('token');
  });
});
