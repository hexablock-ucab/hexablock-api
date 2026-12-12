import { INestApplication } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { loadAppConfig } from '../config/app-config';
import { loadOpenApiDocument } from '../openapi/load-openapi-document';

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');
  // Behind the host's proxy, `req.ip` is the proxy unless Express trusts its forwarded header.
  // The attempt limits of /auth/* count requests per client address.
  app.getHttpAdapter().getInstance().set('trust proxy', loadAppConfig().trustProxyHops);
  const document = loadOpenApiDocument();
  SwaggerModule.setup('api/docs', app, document);
}
