import { Provider } from '@nestjs/common';
import { ValidateCredentialsHandler } from './validate-credentials.handler';

export const QueryHandlers: Provider[] = [ValidateCredentialsHandler];
