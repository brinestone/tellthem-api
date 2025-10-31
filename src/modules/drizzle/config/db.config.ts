import { registerAs } from '@nestjs/config';
import { PoolConfig } from 'pg';

export default registerAs('db', (): PoolConfig => {
  const url = new URL(String(process.env.DATABASE_URL));
  return {
    connectionString: url.toString(),
    ssl: url.searchParams.has('sslmode', 'require'),
  };
});
