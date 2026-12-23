// Leitner spaced repetition. Pure: the caller passes the time.
export const GAPS = [1, 3, 7, 14, 30, 60];
export type Rating = 'again' | 'close' | 'good';
export interface Card { id: string; level: number; due: number; seen: number; born?: number }

/** Local calendar day as a whole number. */
export function dayOf(now: number): number {
  const d = new Date(now);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

export function rate(card: Card | undefined, id: string, rating: Rating, now: number): Card {
  const old = card?.level ?? 0;
  const level = rating === 'good' ? Math.min(old + 1, GAPS.length - 1) : rating === 'close' ? old : 0;
  return { id, level, due: dayOf(now) + GAPS[level]!, seen: now, born: card?.born ?? dayOf(now) };
}

/** Most overdue, then unseen, then least recently seen. */
export function pick<T extends { id: string }>(
  options: T[], cards: Map<string, Card>, now: number, random: () => number = Math.random,
): T {
  const today = dayOf(now);
  const due = options
    .filter((o) => { const c = cards.get(o.id); return c !== undefined && c.due <= today; })
    .sort((a, b) => cards.get(a.id)!.due - cards.get(b.id)!.due);
  if (due[0]) return due[0];
  const unseen = options.filter((o) => !cards.has(o.id));
  if (unseen.length) return unseen[Math.floor(random() * unseen.length)]!;
  return [...options].sort((a, b) => cards.get(a.id)!.seen - cards.get(b.id)!.seen)[0]!;
}

export const NEW_WORDS_A_DAY = 5;

/** Due words (most overdue first), then new ones up to the daily limit. */
export function wordSession<T extends { id: string }>(
  words: T[], cards: Map<string, Card>, now: number,
): T[] {
  const today = dayOf(now);
  const due = words
    .filter((w) => { const c = cards.get(w.id); return c !== undefined && c.due <= today; })
    .sort((a, b) => cards.get(a.id)!.due - cards.get(b.id)!.due);
  const startedToday = words.filter((w) => cards.get(w.id)?.born === today).length;
  const fresh = words.filter((w) => !cards.has(w.id))
    .slice(0, Math.max(0, NEW_WORDS_A_DAY - startedToday));
  return [...due, ...fresh];
}

/** Concepts that are due, or newly unlocked by an exchange already practised. */
export function conceptSession<T extends { id: string; exchanges: string[] }>(
  concepts: T[], cards: Map<string, Card>, now: number,
): T[] {
  const today = dayOf(now);
  return concepts.filter((c) => {
    const card = cards.get(c.id);
    return card ? card.due <= today : c.exchanges.some((id) => cards.has(id));
  });
}

export function isCard(x: unknown): x is Card {
  const c = x as Card;
  return !!c && typeof c.id === 'string' && Number.isInteger(c.level) && c.level >= 0 &&
    c.level < GAPS.length && Number.isFinite(c.due) && Number.isFinite(c.seen);
}

export function parseBackup(text: string): Card[] {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error('That file is not a Sag mal backup.'); }
  const d = data as { app?: string; cards?: unknown[] };
  if (d?.app !== 'sagmal' || !Array.isArray(d.cards) || !d.cards.every(isCard))
    throw new Error('That file is not a Sag mal backup.');
  return d.cards;
}
