import telegrafConfig from '@modules/webhook/config/telegraf.config';
import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService, ConfigType } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { patchNestJsSwagger } from 'nestjs-zod';
import { connect } from '@ngrok/ngrok';
import { concatMap, from } from 'rxjs';
import { Telegraf } from 'telegraf';
import { AppModule } from './app.module';

async function setupTelegramWebhook({
  app,
  logger,
  bot,
  domain,
  telegraph,
}: {
  app: INestApplication;
  bot: Telegraf;
  domain: string;
  logger: Logger;
  telegraph: {
    botToken: string;
    tunnelToken: string;
    tunnelEnabled: boolean;
    origin: string;
    tmSecretToken: string;
    tunnelPort: number;
  };
}) {
  if (telegraph.tunnelEnabled) {
    logger.log('tunnel enabled');
    logger.log('starting tunnel');
    let isFirstTunnelling = true;
    const tunnel = await connect({
      authtoken: telegraph.tunnelToken,
      port: telegraph.tunnelPort,
      proto: 'http',

      onStatusChange: (status) => {
        switch (status) {
          case 'closed':
            logger.log('tunnel closed');
            isFirstTunnelling = false;
            break;
          case 'connected':
            if (isFirstTunnelling) {
              logger.log('tunnel connected');
              isFirstTunnelling = false;
            } else {
              logger.log('tunnel re-connected');
            }
        }
      },
    });
    logger.log('tunnel started, updating bot launch configuration');
    const url = new URL(tunnel.url() as string);
    domain = url.hostname;
    process.env.TUNNEL_ORIGIN = url.origin;
  } else {
    logger.log('tunnel disabled');
  }
  logger.log('launching telegram bot');

  const middleware = await bot.createWebhook({
    domain: domain,
    path: '/webhook/tm',
    secret_token: telegraph.tmSecretToken,
  });
  app.use(middleware);
  logger.log('telegram bot launched successfully');
}

const rootLogger = new Logger('ROOT');
from(NestFactory.create(AppModule))
  .pipe(
    concatMap(async (app) => {
      const bot = app.get(Telegraf);
      const config = app.get<ConfigType<typeof telegrafConfig>>(
        telegrafConfig.KEY,
      );
      void setupTelegramWebhook({
        app,
        bot,
        logger: new Logger('comm'),
        domain: String(process.env.ORIGIN),
        telegraph: config,
      });

      return app as NestExpressApplication;
    }),
    concatMap((app) => {
      const configService = app.get(ConfigService);
      const port = configService.getOrThrow<number>('PORT');
      app.enableCors();
      const config = new DocumentBuilder()
        .setTitle('TellThem API')
        .setVersion('1.0')
        .addBearerAuth()
        .addOAuth2()
        .addServer(configService.getOrThrow<string>('ORIGIN'))
        .build();
      const document = SwaggerModule.createDocument(app, config);
      patchNestJsSwagger();
      SwaggerModule.setup('docs', app, document);

      app.use(
        '/docs-json',
        apiReference({
          spec: document,
          cdn: 'https://cdn.jsdelivr.net/npm/@scalar/api-reference@latest',
        }),
      );
      app.set('trust proxy', true);
      return app.listen(port, () =>
        rootLogger.log('Server started on ' + port),
      );
    }),
  )
  .subscribe({
    error: (error: Error) => {
      rootLogger.error('error occured while starting server', error.stack);
      process.exit(1);
    },
  });
