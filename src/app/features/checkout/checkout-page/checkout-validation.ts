import { AbstractControl, ValidationErrors } from '@angular/forms';
import { INDIAN_MOBILE_REGEX, normalizeMobile } from '../../../core/utils/mobile';

export { INDIAN_MOBILE_REGEX, normalizeMobile };

export const INDIAN_PINCODE_REGEX = /^[1-9][0-9]{5}$/;

export const indianMobileValidator = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }
  return INDIAN_MOBILE_REGEX.test(normalizeMobile(value)) ? null : { indianMobile: true };
};

export const indianPincodeValidator = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }
  return INDIAN_PINCODE_REGEX.test(value.trim()) ? null : { indianPincode: true };
};

export const trimmedRequired = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  if (typeof value !== 'string' || value.trim() === '') {
    return { required: true };
  }
  return null;
};
