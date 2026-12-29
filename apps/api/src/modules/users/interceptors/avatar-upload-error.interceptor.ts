import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
  UnsupportedMediaTypeException
} from '@nestjs/common';
import { catchError, Observable } from 'rxjs';
import { AVATAR_UPLOAD_POLICY } from '../helpers';

@Injectable()
export class AvatarUploadErrorInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      catchError((error: unknown) => {
        if (error instanceof PayloadTooLargeException) {
          throw new PayloadTooLargeException(AVATAR_UPLOAD_POLICY.tooLargeMessage);
        }
        if (error instanceof UnsupportedMediaTypeException) {
          throw new UnsupportedMediaTypeException(AVATAR_UPLOAD_POLICY.unsupportedTypeMessage);
        }
        throw error;
      })
    );
  }
}
