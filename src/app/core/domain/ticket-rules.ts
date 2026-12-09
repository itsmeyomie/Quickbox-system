/**
 * Customer-care ticket rules: lifecycle, SLA clock and escalation.
 * Pure functions only: no database, no clock, no randomness, so they can be tested exactly and
 * reused by the server API later.
 */
import {
  EscalationLevel,
  Ticket,
  TicketCategory,
  TicketEvent,
  TicketPriority,
} from '../models';

/** Hours allowed to resolve a ticket, by priority. */
export const SLA_HOURS: Record<TicketPriority, number> = {
  urgent: 2,
  high: 8,
  normal: 24,
  low: 72,
};

export const ESCALATION_QUEUES: Record<EscalationLevel, string> = {
  0: 'Agent',
  1: 'Supervisor',
  2: 'Manager',
};

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
  delivery_delay: 'Delivery delay',
  failed_delivery: 'Failed delivery',
  wrong_item: 'Wrong or damaged item',
  cod_dispute: 'COD amount dispute',
  payment: 'Payment or refund',
  rider_conduct: 'Rider conduct',
  other: 'Other',
};

const HOUR = 3_600_000;
const addHours = (iso: string, hours: number): string => new Date(new Date(iso).getTime() + hours * HOUR).toISOString();

export interface TicketContext {
  orgId: string;
  actor: string;
  now: string;
  id: string;
  number: string;
}

export interface NewTicket {
  subject: string;
  description?: string;
  category: TicketCategory;
  priority: TicketPriority;
  customerPhone: string;
  customerName?: string;
  saleId?: string;
  orderNumber?: string;
  callId?: string;
}

const isOpen = (t: Pick<Ticket, 'status'>): boolean => t.status !== 'resolved' && t.status !== 'closed';

function event(t: Ticket, actor: string, now: string, action: TicketEvent['action'], detail?: string): Ticket {
  const e: TicketEvent = { at: now, actor, action };
  if (detail) e.detail = detail;
  return { ...t, updatedAt: now, events: [...t.events, e] };
}

export function createTicket(input: NewTicket, ctx: TicketContext): Ticket {
  const subject = input.subject.trim();
  if (subject.length < 3) throw new Error('Give the ticket a short subject');
  if (!input.customerPhone.trim()) throw new Error('A customer phone number is required');
  const t: Ticket = {
    id: ctx.id,
    orgId: ctx.orgId,
    number: ctx.number,
    subject,
    category: input.category,
    priority: input.priority,
    status: 'open',
    customerPhone: input.customerPhone.trim(),
    agent: ctx.actor,
    assignedTo: ctx.actor,
    escalationLevel: 0,
    slaDueAt: addHours(ctx.now, SLA_HOURS[input.priority]),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    events: [],
  };
  if (input.description?.trim()) t.description = input.description.trim();
  if (input.customerName?.trim()) t.customerName = input.customerName.trim();
  if (input.saleId) t.saleId = input.saleId;
  if (input.orderNumber) t.orderNumber = input.orderNumber;
  if (input.callId) t.callId = input.callId;
  return event(t, ctx.actor, ctx.now, 'created', subject);
}

/** Adds a note. The first note by anyone counts as the first response. */
export function addNote(t: Ticket, text: string, actor: string, now: string): Ticket {
  if (!isOpen(t)) throw new Error('Only open tickets can take notes. Reopen it first.');
  if (!text.trim()) throw new Error('Write a note first');
  const next = event(t, actor, now, 'note', text.trim());
  return next.firstResponseAt ? next : { ...next, firstResponseAt: now };
}

export function startWork(t: Ticket, actor: string, now: string): Ticket {
  if (t.status !== 'open' && t.status !== 'escalated') throw new Error('Only open or escalated tickets can be started');
  const next = event({ ...t, status: 'in_progress', assignedTo: actor }, actor, now, 'in_progress');
  return next.firstResponseAt ? next : { ...next, firstResponseAt: now };
}

/**
 * Moves a ticket up one level (agent → supervisor → manager) with a required reason.
 * The SLA clock restarts at half the priority's normal window, because it is already late or hard.
 */
export function escalateTicket(t: Ticket, reason: string, actor: string, now: string, automatic = false): Ticket {
  if (!isOpen(t)) throw new Error('Only open tickets can be escalated');
  if (t.escalationLevel >= 2) throw new Error('Already with the manager, the highest level');
  if (!automatic && reason.trim().length < 5) throw new Error('Explain why this is being escalated');
  const level = (t.escalationLevel + 1) as EscalationLevel;
  const next: Ticket = {
    ...t,
    status: 'escalated',
    escalationLevel: level,
    assignedTo: ESCALATION_QUEUES[level],
    slaDueAt: addHours(now, SLA_HOURS[t.priority] / 2),
  };
  return event(next, actor, now, automatic ? 'auto_escalated' : 'escalated', `To ${ESCALATION_QUEUES[level]}: ${reason.trim()}`);
}

export function resolveTicket(t: Ticket, resolution: string, actor: string, now: string): Ticket {
  if (!isOpen(t)) throw new Error('This ticket is already resolved');
  if (resolution.trim().length < 5) throw new Error('Describe how it was resolved');
  const next: Ticket = { ...t, status: 'resolved', resolvedAt: now, resolution: resolution.trim() };
  const withEvent = event(next, actor, now, 'resolved', resolution.trim());
  return withEvent.firstResponseAt ? withEvent : { ...withEvent, firstResponseAt: now };
}

export function closeTicket(t: Ticket, actor: string, now: string): Ticket {
  if (t.status !== 'resolved') throw new Error('Resolve the ticket before closing it');
  return event({ ...t, status: 'closed' }, actor, now, 'closed');
}

export function reopenTicket(t: Ticket, reason: string, actor: string, now: string): Ticket {
  if (isOpen(t)) throw new Error('This ticket is not closed');
  if (reason.trim().length < 5) throw new Error('Explain why it is being reopened');
  const { resolvedAt: _r, resolution: _s, ...rest } = t;
  return event(
    { ...rest, status: 'open', slaDueAt: addHours(now, SLA_HOURS[t.priority]) },
    actor,
    now,
    'reopened',
    reason.trim()
  );
}

export type SlaState = 'ok' | 'due_soon' | 'overdue' | 'done';

/** due_soon = less than a quarter of the window left, or under an hour. */
export function slaState(t: Pick<Ticket, 'status' | 'slaDueAt' | 'createdAt' | 'priority'>, now: string): SlaState {
  if (!isOpen(t)) return 'done';
  const left = new Date(t.slaDueAt).getTime() - new Date(now).getTime();
  if (left < 0) return 'overdue';
  const window = SLA_HOURS[t.priority] * HOUR;
  return left < Math.max(HOUR, window / 4) ? 'due_soon' : 'ok';
}

/** Escalates every open, overdue ticket that is not already with the manager. Returns only the changed tickets. */
export function autoEscalate(tickets: Ticket[], now: string): Ticket[] {
  return tickets
    .filter((t) => isOpen(t) && t.escalationLevel < 2 && slaState(t, now) === 'overdue')
    .map((t) => escalateTicket(t, 'SLA time ran out', 'System', now, true));
}

export const isTicketOpen = isOpen;
