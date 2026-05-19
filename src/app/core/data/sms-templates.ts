export interface SmsTemplate {
  id: string;
  label: string;
  body: string;
}

/** Placeholders: {customerName}, {orderNumber}, {codAmount}, {trackingUrl} */
export const SMS_TEMPLATES: SmsTemplate[] = [
  {
    id: 'order_confirm',
    label: 'Order confirmation',
    body: 'Hi {customerName}, QuickBox received order {orderNumber}. We will call before delivery. Track: {trackingUrl}',
  },
  {
    id: 'out_for_delivery',
    label: 'Out for delivery',
    body: 'Hi {customerName}, your QuickBox parcel {orderNumber} is out for delivery today. COD: KES {codAmount}.',
  },
  {
    id: 'delivery_failed',
    label: 'Delivery attempt failed',
    body: 'Hi {customerName}, we could not deliver {orderNumber} today. Please call us or reply to reschedule.',
  },
  {
    id: 'callback',
    label: 'Callback request',
    body: 'Hi {customerName}, QuickBox tried to reach you about order {orderNumber}. Please call us back when convenient.',
  },
];
