import { Provider } from '@nestjs/common';
import { WelcomeMail } from './welcome.mail';

export * from './welcome.mail';

export const Mails: Provider[] = [WelcomeMail];
