import { UserService } from '@modules/auth/services';
import { Injectable, Logger } from '@nestjs/common';
import { Telegraf } from 'telegraf';
import { MessageService } from './message.service';
import { ConfigService } from '@nestjs/config';
import { User } from 'telegraf/typings/core/types/typegram';
import { AccountConnectionCreatedEvent } from '@modules/auth/events';
import { OnEvent } from '@nestjs/event-emitter';
import { NEW_ACCOUNT_CONNECTION } from '@events/connection';

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  constructor(
    private bot: Telegraf,
    private cs: ConfigService,
    private userService: UserService,
    private ms: MessageService,
  ) {}

  @OnEvent(NEW_ACCOUNT_CONNECTION)
  async onConnectionMade(event: AccountConnectionCreatedEvent) {
    if (event.provider != 'telegram') return;

    const user = await this.userService.findUserById(event.userId);
  }

  async onboardUser(chat_id: number, { id: userId, ...restUserInfo }: User) {
    this.logger.debug('Finding existing connection with user');
    const user = await this.userService.findUserByConnection(
      'telegram',
      String(userId),
    );

    if (user) {
      this.logger.debug('Existing user found');
      const msg = this.ms.getMessage('onboarding.alreadyExists', {
        userNames: user.names,
        email: user.email,
      });
      if (!msg) {
        this.logger.warn(
          'Could not resolve message for: onboarding.alreadyExists',
        );
        return;
      }
      await this.bot.telegram.sendMessage(chat_id, msg, {
        parse_mode: 'Markdown',
      });
    } else {
      this.logger.debug('Generating verification codes');
      const { code } = await this.userService.generateVerificationCode(
        {
          chatId: chat_id,
          userInfo: {
            id: userId,
            ...restUserInfo,
          },
        },
        String(userId),
      );

      const frontend = this.cs.getOrThrow<string>('VALID_AUDIENCE');
      const settingsPageLink =
        this.cs.get<string>('NODE_ENV', 'production') === 'development'
          ? `Please go to *${frontend}/settings*`
          : `Kindly [click here](${frontend}/settings)`;
      const msg = this.ms.getMessage('onboarding.welcome', {
        userNames: [restUserInfo.first_name, restUserInfo.last_name]
          .map((v) => v ?? '')
          .join(' ')
          .trim(),
        userId,
        url: settingsPageLink,
        code,
      });

      if (!msg) {
        this.logger.warn('Could not resolve message for onboarding.welcome');
        return;
      }

      this.logger.debug(`Sending onboarding message`);
      await this.bot.telegram.sendMessage(chat_id, msg, {
        parse_mode: 'Markdown',
      });
    }
  }

  async banUser(chat_id: number, user_id: number) {
    this.logger.debug(`banning user: ${user_id}`);
    await this.bot.telegram.banChatMember(chat_id, user_id);
    this.logger.log(`banned user: ${user_id}`);
  }
}
