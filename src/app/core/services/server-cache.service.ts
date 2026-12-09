import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface ServerCacheStats {
  redis: { enabled: boolean; connected: boolean };
  memory: { entries: number };
  store: { orgs: number; sales: number; merchants: number };
}

/** Optional read-through to API memory+Redis cache (when functions are deployed). */
@Injectable({ providedIn: 'root' })
export class ServerCacheService {
  readonly enabled =
    environment.useServerCache === true && !environment.apiBaseUrl.includes('YOUR_PROJECT');

  private tokenProvider: () => Promise<string | undefined> = async () => undefined;

  /** Sign-in layer (Firebase Auth) registers how to get the user's current ID token. */
  setTokenProvider(provider: () => Promise<string | undefined>): void {
    this.tokenProvider = provider;
  }

  private async headers(): Promise<Record<string, string>> {
    const token = await this.tokenProvider();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async fetchStats(): Promise<ServerCacheStats | null> {
    if (!this.enabled) return null;
    try {
      const res = await fetch(`${environment.apiBaseUrl.replace(/\/$/, '')}/v1/cache/stats`, {
        headers: await this.headers(),
      });
      if (!res.ok) return null;
      return (await res.json()) as ServerCacheStats;
    } catch {
      return null;
    }
  }

  async fetchSales(
    orgId: string,
    query?: { status?: string; merchantId?: string; search?: string }
  ): Promise<unknown[] | null> {
    if (!this.enabled) return null;
    const params = new URLSearchParams();
    if (query?.status) params.set('status', query.status);
    if (query?.merchantId) params.set('merchantId', query.merchantId);
    if (query?.search) params.set('search', query.search);
    const qs = params.toString();
    try {
      const res = await fetch(
        `${environment.apiBaseUrl.replace(/\/$/, '')}/v1/orgs/${orgId}/sales${qs ? `?${qs}` : ''}`,
        { headers: await this.headers() }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as { sales: unknown[] };
      return data.sales;
    } catch {
      return null;
    }
  }
}
