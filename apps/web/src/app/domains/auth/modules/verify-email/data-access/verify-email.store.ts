import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import type { IVerifyEmailDto } from '@nx-stack/api-contracts';
import { catchError, concatMap, EMPTY, finalize, pipe, tap } from 'rxjs';

import { AuthStore } from '@web/domains/auth/shared/data-access';

import { getApiErrorMessage } from '@/app/core/api';

export const VerifyEmailStore = signalStore(
  withState({ isLoading: false, verified: false, error: '' }),
  withProps(() => ({
    _http: inject(HttpClient),
    _authStore: inject(AuthStore)
  })),
  withMethods(({ _http, _authStore, ...store }) => ({
    verifyEmail: rxMethod<IVerifyEmailDto>(
      pipe(
        concatMap((payload) => {
          patchState(store, { isLoading: true, error: '' });
          return _http.post<void>('/auth/email/verify', payload).pipe(
            concatMap(() => _authStore.initialize()),
            tap(() => patchState(store, { verified: true })),
            catchError((error: unknown) => {
              patchState(store, {
                error: getApiErrorMessage(
                  error,
                  'Unable to verify your email address. The link may be invalid or expired.'
                )
              });
              return EMPTY;
            }),
            finalize(() => patchState(store, { isLoading: false }))
          );
        })
      )
    ),
    clearError(): void {
      patchState(store, { error: '' });
    }
  }))
);
