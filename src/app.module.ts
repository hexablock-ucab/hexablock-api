import { Module } from '@nestjs/common';
import { SharedModule } from './shared/frameworks/shared.module';

@Module({
  imports: [SharedModule],
})
export class AppModule {}
