/** Maps Daraja CheckoutRequestID → sale context until callback arrives. */
const pending = new Map<
  string,
  { orgId: string; saleId: string; amount: number; phone: string; createdAt: number }
>();

export function pendingStkSet(
  checkoutRequestId: string,
  ctx: { orgId: string; saleId: string; amount: number; phone: string }
): void {
  pending.set(checkoutRequestId, { ...ctx, createdAt: Date.now() });
}

export function pendingStkGet(checkoutRequestId: string) {
  return pending.get(checkoutRequestId);
}

export function pendingStkDelete(checkoutRequestId: string): void {
  pending.delete(checkoutRequestId);
}
