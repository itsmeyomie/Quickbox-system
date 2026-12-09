import {
  CallRecord,
  Ticket,
  MessageRecord,
  DashboardStats,
  DeliveryZone,
  Dispatch,
  DispatchManagerRun,
  Driver,
  Merchant,
  Organization,
  RemittanceBatch,
  Sale,
  SystemUser,
  UserProfile,
} from '../models';

export const DEMO_ORG_ID = 'org-demo-001';

export const DEMO_USERS: UserProfile[] = [
  {
    id: 'user-admin',
    email: 'admin@quickbox.test',
    displayName: 'Admin User',
    role: 'super_admin',
    orgId: DEMO_ORG_ID,
    portal: 'admin',
    active: true,
  },
  {
    id: 'user-merchant',
    email: 'merchant@quickbox.test',
    displayName: 'Demo Merchant',
    role: 'merchant_admin',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-001',
    portal: 'merchant',
    active: true,
  },
  {
    id: 'user-driver',
    email: 'driver@quickbox.test',
    displayName: 'John Driver',
    role: 'driver',
    orgId: DEMO_ORG_ID,
    driverId: 'driver-001',
    portal: 'driver',
    active: true,
  },
  {
    id: 'user-manager',
    email: 'manager@quickbox.test',
    displayName: 'Field Manager',
    role: 'field_manager',
    orgId: DEMO_ORG_ID,
    portal: 'manager',
    active: true,
  },
  {
    id: 'user-customer',
    email: 'customer@quickbox.test',
    displayName: 'Jane Wanjiku (customer)',
    role: 'customer',
    orgId: DEMO_ORG_ID,
    portal: 'customer',
    customerPhone: '+254711111101',
    active: true,
  },
];

export const DEMO_PASSWORD = 'QuickBox2026!';

export const DEMO_ORG: Organization = {
  id: DEMO_ORG_ID,
  name: 'QuickBox Courier Nairobi',
  currency: 'KES',
  timezone: 'Africa/Nairobi',
  createdAt: new Date().toISOString(),
};

export const DEMO_MERCHANTS: Merchant[] = [
  {
    id: 'merchant-001',
    orgId: DEMO_ORG_ID,
    name: 'Glow Beauty Kenya',
    contactName: 'Mary Akinyi',
    email: 'mary@glowbeauty.test',
    phone: '+254712000001',
    portalEnabled: true,
    active: true,
    codFeePercent: 2,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'merchant-002',
    orgId: DEMO_ORG_ID,
    name: 'TechHub Store',
    contactName: 'Peter Ochieng',
    email: 'peter@techhub.test',
    phone: '+254712000002',
    portalEnabled: true,
    active: true,
    codFeePercent: 2.5,
    createdAt: new Date().toISOString(),
  },
];

export const DEMO_DRIVERS: Driver[] = [
  {
    id: 'driver-001',
    orgId: DEMO_ORG_ID,
    name: 'John Kamau',
    phone: '+254712000101',
    vehicle: 'Motorcycle KBX 123A',
    active: true,
    ouId: 'ou-nairobi',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'driver-002',
    orgId: DEMO_ORG_ID,
    name: 'Grace Wanjiru',
    phone: '+254712000102',
    vehicle: 'Van KCE 456B',
    active: true,
    ouId: 'ou-nairobi',
    createdAt: new Date().toISOString(),
  },
];

