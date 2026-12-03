import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthStore } from './auth-store';
import { CartStore } from './cart-store';
import { LogoutService } from './logout.service';
import { ConfirmDialogService } from '../../shared/components/confirm-dialog/confirm-dialog.service';

describe('LogoutService', () => {
  const logout = vi.fn();
  const reset = vi.fn();
  const navigate = vi.fn();
  const confirm = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    navigate.mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: { logout } },
        { provide: CartStore, useValue: { reset } },
        { provide: Router, useValue: { navigate } },
        { provide: ConfirmDialogService, useValue: { confirm } },
      ],
    });
  });

  it('does not change the session when the confirmation is cancelled', async () => {
    confirm.mockResolvedValueOnce(false);
    const service = TestBed.inject(LogoutService);

    const result = await service.confirmAndLogout();

    expect(result).toBe(false);
    expect(confirm).toHaveBeenCalledWith({
      title: 'Sign out',
      message: 'Are you sure you want to sign out of your account?',
      confirmLabel: 'Sign out',
      danger: true,
    });
    expect(logout).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('clears the session and navigates to login after confirmation', async () => {
    confirm.mockResolvedValueOnce(true);
    const service = TestBed.inject(LogoutService);

    const result = await service.confirmAndLogout();

    expect(result).toBe(true);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
