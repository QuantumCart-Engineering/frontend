export interface AuthUser {
  id: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
}

export interface AuthUserProfile {
  id: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  status: 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
  emailVerified: number | boolean;
  phoneVerified: number | boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginTokensData {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface LoginVerificationRequiredData {
  verificationRequired: true;
  email: string;
  purpose: 'REGISTRATION';
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export type LoginResponseData =
  | LoginTokensData
  | LoginVerificationRequiredData;

export const isLoginVerificationRequired = (
  data: LoginResponseData | undefined,
): data is LoginVerificationRequiredData =>
  !!data && 'verificationRequired' in data && data.verificationRequired === true;

export interface LoginResponse {
  success: true;
  message: string;
  data: LoginResponseData;
}

export interface RegisterRequest {
  email: string;
  phone?: string | null;
  password: string;
  firstName: string;
  lastName: string;
}

export interface RegisterResponseData {
  id: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  verificationRequired: true;
}

export interface RegisterResponse {
  success: true;
  message: string;
  data: RegisterResponseData;
}

export type EmailOtpPurpose = 'REGISTRATION' | 'EMAIL_CHANGE';

export interface RequestEmailOtp {
  email: string;
}

export interface RequestEmailOtpData {
  email: string;
  purpose: EmailOtpPurpose;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface RequestEmailOtpResponse {
  success: true;
  message: string;
  data: RequestEmailOtpData;
}

export interface VerifyEmailOtp {
  email: string;
  code: string;
}

export interface VerifyEmailOtpData {
  email: string;
  emailVerified: true;
  purpose: EmailOtpPurpose;
}

export interface VerifyEmailOtpResponse {
  success: true;
  message: string;
  data: VerifyEmailOtpData;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface RefreshResponse {
  success: true;
  message: string;
  data: {
    accessToken: string;
    refreshToken: string;
  };
}

export interface MeResponse {
  success: true;
  message: string;
  data: AuthUserProfile;
}

export interface LogoutRequest {
  refreshToken: string;
}

export interface LogoutResponse {
  success: true;
  message: string;
}