function sale(
  partial: Partial<Sale> & Pick<Sale, 'id' | 'orderNumber' | 'status' | 'customerName'>
): Sale {
  const now = new Date().toISOString();
  const items = partial.lineItems ?? [
    { sku: 'GB-BRACELET', name: 'Copper Bracelet', quantity: 1, unitPrice: 2500 },
  ];
  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const deliveryFee = partial.deliveryFee ?? 200;
  const codAmount = partial.codAmount ?? subtotal;
  return {
    id: partial.id,
    orgId: DEMO_ORG_ID,
    orderNumber: partial.orderNumber,
    merchantId: partial.merchantId ?? 'merchant-001',
    merchantName: partial.merchantName ?? 'Glow Beauty Kenya',
    customerName: partial.customerName,
    customerPhone: partial.customerPhone ?? '+254700000000',
    deliveryAddress: partial.deliveryAddress ?? {
      line1: 'Westlands, Nairobi',
      city: 'Nairobi',
      zone: 'Westlands',
    },
    lineItems: items,
    status: partial.status,
    statusHistory: partial.statusHistory ?? [
      { status: 'pending', at: now, by: 'system' },
      ...(partial.status !== 'pending'
        ? [{ status: partial.status, at: now, by: 'system' }]
        : []),
    ],
    codAmount,
    deliveryFee,
    totalAmount: subtotal + deliveryFee,
    paymentMethod: partial.paymentMethod ?? 'cod',
    scheduledDate: partial.scheduledDate ?? new Date().toISOString().slice(0, 10),
    assignedDriverId: partial.assignedDriverId,
    assignedDriverName: partial.assignedDriverName,
    dispatchId: partial.dispatchId,
    zone: partial.zone ?? 'Westlands',
    trackingToken: partial.trackingToken ?? `trk-${partial.id}`,
    waybillPrinted: partial.waybillPrinted ?? false,
    source: partial.source ?? 'manual',
    createdAt: partial.createdAt ?? now,
    updatedAt: partial.updatedAt ?? now,
  };
}

export const DEMO_SALES: Sale[] = [
  sale({
    id: 'sale-001',
    orderNumber: 'QBC-NAI-000101',
    status: 'confirmed',
    customerName: 'Jane Wanjiku',
    customerPhone: '+254711111101',
    merchantId: 'merchant-001',
    lineItems: [{ sku: 'GB-BRACELET', name: 'Copper Bracelet', quantity: 1, unitPrice: 2500 }],
  }),
  sale({
    id: 'sale-002',
    orderNumber: 'QBC-NAI-000102',
    status: 'packed',
    customerName: 'David Otieno',
    customerPhone: '+254711111102',
    merchantId: 'merchant-002',
    merchantName: 'TechHub Store',
    zone: 'Kilimani',
    lineItems: [{ sku: 'TH-METER', name: 'Digital Angle Meter', quantity: 1, unitPrice: 4200 }],
    codAmount: 4200,
  }),
  sale({
    id: 'sale-003',
    orderNumber: 'QBC-NAI-000103',
    status: 'out_for_delivery',
    customerName: 'Faith Muthoni',
    assignedDriverId: 'driver-001',
    assignedDriverName: 'John Kamau',
    dispatchId: 'dispatch-001',
    lineItems: [{ sku: 'GB-RING', name: 'Owl Ring', quantity: 1, unitPrice: 1800 }],
    codAmount: 1800,
  }),
  sale({
    id: 'sale-004',
    orderNumber: 'QBC-NAI-000104',
    status: 'delivered',
    customerName: 'James Kariuki',
    assignedDriverId: 'driver-001',
    assignedDriverName: 'John Kamau',
    lineItems: [
      { sku: 'GB-BRACELET', name: 'Copper Bracelet', quantity: 1, unitPrice: 2500 },
      { sku: 'GB-RING', name: 'Owl Ring', quantity: 1, unitPrice: 1800 },
    ],
    codAmount: 3200,
  }),
  sale({
    id: 'sale-005',
    orderNumber: 'QBC-NAI-000105',
    status: 'pending',
    customerName: 'Linda Chebet',
    merchantId: 'merchant-001',
    lineItems: [{ sku: 'GB-RING', name: 'Owl Ring', quantity: 2, unitPrice: 1800 }],
    codAmount: 3600,
  }),
  sale({
    id: 'sale-006',
    orderNumber: 'QBC-MSA-000201',
    status: 'packed',
    customerName: 'Hassan Ali',
    customerPhone: '+254733333301',
    zone: 'Mombasa CBD',
    merchantId: 'merchant-001',
    lineItems: [{ sku: 'GB-BRACELET', name: 'Copper Bracelet', quantity: 1, unitPrice: 2500 }],
    codAmount: 4100,
  }),
];

