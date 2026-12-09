/**
 * Runs the shared adapter contract against the REAL Firestore emulator.
 *
 *   firebase emulators:start --only firestore        (needs firebase-tools + Java)
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npx tsx tools/test-firestore-emulator.ts
 *
 * Not part of `npm test` because it needs the emulator. Run it before trusting the adapter
 * with real data; it is the check that the strict fake in the unit tests matches Firestore.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { CONTRACT_CASES, ContractRow } from '../packages/data-core/src/index';
import { createFirestoreAdapter, FirestoreLike } from '../packages/adapter-firebase/src/index';

async function main(): Promise<void> {
  if (!process.env['FIRESTORE_EMULATOR_HOST']) {
    throw new Error('Set FIRESTORE_EMULATOR_HOST (for example 127.0.0.1:8080) first');
  }
  initializeApp({ projectId: 'demo-qbc' });
  const db = getFirestore() as unknown as FirestoreLike;
  let failed = 0;
  for (const c of CONTRACT_CASES) {
    // A fresh tenant per case keeps cases independent.
    const tenant = `t${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    try {
      await c.run(createFirestoreAdapter<{ items: ContractRow }>(db, tenant, ['items']));
      console.log(`ok   ${c.name}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${c.name}: ${(e as Error).message}`);
    }
  }
  if (failed) process.exit(1);
  console.log('All contract cases pass on the Firestore emulator.');
}

void main();
