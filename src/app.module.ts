import { Module } from '@nestjs/common';
import { AccountsModule } from './modules/accounts';
import { LevelsModule } from './modules/levels';
import { SharedModule } from './shared/frameworks/shared.module';

@Module({
  imports: [SharedModule, LevelsModule, AccountsModule],
})
export class AppModule {}
