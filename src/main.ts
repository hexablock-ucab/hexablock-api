import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadAppConfig } from './shared/frameworks/config/app-config';
import { configureApp } from './shared/frameworks/http/configure-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const { port } = loadAppConfig();
  await app.listen(port);
}

void bootstrap();
