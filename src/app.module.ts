import { Module } from '@nestjs/common';
import { AccountsModule } from './modules/accounts/frameworks';
import { LevelsModule } from './modules/levels/frameworks';
import { ProgressModule } from './modules/progress/frameworks';
import { SharedModule } from './shared/frameworks/shared.module';

@Module({
  imports: [SharedModule, LevelsModule, AccountsModule, ProgressModule],
})
export class AppModule {}
