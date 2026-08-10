# Cache architecture (memory + Redis, no Firestore)

QuickBox uses a **two-tier cache** for fast reads at scale (~300+ concurrent users) without Firestore.

## Layers

| Layer | Where | Purpose |
|-------|--------|---------|
| **B-tree indexes** | Browser + API server | O(log n) order lists by date; O(1) lookups by order #, tracking token, merchant, status |
| **LRU query cache** | Browser (`QueryCacheService`) | Caches filtered order lists 30s — avoids re-filtering on every UI refresh |
| **In-memory store** | Browser (`MemoryDbService`) + API (`memory-store.ts`) | Authoritative data in demo/API mode |
| **Redis** | API server (optional) | Shared cache across Cloud Function instances |

## Angular (client)

- `src/app/core/data/structures/b-tree.ts` — sorted index
- `src/app/core/data/structures/sale-memory-index.ts` — inverted indexes for sales
- `src/app/core/services/query-cache.service.ts` — LRU for list/detail queries
- `environment.cache` — TTL and max entries

## API (Cloud Functions)

- `functions/src/store/memory-store.ts` — org-scoped memory DB + indexes
- `functions/src/cache/redis-client.ts` — optional Redis (`REDIS_URL`)
- `functions/src/cache/cache-layer.ts` — memory LRU → Redis
- Bulk import / sheet sync use **memory-import** (not Firestore)

### Environment variables

```bash
REDIS_URL=redis://localhost:6379   # optional
QBC_ORG_ID=org-demo-001
QBC_DATA_BACKEND=memory             # default for API
```

### Local Redis

```bash
docker compose up -d redis
cd functions && npm install && npm run build
# Set REDIS_URL in Firebase emulator or .env
```

### Health / stats

- `GET /health` — store + Redis status
- `GET /v1/cache/stats` — cache metrics
- `GET /v1/orgs/:orgId/sales?merchantId=&status=&search=` — cached list

## Firestore

**Not connected** in this stack. When you enable Firestore later, keep Redis as a read-through cache in front of it.
