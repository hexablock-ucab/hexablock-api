import { Module } from '@nestjs/common';
import { LevelsModule } from './modules/levels';
import { SharedModule } from './shared/frameworks/shared.module';

@Module({
  imports: [SharedModule, LevelsModule],
})
export class AppModule {}
