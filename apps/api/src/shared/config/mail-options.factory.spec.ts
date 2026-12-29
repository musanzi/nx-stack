import { ConfigService } from '@nestjs/config';
import { Mailer, MailModule } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { createServer, Server } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMailOptions } from './mail-options.factory';

describe('createMailOptions', () => {
  let server: Server;
  let received: string;
  let port: number;

  beforeEach(async () => {
    received = '';
    server = createServer((socket) => {
      let readingMessage = false;
      socket.write('220 plaintext.test\r\n');
      socket.on('error', () => {});
      socket.on('data', (chunk) => {
        const text = chunk.toString();
        received += text;
        if (readingMessage) {
          if (!received.endsWith('\r\n.\r\n')) return;
          readingMessage = false;
          socket.write('250 OK\r\n');
          return;
        }
        for (const line of text.split('\r\n').filter(Boolean)) {
          readingMessage = line === 'DATA';
          socket.write(readingMessage ? '354 Go ahead\r\n' : '250 OK\r\n');
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = (server.address() as { port: number }).port;
  });

  afterEach(() => new Promise((resolve) => server.close(resolve)));

  const createMailer = async (values: Record<string, string>): Promise<Mailer> => {
    const options = createMailOptions(
      new ConfigService({ MAIL_HOST: '127.0.0.1', MAIL_PORT: String(port), MAIL_USERNAME: '', ...values })
    );
    const module = await Test.createTestingModule({
      imports: [MailModule.forRoot({ ...options, retry: false })]
    }).compile();
    return module.get(Mailer);
  };
  const message = { to: 'alice@example.com', subject: 'Hello', text: 'Hello' };

  it('refuses a server without encryption when STARTTLS is required', async () => {
    const mailer = await createMailer({ MAIL_STARTTLS: 'required' });
    await expect(mailer.send(message)).rejects.toThrow(/STARTTLS/i);
    expect(received).not.toContain('MAIL FROM');
  });

  it('delivers to a plaintext server when STARTTLS is opportunistic', async () => {
    const mailer = await createMailer({ MAIL_STARTTLS: 'opportunistic', MAIL_FROM: 'Support <support@example.com>' });
    await mailer.send(message);
    expect(received).toContain('MAIL FROM:<support@example.com>');
  });

  it('rejects an unknown STARTTLS mode', () => {
    expect(() => createMailOptions(new ConfigService({ MAIL_HOST: 'smtp.test', MAIL_STARTTLS: 'off' }))).toThrow(
      /startTls/
    );
  });
});
