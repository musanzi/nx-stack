import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { Message } from '@web/shared/ui';

import { VerifyEmailStore } from '@web/domains/auth/modules/verify-email/data-access';

@Component({
  selector: 'auth-verify-email',
  templateUrl: './verify-email.html',
  providers: [VerifyEmailStore],
  imports: [RouterLink, MatButtonModule, MatIconModule, Message]
})
export class AuthVerifyEmail {
  private readonly route = inject(ActivatedRoute);
  protected readonly store = inject(VerifyEmailStore);
  protected readonly token = signal(this.route.snapshot.queryParamMap.get('token') ?? '');
  protected readonly hasToken = computed(() => this.token().trim().length > 0);

  verifyEmail(): void {
    if (this.hasToken()) this.store.verifyEmail({ token: this.token() });
  }
}