export const DEMO_DISPATCHES: Dispatch[] = [
  {
    id: 'dispatch-001',
    orgId: DEMO_ORG_ID,
    name: 'Westlands Morning Run',
    date: new Date().toISOString().slice(0, 10),
    zone: 'Westlands',
    driverId: 'driver-001',
    driverName: 'John Kamau',
    saleIds: ['sale-003'],
    status: 'open',
    createdAt: new Date().toISOString(),
  },
];

const demoNow = new Date().toISOString();

export const DEMO_REMITTANCES: RemittanceBatch[] = [
  {
    id: 'remit-001',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-001',
    merchantName: 'Glow Beauty Kenya',
    periodStart: '2026-05-01',
    periodEnd: '2026-05-15',
    orderCount: 12,
    grossCod: 84_000,
    deliveryFees: 2400,
    codFees: 1680,
    netPayable: 79_920,
    status: 'draft',
    createdAt: demoNow,
  },
  {
    id: 'remit-002',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-002',
    merchantName: 'TechHub Store',
    periodStart: '2026-04-16',
    periodEnd: '2026-04-30',
    orderCount: 28,
    grossCod: 192_400,
    deliveryFees: 5600,
    codFees: 4810,
    netPayable: 181_990,
    status: 'paid',
    createdAt: demoNow,
  },
];

export const DEMO_MESSAGES: MessageRecord[] = [
  {
    id: 'msg-001',
    recipientPhone: '+254711111101',
    customerName: 'Jane Wanjiku',
    saleId: 'sale-001',
    orderNumber: 'QBC-NAI-000101',
    channel: 'sms',
    body: 'Hi Jane, your QuickBox parcel QBC-NAI-000101 is out for delivery today.',
    templateId: 'out_for_delivery',
    status: 'sent',
    senderName: 'Kevin Otieno',
    providerRef: 'demo-sms-001',
    createdAt: demoNow,
  },
];

const hoursAgo = (h: number): string => new Date(Date.now() - h * 3_600_000).toISOString();

export const DEMO_TICKETS: Ticket[] = [
  {
    id: 'tkt-demo01',
    orgId: 'org-quickbox',
    number: 'TKT-0001',
    subject: 'Parcel not delivered after 2 days',
    category: 'delivery_delay',
    priority: 'high',
    status: 'escalated',
    customerPhone: '+254711111102',
    customerName: 'David Otieno',
    orderNumber: 'QBC-NAI-000102',
    agent: 'Kevin Otieno',
    assignedTo: 'Supervisor',
    escalationLevel: 1,
    slaDueAt: hoursAgo(-3),
    firstResponseAt: hoursAgo(11),
    createdAt: hoursAgo(12),
    updatedAt: hoursAgo(5),
    events: [
      { at: hoursAgo(12), actor: 'Kevin Otieno', action: 'created', detail: 'Parcel not delivered after 2 days' },
      { at: hoursAgo(11), actor: 'Kevin Otieno', action: 'note', detail: 'Rider unreachable, will retry' },
      { at: hoursAgo(5), actor: 'Kevin Otieno', action: 'escalated', detail: 'To Supervisor: rider still not answering' },
    ],
  },
  {
    id: 'tkt-demo02',
    orgId: 'org-quickbox',
    number: 'TKT-0002',
    subject: 'COD amount different from the quote',
    category: 'cod_dispute',
    priority: 'normal',
    status: 'resolved',
    customerPhone: '+254711111101',
    customerName: 'Jane Wanjiku',
    agent: 'Kevin Otieno',
    assignedTo: 'Kevin Otieno',
    escalationLevel: 0,
    slaDueAt: hoursAgo(-10),
    firstResponseAt: hoursAgo(26),
    resolvedAt: hoursAgo(22),
    resolution: 'Merchant confirmed the corrected amount',
    createdAt: hoursAgo(27),
    updatedAt: hoursAgo(22),
    events: [
      { at: hoursAgo(27), actor: 'Kevin Otieno', action: 'created', detail: 'COD amount different from the quote' },
      { at: hoursAgo(26), actor: 'Kevin Otieno', action: 'note', detail: 'Called merchant' },
      { at: hoursAgo(22), actor: 'Kevin Otieno', action: 'resolved', detail: 'Merchant confirmed the corrected amount' },
    ],
  },
];

