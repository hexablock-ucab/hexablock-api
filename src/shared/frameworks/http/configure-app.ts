import { INestApplication } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { loadOpenApiDocument } from '../openapi/load-openapi-document';

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');
  const document = loadOpenApiDocument();
  SwaggerModule.setup('api/docs', app, document);
}
