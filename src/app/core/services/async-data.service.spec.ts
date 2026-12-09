import { TestBed } from '@angular/core/testing';
import { provideFreshMemoryStack } from '../testing/test-bed-memory';
import { AsyncDataService } from './async-data.service';

describe('AsyncDataService (D-2 bridge)', () => {
  let api: AsyncDataService['api'];

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...provideFreshMemoryStack()] });
    api = TestBed.inject(AsyncDataService).api;
  });

  it('returns promises, never plain values', async () => {
    const p = api.getMerchants();
    expect(p instanceof Promise).toBeTrue();
    expect((await p).length).toBeGreaterThan(0);
  });

  it('turns thrown business-rule errors into rejections', async () => {
    await expectAsync(api.recordDelivery('missing', { cashCollected: 1 })).toBeRejectedWithError(
      'Order not found'
    );
  });

  it('completes later than the calling code, not synchronously', async () => {
    let done = false;
    const p = api.getMerchants().then(() => (done = true));
    expect(done).toBeFalse();
    await p;
    expect(done).toBeTrue();
  });
});
