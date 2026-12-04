import { Module } from '@nestjs/common';
import { AccountsModule } from './modules/accounts';
import { SharedModule } from './shared/frameworks/shared.module';

@Module({
  imports: [SharedModule, AccountsModule],
})
export class AppModule {}
