import * as admin from 'firebase-admin';
import { createFirestoreAdapter, FirestoreLike } from '../shared/adapter-firebase/index';
import type { AuthUser, DataAdapter } from '../shared/data-core/index';
import type { MoneyRepos } from '../shared/domain/money-service';
import type { MoneyApiDeps } from './money-routes';

const COLLECTIONS = ['sales', 'merchants', 'remittances', 'audit'] as const;

/**
 * Production wiring: Firebase Auth ID tokens carry custom claims
 * { tenantId, role, driverId?, merchantId? } set by our own onboarding code, never by the client.
 */
export function productionMoneyDeps(): MoneyApiDeps {
  return {
    async verifyToken(token: string): Promise<AuthUser | undefined> {
      try {
        const t = await admin.auth().verifyIdToken(token, true);
        const tenantId = typeof t['tenantId'] === 'string' ? t['tenantId'] : '';
        const role = typeof t['role'] === 'string' ? t['role'] : '';
        if (!tenantId || !role) return undefined;
        return {
          uid: t.uid,
          email: t.email ?? '',
          displayName: typeof t['name'] === 'string' ? t['name'] : undefined,
          tenantId,
          role,
          driverId: typeof t['driverId'] === 'string' ? t['driverId'] : undefined,
          merchantId: typeof t['merchantId'] === 'string' ? t['merchantId'] : undefined,
        };
      } catch {
        return undefined;
      }
    },
    adapterFor(tenantId: string): DataAdapter<MoneyRepos> {
      return createFirestoreAdapter(
        admin.firestore() as unknown as FirestoreLike,
        tenantId,
        [...COLLECTIONS] as never
      ) as unknown as DataAdapter<MoneyRepos>;
    },
  };
}
