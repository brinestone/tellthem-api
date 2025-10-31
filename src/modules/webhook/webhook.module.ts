import { AuthModule } from '@modules/auth';
import { DrizzleDb, DrizzleModule } from '@modules/drizzle';
import { forwardRef, Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { accountConnections } from '@schemas/users';
import { and, eq } from 'drizzle-orm';
import { Context, Telegraf } from 'telegraf';
import { MessageEntity } from 'telegraf/typings/core/types/typegram';
import telegrafConfig from './config/telegraf.config';
import { TelegramService } from './services/telegram.service';
import { WebhookController } from './webhook.controller';
import { MessageService } from './services/message.service';

@Module({
  imports: [
    EventEmitterModule,
    DrizzleModule,
    ConfigModule.forFeature(telegrafConfig),
    forwardRef(() => AuthModule),
  ],
  controllers: [WebhookController],
  providers: [
    TelegramService,
    MessageService,
    {
      provide: Telegraf,
      inject: [telegrafConfig.KEY],
      useFactory: (tc: ConfigType<typeof telegrafConfig>) => {
        const bot = new Telegraf(tc.botToken);
        return bot;
      },
    },
  ],
  exports: [Telegraf, ConfigModule],
})
export class WebhookModule {}
