/**
 * Money service (D-4). Runs the delivery, remittance and payment steps on the database ports
 * inside transactions, so a failure in the middle leaves nothing half-saved.
 *
 * Framework-free: it knows nothing about Angular, Firebase or Supabase.
 */
import { DataAdapter, Repository, TransactionPort } from '@qbc/data-core';
import { AuditEntry, FailureReason, Merchant, RemittanceBatch, Sale } from '../models';
import {
  applyDelivery,
  applyFailure,
  applyPaid,
  applyReversal,
  assertNotLocked,
  buildRemittance,
  DeliveryInput,
  remittableSales,
} from './money-rules';

export interface MoneyRepos {
  sales: Repository<Sale>;
  merchants: Repository<Merchant>;
  remittances: Repository<RemittanceBatch>;
  audit: Repository<AuditEntry>;
}

export interface MoneyContext {
  orgId: string;
  actor: () => string;
  now?: () => string;
  newId?: (prefix: string) => string;
}

const defaultId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export class MoneyService {
  private readonly tx: TransactionPort<MoneyRepos>;
  private readonly repos: MoneyRepos;

  constructor(adapter: DataAdapter<MoneyRepos>, private readonly ctx: MoneyContext) {
    this.tx = adapter.transactions;
    this.repos = adapter.repos;
  }

  private now(): string {
    return this.ctx.now?.() ?? new Date().toISOString();
  }
  private id(prefix: string): string {
    return (this.ctx.newId ?? defaultId)(prefix);
  }

  private async audit(
    repos: MoneyRepos,
    action: AuditEntry['action'],
    entity: AuditEntry['entity'],
    entityId: string,
    detail: string
  ): Promise<void> {
    await repos.audit.save({
      id: this.id('audit'),
      at: this.now(),
      actor: this.ctx.actor() || 'system',
      action,
      entity,
      entityId,
      detail,
    });
  }

  private async requireSale(repos: MoneyRepos, id: string): Promise<Sale> {
    const sale = await repos.sales.get(id);
    if (!sale) throw new Error('Order not found');
    return sale;
  }

  private async requireBatch(repos: MoneyRepos, id: string): Promise<RemittanceBatch> {
    const batch = await repos.remittances.get(id);
    if (!batch) throw new Error('Remittance not found');
    return batch;
  }

  /** Driver confirms delivery and the cash handed over. */
  recordDelivery(saleId: string, input: DeliveryInput): Promise<Sale> {
    return this.tx.run(async (r) => {
      const sale = await this.requireSale(r, saleId);
      const updated = applyDelivery(sale, input, this.now(), this.ctx.actor() || 'system');
      await r.sales.save(updated);
      await this.audit(
        r,
        'delivery_recorded',
        'sale',
        saleId,
        `Collected ${updated.codCollectedAmount} of ${sale.codAmount} (${updated.collectionMethod ?? 'none'})${updated.collectionNote ? ` — ${updated.collectionNote}` : ''}`
      );
      return updated;
    });
  }

  recordFailedDelivery(saleId: string, reason: FailureReason, note?: string): Promise<Sale> {
    return this.tx.run(async (r) => {
      const sale = await this.requireSale(r, saleId);
      const updated = applyFailure(sale, reason, note, this.now(), this.ctx.actor() || 'system');
      await r.sales.save(updated);
      await this.audit(r, 'delivery_failed', 'sale', saleId, `${reason}${note ? ` — ${note}` : ''}`);
      return updated;
    });
  }

  /** Builds (but does not save) a draft batch for a merchant and period. */
  async previewRemittance(
    merchantId: string,
    periodStart: string,
    periodEnd: string
  ): Promise<RemittanceBatch> {
    const merchant = await this.repos.merchants.get(merchantId);
    if (!merchant) throw new Error('Merchant not found');
    const all = (await this.repos.sales.list({ where: [{ field: 'merchantId', op: 'eq', value: merchantId }] })).items;
    return buildRemittance(merchant, remittableSales(all, merchantId, periodStart, periodEnd), periodStart, periodEnd, {
      id: this.id('remit'),
      orgId: this.ctx.orgId,
      now: this.now(),
    });
  }

  /**
   * Saves a batch and locks its orders. All-or-nothing: if locking any order fails, the batch
   * and the locks already applied are rolled back.
   */
  saveRemittance(batch: RemittanceBatch): Promise<RemittanceBatch> {
    return this.tx.run(async (r) => {
      const ids = batch.saleIds ?? [];
      const sales = await Promise.all(ids.map((id) => r.sales.get(id)));
      if (batch.status !== 'reversed') assertNotLocked(sales, batch.id);
      const saved = await r.remittances.save(batch);
      if (saved.status !== 'reversed') {
        for (const sale of sales) {
          if (sale && sale.remittanceBatchId !== saved.id) {
            await r.sales.save({ ...sale, remittanceBatchId: saved.id });
          }
        }
      }
      await this.audit(
        r,
        'remittance_saved',
        'remittance',
        saved.id,
        `${saved.merchantName ?? saved.merchantId}: ${saved.orderCount} orders, net ${saved.netPayable}`
      );
      return saved;
    });
  }

  markRemittancePaid(batchId: string, reference: string): Promise<RemittanceBatch> {
    return this.tx.run(async (r) => {
      const batch = await this.requireBatch(r, batchId);
      const saved = await r.remittances.save(applyPaid(batch, reference, this.now()));
      await this.audit(r, 'remittance_paid', 'remittance', batchId, `Paid, reference ${saved.paymentReference}`);
      return saved;
    });
  }

  /** Reverses a batch and releases its orders so they can be remitted again. */
  reverseRemittance(batchId: string, reason: string): Promise<RemittanceBatch> {
    return this.tx.run(async (r) => {
      const batch = await this.requireBatch(r, batchId);
      const reversed = applyReversal(batch, reason, this.now());
      for (const id of batch.saleIds ?? []) {
        const sale = await r.sales.get(id);
        if (sale?.remittanceBatchId === batchId) {
          await r.sales.save({ ...sale, remittanceBatchId: undefined });
        }
      }
      const saved = await r.remittances.save(reversed);
      await this.audit(r, 'remittance_reversed', 'remittance', batchId, `Reversed: ${reversed.reversalReason}`);
      return saved;
    });
  }
}
