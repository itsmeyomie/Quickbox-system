import { CONTRACT_CASES, ContractRow, createMemoryAdapter } from '@qbc/data-core';

describe('@qbc/data-core memory adapter contract', () => {
  for (const c of CONTRACT_CASES) {
    it(c.name, async () => {
      const adapter = createMemoryAdapter<{ items: ContractRow }>(['items']);
      await c.run(adapter);
    });
  }

  it('declares honest capabilities', () => {
    const a = createMemoryAdapter<{ items: ContractRow }>(['items']);
    expect(a.capabilities.transactions).toBeTrue();
    expect(a.capabilities.realtime).toBeFalse();
  });
});
