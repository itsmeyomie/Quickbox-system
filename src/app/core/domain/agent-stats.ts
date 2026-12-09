/**
 * Customer-care agent performance, worked out from the call log and tickets.
 * Pure: pass the data and the current time; nothing is read from anywhere else.
 */
import { CallRecord, Ticket } from '../models';
import { isTicketOpen, slaState } from './ticket-rules';

export interface AgentStats {
  agent: string;
  calls: number;
  answered: number;
  /** Percentage 0-100 of calls that reached the customer. */
  answerRate: number;
  avgCallSec: number;
  /** Orders confirmed on a call. */
  confirmed: number;
  callbacksOwed: number;
  ticketsOpened: number;
  ticketsResolved: number;
  escalated: number;
  /** Percentage 0-100 of the agent's tickets that had to be escalated. */
  escalationRate: number;
  /** Average hours from ticket creation to resolution; null if none resolved. */
  avgResolutionHours: number | null;
  /** Average minutes to first response; null if none responded. */
  avgFirstResponseMin: number | null;
  overdueOpen: number;
}

const pct = (n: number, d: number): number => (d > 0 ? Math.round((n / d) * 100) : 0);
const avg = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Agents with no activity in the period are left out. Sorted by calls handled plus tickets resolved. */
export function agentPerformance(calls: CallRecord[], tickets: Ticket[], now: string): AgentStats[] {
  const names = new Set<string>([...calls.map((c) => c.agentName), ...tickets.map((t) => t.agent)]);
  const out: AgentStats[] = [];
  for (const agent of names) {
    if (!agent) continue;
    const myCalls = calls.filter((c) => c.agentName === agent);
    const myTickets = tickets.filter((t) => t.agent === agent);
    const answered = myCalls.filter((c) => c.disposition === 'answered' || c.disposition === 'confirmed').length;
    const durations = myCalls.map((c) => c.durationSec).filter((d): d is number => typeof d === 'number' && d > 0);
    const resolved = myTickets.filter((t) => t.resolvedAt);
    const responded = myTickets.filter((t) => t.firstResponseAt);
    const escalated = myTickets.filter((t) => t.escalationLevel > 0).length;
    const resHours = avg(resolved.map((t) => (new Date(t.resolvedAt!).getTime() - new Date(t.createdAt).getTime()) / 3_600_000));
    const respMin = avg(responded.map((t) => (new Date(t.firstResponseAt!).getTime() - new Date(t.createdAt).getTime()) / 60_000));
    out.push({
      agent,
      calls: myCalls.length,
      answered,
      answerRate: pct(answered, myCalls.length),
      avgCallSec: Math.round(avg(durations) ?? 0),
      confirmed: myCalls.filter((c) => c.disposition === 'confirmed').length,
      callbacksOwed: myCalls.filter((c) => c.disposition === 'callback').length,
      ticketsOpened: myTickets.length,
      ticketsResolved: resolved.length,
      escalated,
      escalationRate: pct(escalated, myTickets.length),
      avgResolutionHours: resHours === null ? null : Math.round(resHours * 10) / 10,
      avgFirstResponseMin: respMin === null ? null : Math.round(respMin),
      overdueOpen: myTickets.filter((t) => isTicketOpen(t) && slaState(t, now) === 'overdue').length,
    });
  }
  return out.sort((a, b) => b.calls + b.ticketsResolved - (a.calls + a.ticketsResolved) || a.agent.localeCompare(b.agent));
}

/** Team-level totals for the headline cards. */
export function teamTotals(stats: AgentStats[]): {
  calls: number;
  answerRate: number;
  ticketsResolved: number;
  escalationRate: number;
  overdueOpen: number;
} {
  const calls = stats.reduce((n, s) => n + s.calls, 0);
  const answered = stats.reduce((n, s) => n + s.answered, 0);
  const opened = stats.reduce((n, s) => n + s.ticketsOpened, 0);
  const escalated = stats.reduce((n, s) => n + s.escalated, 0);
  return {
    calls,
    answerRate: pct(answered, calls),
    ticketsResolved: stats.reduce((n, s) => n + s.ticketsResolved, 0),
    escalationRate: pct(escalated, opened),
    overdueOpen: stats.reduce((n, s) => n + s.overdueOpen, 0),
  };
}
