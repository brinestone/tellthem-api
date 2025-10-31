import { Public } from '@modules/auth/decorators';
import { Body, Controller, Logger, Post, UseGuards } from '@nestjs/common';
import { Message, Update } from 'telegraf/typings/core/types/typegram';
import { TelegramWebhookGuard } from './guards/telegram-webhook.guard';
import { TelegramService } from './services/telegram.service';

@Controller('webhook')
export class WebhookController {
  private logger = new Logger(WebhookController.name);
  constructor(private ts: TelegramService) {}

  @Post('tm')
  @Public()
  @UseGuards(TelegramWebhookGuard)
  async handleTelegramWebhookCall(
    @Body() { message }: Update.MessageUpdate<Message.TextMessage>,
  ) {
    if (message.from.is_bot) {
      await this.ts.banUser(message.chat.id, message.from.id);
      return;
    }

    const isCommand = message.text.startsWith('/');
    if (!isCommand) {
      this.logger.log(`Ignoring non-command message`);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const [_, command] = message.text.split('/');

    switch (command) {
      case 'start':
        await this.ts.onboardUser(message.chat.id, message.from);
        break;
      default:
        this.logger.warn(`Unknown command: ${message.text}`);
    }
  }
}
