import { LruCache } from '../structures/lru-cache';
import { redisDelPattern, redisGetJson, redisSetJson } from './redis-client';

const memoryLru = new LruCache<string, unknown>(500, 60_000);

export async function cacheGet<T>(key: string): Promise<T | null> {
  const mem = memoryLru.get(key) as T | undefined;
  if (mem !== undefined) return mem;
  return redisGetJson<T>(key);
}

export async function cacheSet<T>(key: string, value: T, ttlSec = 60): Promise<void> {
  memoryLru.set(key, value);
  await redisSetJson(key, value, ttlSec);
}

export async function cacheInvalidateOrg(orgId: string): Promise<void> {
  const prefix = `qbc:${orgId}:`;
  memoryLru.invalidatePrefix(prefix);
  await redisDelPattern(`${prefix}*`);
}

export function cacheMemoryStats(): { entries: number } {
  return { entries: memoryLru.size };
}
