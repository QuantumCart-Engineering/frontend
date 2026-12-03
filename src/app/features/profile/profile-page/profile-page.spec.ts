import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { AuthUser, AuthUserProfile } from '../../../core/models/auth';
import type { Address } from '../../../core/models/customer';
import { AuthStore } from '../../../core/services/auth-store';
import { CustomerStore } from '../../../core/services/customer-store';
import { NotificationService } from '../../../core/services/notification.service';
import { ProfilePage } from './profile-page';

const user: AuthUser = {
  id: 'u1',
  email: 'ada@example.com',
  phone: '9876543210',
  firstName: 'Ada',
  lastName: 'Lovelace',
};

const profile: AuthUserProfile = {
  id: 'u1',
  email: 'ada@example.com',
  phone: '9876543210',
  firstName: 'Ada',
  lastName: 'Lovelace',
  status: 'ACTIVE',
  emailVerified: true,
  phoneVerified: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const address: Address = {
  id: 'a1',
  customerId: 'c1',
  addressType: 'HOME',
  recipientName: 'Ada',
  addressLine1: '1 Lab St',
  addressLine2: null,
  city: 'London',
  state: 'ENG',
  postalCode: '12345',
  country: 'UK',
  phone: null,
  isDefault: false,
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('ProfilePage', () => {
  const userSignal = signal<AuthUser | null>(user);
  const profileSignal = signal<AuthUserProfile | null>(profile);
  const addressesSignal = signal<Address[]>([address]);
  const loadingSignal = signal(false);
  const errorSignal = signal<string | null>(null);

  const loadProfile = vi.fn();
  const updateProfile = vi.fn();
  const updateCustomer = vi.fn();
  const load = vi.fn();
  const addAddress = vi.fn();
  const updateAddress = vi.fn();
  const deleteAddress = vi.fn();
  const showSuccess = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    userSignal.set(user);
    profileSignal.set(profile);
    addressesSignal.set([address]);
    loadingSignal.set(false);
    errorSignal.set(null);
    loadProfile.mockResolvedValue(profile);
    updateProfile.mockImplementation(async (payload: Partial<AuthUserProfile>) => {
      const updated = { ...profileSignal()!, ...payload };
      profileSignal.set(updated);
      userSignal.set({
        ...userSignal()!,
        firstName: updated.firstName,
        lastName: updated.lastName,
        phone: updated.phone,
      });
      return updated;
    });
    updateCustomer.mockResolvedValue(undefined);
    addAddress.mockResolvedValue(undefined);
    updateAddress.mockResolvedValue(undefined);
    deleteAddress.mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        provideRouter([]),
        {
          provide: AuthStore,
          useValue: {
            user: userSignal.asReadonly(),
            profile: profileSignal.asReadonly(),
            loadProfile,
            updateProfile,
          },
        },
        {
          provide: CustomerStore,
          useValue: {
            addresses: addressesSignal.asReadonly(),
            loading: loadingSignal.asReadonly(),
            error: errorSignal.asReadonly(),
            load,
            updateCustomer,
            addAddress,
            updateAddress,
            deleteAddress,
          },
        },
        {
          provide: NotificationService,
          useValue: { showSuccess, showError: vi.fn() },
        },
      ],
    });
  });

  it('saves trimmed first and last names to identity and the customer profile', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.startNameEdit();
    component.nameForm.setValue({
      firstName: ' Augusta ',
      lastName: ' King ',
      phone: '9876543210',
    });

    await component.saveName();
    fixture.detectChanges();

    expect(updateProfile).toHaveBeenCalledWith({
      firstName: 'Augusta',
      lastName: 'King',
      phone: '9876543210',
    });
    expect(updateCustomer).toHaveBeenCalledWith({
      firstName: 'Augusta',
      lastName: 'King',
    });
    expect(component.editingName()).toBe(false);
    expect(showSuccess).toHaveBeenCalledWith('Profile updated');
    expect(fixture.nativeElement.textContent).toContain('Augusta King');

    fixture.destroy();
  });

  it('does not save blank names', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.startNameEdit();
    component.nameForm.setValue({
      firstName: '   ',
      lastName: 'King',
      phone: '9876543210',
    });

    await component.saveName();

    expect(component.nameForm.controls.firstName.touched).toBe(true);
    expect(updateProfile).not.toHaveBeenCalled();
    expect(updateCustomer).not.toHaveBeenCalled();

    fixture.destroy();
  });

  it('normalizes and updates the optional mobile number', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.startNameEdit();
    component.nameForm.setValue({
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone: '+91 91234 56789',
    });

    await component.saveName();

    expect(updateProfile).toHaveBeenCalledWith({
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone: '9123456789',
    });

    fixture.destroy();
  });

  it('clears the mobile number when the field is left blank', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.startNameEdit();
    component.nameForm.setValue({
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone: '',
    });

    await component.saveName();

    expect(updateProfile).toHaveBeenCalledWith({
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone: null,
    });

    fixture.destroy();
  });

  it('prefills and updates an existing address', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.editAddress(address);

    expect(component.showForm()).toBe(true);
    expect(component.editingAddressId()).toBe('a1');
    expect(component.form.value.recipientName).toBe('Ada');

    component.form.patchValue({ city: 'Manchester' });
    await component.saveAddress();

    expect(updateAddress).toHaveBeenCalledWith(
      'a1',
      expect.objectContaining({
        recipientName: 'Ada',
        city: 'Manchester',
        addressType: 'HOME',
      }),
    );
    expect(addAddress).not.toHaveBeenCalled();
    expect(component.showForm()).toBe(false);
    expect(showSuccess).toHaveBeenCalledWith('Address updated');

    fixture.destroy();
  });

  it('creates a new address', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.startAddAddress();
    component.form.setValue({
      addressType: 'WORK',
      recipientName: 'Grace Hopper',
      addressLine1: '2 Navy Way',
      addressLine2: '',
      city: 'Arlington',
      state: 'VA',
      postalCode: '22201',
      country: 'USA',
      phone: '9876543210',
      isDefault: true,
    });

    await component.saveAddress();

    expect(addAddress).toHaveBeenCalledWith(
      expect.objectContaining({
        addressType: 'WORK',
        recipientName: 'Grace Hopper',
        isDefault: true,
      }),
    );
    expect(updateAddress).not.toHaveBeenCalled();
    expect(showSuccess).toHaveBeenCalledWith('Address saved');

    fixture.destroy();
  });

  it('requires confirmation before removing an address', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.requestRemoveAddress(address);

    expect(component.pendingDeleteId()).toBe('a1');
    expect(deleteAddress).not.toHaveBeenCalled();

    await component.removeAddress(address);

    expect(deleteAddress).toHaveBeenCalledWith('a1');
    expect(component.pendingDeleteId()).toBeNull();
    expect(showSuccess).toHaveBeenCalledWith('Address removed');

    fixture.destroy();
  });

  it('closes the email change panel after the new email is verified', () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.toggleEmailForm();
    expect(component.showEmailForm()).toBe(true);

    component.onEmailVerified();
    expect(component.showEmailForm()).toBe(false);

    fixture.destroy();
  });
});
