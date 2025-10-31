import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { schema } from '@schemas/all';
import { DefaultWriter } from 'db/log-writer';
import { DefaultLogger } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, PoolConfig } from 'pg';
import { DrizzleDb } from './types/drizzle.types';
import dbConfig from './config/db.config';

export const DRIZZLE = Symbol('drizzle-connection');

@Module({
  imports: [ConfigModule.forFeature(dbConfig)],
  exports: [DRIZZLE, ConfigModule],
  providers: [
    {
      provide: DRIZZLE,
      inject: [dbConfig.KEY],
      useFactory: (poolConfig: PoolConfig) => {
        const pool = new Pool(poolConfig);
        return drizzle(pool, {
          schema,
          logger: new DefaultLogger({ writer: new DefaultWriter() }),
        }) as DrizzleDb;
      },
    },
  ],
})
export class DrizzleModule {}
