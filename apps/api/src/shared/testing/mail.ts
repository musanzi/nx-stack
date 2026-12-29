import { DynamicModule } from '@nestjs/common';
import { InMemoryMailTransport, MailModule } from '@nestjs/mail';

export function createTestMailModule(transport: InMemoryMailTransport): DynamicModule {
  return MailModule.forRoot({ transport, from: 'nx-stack Support <support@nx-stack.local>', retry: false });
}
