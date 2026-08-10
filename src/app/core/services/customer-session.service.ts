import { Injectable, signal } from '@angular/core';
import { normalizePhone } from '../utils/phone.util';

const KEY = 'qbc_customer_phone_v1';

@Injectable({ providedIn: 'root' })
export class CustomerSessionService {
  readonly phone = signal<string | null>(null);

  constructor() {
    this.restore();
  }

  restore(): void {
    if (typeof sessionStorage === 'undefined') return;
    const p = sessionStorage.getItem(KEY)?.trim();
    this.phone.set(p || null);
  }

  setPhone(raw: string): void {
    const p = normalizePhone(raw);
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(KEY, p);
    this.phone.set(p);
  }

  clear(): void {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(KEY);
    this.phone.set(null);
  }
}
