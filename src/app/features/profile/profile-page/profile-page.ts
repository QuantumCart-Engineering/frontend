import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Address } from '../../../core/models/customer';
import { AuthStore } from '../../../core/services/auth-store';
import { CustomerStore } from '../../../core/services/customer-store';
import { NotificationService } from '../../../core/services/notification.service';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../shared/components/error-state/error-state';
import { EmailOtp } from '../../../shared/components/email-otp/email-otp';
import { INDIAN_MOBILE_REGEX, normalizeMobile } from '../../../core/utils/mobile';

const nonBlank = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.trim() ? null : { required: true };

const optionalIndianMobile = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }
  return INDIAN_MOBILE_REGEX.test(normalizeMobile(value)) ? null : { indianMobile: true };
};

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, Skeleton, EmptyState, ErrorState, EmailOtp],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.css',
})
export class ProfilePage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthStore);
  private readonly customers = inject(CustomerStore);
  private readonly notify = inject(NotificationService);

  readonly user = this.auth.user;
  readonly profile = this.auth.profile;
  readonly addresses = this.customers.addresses;
  readonly loading = this.customers.loading;
  readonly error = this.customers.error;
  readonly saving = signal(false);
  readonly deleting = signal(false);
  readonly showForm = signal(false);
  readonly showEmailForm = signal(false);
  readonly editingName = signal(false);
  readonly nameSaving = signal(false);
  readonly nameError = signal<string | null>(null);
  readonly editingAddressId = signal<string | null>(null);
  readonly pendingDeleteId = signal<string | null>(null);
  readonly addressSubmitted = signal(false);
  readonly addressError = signal<string | null>(null);
  readonly phoneValue = computed(() => this.profile()?.phone ?? this.user()?.phone ?? '');
  private readonly currentNames = computed(() => {
    const profile = this.profile();
    const user = this.user();
    return {
      firstName: profile?.firstName ?? user?.firstName ?? '',
      lastName: profile?.lastName ?? user?.lastName ?? '',
    };
  });

  readonly nameForm = this.fb.group({
    firstName: ['', [Validators.required, nonBlank, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, nonBlank, Validators.maxLength(100)]],
    phone: ['', [optionalIndianMobile]],
  });

  readonly form = this.fb.group({
    addressType: ['HOME'],
    recipientName: ['', [Validators.required, nonBlank]],
    addressLine1: ['', [Validators.required, nonBlank]],
    addressLine2: [''],
    city: ['', [Validators.required, nonBlank]],
    state: ['', [Validators.required, nonBlank]],
    postalCode: ['', [Validators.required, nonBlank]],
    country: ['India', [Validators.required, nonBlank]],
    phone: [''],
    isDefault: [false],
  });

  ngOnInit() {
    this.reload();
  }

  reload() {
    const id = this.user()?.id;
    if (!id) return;
    void this.auth.loadProfile();
    this.customers.load(id);
  }

  fullName(): string {
    const { firstName, lastName } = this.currentNames();
    return `${firstName} ${lastName}`.trim() || '—';
  }

  email(): string {
    return this.profile()?.email ?? this.user()?.email ?? '—';
  }

  phone(): string {
    return this.phoneValue() || '—';
  }

  statusLabel(): string {
    return this.profile()?.status ?? '—';
  }

  startNameEdit() {
    const { firstName, lastName } = this.currentNames();
    this.nameForm.setValue({ firstName, lastName, phone: this.phoneValue() });
    this.nameForm.markAsUntouched();
    this.nameError.set(null);
    this.editingName.set(true);
  }

  cancelNameEdit() {
    this.editingName.set(false);
    this.nameError.set(null);
  }

  showNameError(field: 'firstName' | 'lastName'): boolean {
    const control = this.nameForm.controls[field];
    return control.invalid && control.touched;
  }

  nameErrorMessage(field: 'firstName' | 'lastName'): string | null {
    if (!this.showNameError(field)) {
      return null;
    }

    const label = field === 'firstName' ? 'First name' : 'Last name';
    return this.nameForm.controls[field].errors?.['maxlength']
      ? `${label} must be 100 characters or fewer.`
      : `${label} is required.`;
  }

  showPhoneError(): boolean {
    const control = this.nameForm.controls.phone;
    return control.invalid && control.touched;
  }

  async saveName() {
    this.nameForm.markAllAsTouched();
    if (this.nameForm.invalid || this.nameSaving()) {
      return;
    }

    const { firstName, lastName, phone } = this.nameForm.getRawValue();
    const trimmedFirstName = (firstName ?? '').trim();
    const trimmedLastName = (lastName ?? '').trim();
    const trimmedPhone = (phone ?? '').trim();
    const normalizedPhone = trimmedPhone ? normalizeMobile(trimmedPhone) : null;

    this.nameSaving.set(true);
    this.nameError.set(null);

    try {
      await this.auth.updateProfile({
        firstName: trimmedFirstName,
        lastName: trimmedLastName,
        phone: normalizedPhone,
      });

      try {
        await this.customers.updateCustomer({
          firstName: trimmedFirstName,
          lastName: trimmedLastName,
        });
      } catch {
        // The identity profile is authoritative; checkout falls back to it.
      }

      this.notify.showSuccess('Profile updated');
      this.editingName.set(false);
    } catch (error) {
      this.nameError.set(this.errorMessage(error));
    } finally {
      this.nameSaving.set(false);
    }
  }

  toggleEmailForm() {
    this.showEmailForm.update((value) => !value);
  }

  onEmailVerified() {
    this.showEmailForm.set(false);
  }

  toggleForm() {
    if (this.showForm()) {
      this.closeAddressForm();
      return;
    }
    this.startAddAddress();
  }

  startAddAddress() {
    this.editingAddressId.set(null);
    this.addressSubmitted.set(false);
    this.addressError.set(null);
    this.form.reset({ addressType: 'HOME', country: 'India', isDefault: false });
    this.form.markAsUntouched();
    this.showForm.set(true);
  }

  editAddress(address: Address) {
    this.editingAddressId.set(address.id);
    this.addressSubmitted.set(false);
    this.addressError.set(null);
    this.form.reset({
      addressType: address.addressType,
      recipientName: address.recipientName,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 ?? '',
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      phone: address.phone ?? '',
      isDefault: address.isDefault,
    });
    this.form.markAsUntouched();
    this.showForm.set(true);
  }

  closeAddressForm() {
    this.showForm.set(false);
    this.editingAddressId.set(null);
    this.addressSubmitted.set(false);
    this.addressError.set(null);
    this.form.reset({ addressType: 'HOME', country: 'India', isDefault: false });
    this.form.markAsUntouched();
  }

  showAddressError(
    field:
      | 'recipientName'
      | 'addressLine1'
      | 'addressLine2'
      | 'city'
      | 'state'
      | 'postalCode'
      | 'country'
      | 'phone',
  ): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || this.addressSubmitted());
  }

  async saveAddress() {
    this.addressSubmitted.set(true);
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.addressError.set(null);

    try {
      const value = this.form.getRawValue();
      const payload = {
        addressType: value.addressType as Address['addressType'],
        recipientName: value.recipientName!,
        addressLine1: value.addressLine1!,
        addressLine2: value.addressLine2 || null,
        city: value.city!,
        state: value.state!,
        postalCode: value.postalCode!,
        country: value.country!,
        phone: value.phone || null,
        isDefault: !!value.isDefault,
      };

      const editingId = this.editingAddressId();
      if (editingId) {
        await this.customers.updateAddress(editingId, payload);
        this.notify.showSuccess('Address updated');
      } else {
        await this.customers.addAddress(payload);
        this.notify.showSuccess('Address saved');
      }

      this.closeAddressForm();
    } catch (error) {
      this.addressError.set(this.errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  async makeDefault(address: Address) {
    try {
      await this.customers.updateAddress(address.id, { isDefault: true });
      this.notify.showSuccess('Default address updated');
    } catch {
      // interceptor surfaces error
    }
  }

  requestRemoveAddress(address: Address) {
    this.pendingDeleteId.set(address.id);
  }

  cancelRemoveAddress() {
    this.pendingDeleteId.set(null);
  }

  async removeAddress(address: Address) {
    if (this.deleting()) {
      return;
    }

    this.deleting.set(true);
    try {
      await this.customers.deleteAddress(address.id);
      if (this.editingAddressId() === address.id) {
        this.closeAddressForm();
      }
      this.notify.showSuccess('Address removed');
    } catch {
      // interceptor surfaces error
    } finally {
      this.deleting.set(false);
      this.pendingDeleteId.set(null);
    }
  }

  private errorMessage(error: unknown): string {
    const body = (error as { error?: { message?: string; error?: { message?: string } } })?.error;
    return (
      body?.error?.message ||
      body?.message ||
      (error as Error)?.message ||
      'We could not save your changes. Please try again.'
    );
  }
}
