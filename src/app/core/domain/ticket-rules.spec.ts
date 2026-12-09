import { agentPerformance, teamTotals } from './agent-stats';
import {
  addNote,
  autoEscalate,
  closeTicket,
  createTicket,
  escalateTicket,
  reopenTicket,
  resolveTicket,
  slaState,
  startWork,
} from './ticket-rules';
import { CallRecord, Ticket } from '../models';

const T0 = '2026-12-09T08:00:00.000Z';
const at = (h: number) => new Date(new Date(T0).getTime() + h * 3_600_000).toISOString();
const make = (over: Partial<Parameters<typeof createTicket>[0]> = {}, actor = 'Amina'): Ticket =>
  createTicket(
    { subject: 'Parcel late', category: 'delivery_delay', priority: 'normal', customerPhone: '+254700000000', ...over },
    { orgId: 'o1', actor, now: T0, id: 't1', number: 'TKT-0001' }
  );

describe('ticket rules', () => {
  it('creates an open ticket with an SLA by priority', () => {
    const t = make({ priority: 'urgent' });
    expect(t.status).toBe('open');
    expect(t.slaDueAt).toBe(at(2));
    expect(t.events[0].action).toBe('created');
  });

  it('rejects a missing subject or phone', () => {
    expect(() => make({ subject: ' ' })).toThrow();
    expect(() => make({ customerPhone: '' })).toThrow();
  });

  it('first note sets first response once', () => {
    const a = addNote(make(), 'Called rider', 'Amina', at(1));
    const b = addNote(a, 'Again', 'Amina', at(2));
    expect(a.firstResponseAt).toBe(at(1));
    expect(b.firstResponseAt).toBe(at(1));
  });

  it('escalates agent to supervisor to manager, then refuses', () => {
    const s = escalateTicket(make(), 'Customer angry', 'Amina', at(3));
    expect(s.escalationLevel).toBe(1);
    expect(s.assignedTo).toBe('Supervisor');
    expect(s.status).toBe('escalated');
    expect(s.slaDueAt).toBe(at(3 + 12));
    const m = escalateTicket(s, 'Still unresolved', 'Sam', at(4));
    expect(m.assignedTo).toBe('Manager');
    expect(() => escalateTicket(m, 'More', 'Sam', at(5))).toThrow();
  });

  it('needs a reason to escalate by hand', () => {
    expect(() => escalateTicket(make(), 'no', 'Amina', at(1))).toThrow();
  });

  it('resolves, closes, and reopens with a reason', () => {
    const r = resolveTicket(startWork(make(), 'Amina', at(1)), 'Rider redelivered', 'Amina', at(5));
    expect(r.status).toBe('resolved');
    const c = closeTicket(r, 'Amina', at(6));
    expect(c.status).toBe('closed');
    expect(() => closeTicket(make(), 'Amina', at(1))).toThrow();
    const re = reopenTicket(c, 'Customer says not received', 'Amina', at(7));
    expect(re.status).toBe('open');
    expect(re.resolution).toBeUndefined();
    expect(() => addNote(c, 'x', 'Amina', at(8))).toThrow();
  });

  it('computes SLA state', () => {
    const t = make();
    expect(slaState(t, at(1))).toBe('ok');
    expect(slaState(t, at(20))).toBe('due_soon');
    expect(slaState(t, at(25))).toBe('overdue');
    expect(slaState(resolveTicket(t, 'Resolved ok', 'A', at(2)), at(99))).toBe('done');
  });

  it('auto-escalates only overdue open tickets below manager level', () => {
    const late = make();
    const fine = { ...make(), id: 't2' };
    const changed = autoEscalate([late, fine], at(25));
    expect(changed.length).toBe(2);
    expect(changed[0].events.at(-1)?.action).toBe('auto_escalated');
    expect(autoEscalate([late], at(1))).toEqual([]);
  });
});

describe('agent performance', () => {
  const call = (agentName: string, disposition: CallRecord['disposition'], durationSec?: number): CallRecord => ({
    id: Math.random().toString(),
    customerPhone: '1',
    disposition,
    agentName,
    durationSec,
    createdAt: T0,
  });

  it('counts calls, answer rate and average duration', () => {
    const s = agentPerformance(
      [call('Amina', 'answered', 60), call('Amina', 'no_answer'), call('Amina', 'confirmed', 120), call('Bob', 'callback')],
      [],
      T0
    );
    const a = s.find((x) => x.agent === 'Amina')!;
    expect(a.calls).toBe(3);
    expect(a.answerRate).toBe(67);
    expect(a.avgCallSec).toBe(90);
    expect(a.confirmed).toBe(1);
    expect(s.find((x) => x.agent === 'Bob')!.callbacksOwed).toBe(1);
  });

  it('measures ticket speed, escalation and overdue', () => {
    const fast = resolveTicket(addNote(make(), 'On it', 'Amina', at(0.5)), 'Fixed it now', 'Amina', at(4));
    const esc = escalateTicket({ ...make(), id: 't2' }, 'Needs a supervisor', 'Amina', at(1));
    const s = agentPerformance([], [fast, esc], at(30))[0];
    expect(s.ticketsOpened).toBe(2);
    expect(s.ticketsResolved).toBe(1);
    expect(s.avgResolutionHours).toBe(4);
    expect(s.avgFirstResponseMin).toBe(30);
    expect(s.escalationRate).toBe(50);
    expect(s.overdueOpen).toBe(1);
    const t = teamTotals([s]);
    expect(t.ticketsResolved).toBe(1);
    expect(t.overdueOpen).toBe(1);
  });
});
