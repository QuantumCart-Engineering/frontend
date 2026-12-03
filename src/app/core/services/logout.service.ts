import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { AuthStore } from './auth-store';
import { CartStore } from './cart-store';
import { ConfirmDialogService } from '../../shared/components/confirm-dialog/confirm-dialog.service';

@Injectable({ providedIn: 'root' })
export class LogoutService {
  private readonly auth = inject(AuthStore);
  private readonly cart = inject(CartStore);
  private readonly router = inject(Router);
  private readonly confirmDialog = inject(ConfirmDialogService);

  async confirmAndLogout(): Promise<boolean> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Sign out',
      message: 'Are you sure you want to sign out of your account?',
      confirmLabel: 'Sign out',
      danger: true,
    });

    if (!confirmed) {
      return false;
    }

    this.auth.logout();
    this.cart.reset();
    await this.router.navigate(['/login']);
    return true;
  }
}
