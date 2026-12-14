import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { createOpenApiDocument } from './shared/helpers/create-openapi-document';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.useLogger(app.get(Logger));
  const frontendOrigin = new URL(process.env.FRONTEND_URI).origin;
  app.enableShutdownHooks();
  app.enableCsrfProtection({ trustedOrigins: [frontendOrigin] });
  app.enableCors({
    credentials: true,
    origin: [frontendOrigin],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true
    })
  );

  const document = createOpenApiDocument(app);

  SwaggerModule.setup('openapi', app, document, {
    ui: false,
    raw: ['json'],
    jsonDocumentUrl: 'openapi.json'
  });

  app.use(
    '/docs',
    apiReference({
      content: document
    })
  );

  await app.listen(process.env.API_PORT ?? 8000);
}

bootstrap();
