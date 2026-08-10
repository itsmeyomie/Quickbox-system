/** Optional Redis — shared cache across Cloud Function instances. */
let client: import('ioredis').default | null = null;
let disabled = false;

export function isRedisEnabled(): boolean {
  return !disabled && !!process.env.REDIS_URL?.trim();
}

export async function getRedis(): Promise<import('ioredis').default | null> {
  if (disabled || !isRedisEnabled()) return null;
  if (client) return client;
  try {
    const Redis = (await import('ioredis')).default;
    client = new Redis(process.env.REDIS_URL!, {
      maxRetriesPerRequest: 2,
      lazyConnect: true,
      connectTimeout: 5000,
    });
    await client.connect();
    client.on('error', (err) => console.warn('Redis error', err.message));
    return client;
  } catch (e) {
    console.warn('Redis unavailable — using in-memory cache only', (e as Error).message);
    disabled = true;
    return null;
  }
}

export async function redisGetJson<T>(key: string): Promise<T | null> {
  const r = await getRedis();
  if (!r) return null;
  try {
    const raw = await r.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function redisSetJson(key: string, value: unknown, ttlSec: number): Promise<void> {
  const r = await getRedis();
  if (!r) return;
  try {
    await r.setex(key, ttlSec, JSON.stringify(value));
  } catch (e) {
    console.warn('redis set failed', key, (e as Error).message);
  }
}

export async function redisDelPattern(pattern: string): Promise<void> {
  const r = await getRedis();
  if (!r) return;
  try {
    const keys = await r.keys(pattern);
    if (keys.length) await r.del(...keys);
  } catch {
    /* ignore */
  }
}

export async function redisPing(): Promise<boolean> {
  const r = await getRedis();
  if (!r) return false;
  try {
    return (await r.ping()) === 'PONG';
  } catch {
    return false;
  }
}