export const DEMO_CALLS: CallRecord[] = [
  {
    id: 'call-001',
    customerPhone: '+254711111101',
    customerName: 'Jane Wanjiku',
    saleId: 'sale-001',
    orderNumber: 'QBC-NAI-000101',
    disposition: 'confirmed',
    durationSec: 125,
    agentName: 'Kevin Otieno',
    notes: 'Confirmed gate code',
    createdAt: demoNow,
  },
  {
    id: 'call-002',
    customerPhone: '+254711111102',
    customerName: 'David Otieno',
    disposition: 'no_answer',
    durationSec: 32,
    agentName: 'Kevin Otieno',
    createdAt: demoNow,
  },
  {
    id: 'call-003',
    customerPhone: '+254733333301',
    customerName: 'Hassan Ali',
    orderNumber: 'QBC-NAI-000201',
    disposition: 'callback',
    agentName: 'Mary Wambui',
    notes: 'Asked to call back after 5pm',
    createdAt: demoNow,
  },
];

export const DEMO_SYSTEM_USERS: SystemUser[] = [
  {
    id: 'su-admin',
    email: 'admin@quickbox.test',
    displayName: 'Admin User',
    role: 'super_admin',
    active: true,
    lastLoginAt: demoNow,
  },
  {
    id: 'su-ops',
    email: 'ops@quickbox.test',
    displayName: 'Ops Lead',
    role: 'operations_manager',
    active: true,
    lastLoginAt: demoNow,
  },
  {
    id: 'su-cc',
    email: 'callcenter@quickbox.test',
    displayName: 'Call Center 1',
    role: 'call_center',
    active: true,
  },
  {
    id: 'su-acct',
    email: 'finance@quickbox.test',
    displayName: 'Finance',
    role: 'accountant',
    active: false,
    lastLoginAt: demoNow,
  },
];

export const DEMO_ZONES: DeliveryZone[] = [
  { id: 'zone-westlands', name: 'Westlands', active: true },
  { id: 'zone-kilimani', name: 'Kilimani', active: true },
  { id: 'zone-mombasa-cbd', name: 'Mombasa CBD', active: true },
];

export const DEMO_DISPATCH_RUNS: DispatchManagerRun[] = [
  {
    id: 'dmr-001',
    startedAt: demoNow,
    status: 'completed',
    assignedCount: 3,
    paused: false,
  },
];

export function computeDashboardStats(sales: Sale[], drivers: Driver[], merchants: Merchant[]): DashboardStats {
  const today = new Date().toISOString().slice(0, 10);
  const todaySales = sales.filter((s) => s.createdAt.slice(0, 10) === today || s.scheduledDate === today);
  return {
    ordersToday: todaySales.length,
    deliveredToday: sales.filter((s) => s.status === 'delivered' && s.updatedAt.slice(0, 10) === today).length,
    failedToday: sales.filter((s) => s.status === 'failed' && s.updatedAt.slice(0, 10) === today).length,
    pendingDispatch: sales.filter((s) => ['confirmed', 'packed'].includes(s.status)).length,
    codCollectedToday: sales
      .filter((s) => s.status === 'delivered' && s.updatedAt.slice(0, 10) === today)
      .reduce((sum, s) => sum + s.codAmount, 0),
    codExpectedToday: todaySales.filter((s) => s.paymentMethod === 'cod').reduce((sum, s) => sum + s.codAmount, 0),
    activeDrivers: drivers.filter((d) => d.active).length,
    activeMerchants: merchants.filter((m) => m.active).length,
  };
}
