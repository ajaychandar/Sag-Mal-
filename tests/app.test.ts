import { describe, expect, it } from 'vitest';
import { dayOf, parseBackup, pick, rate, wordSession, conceptSession, type Card } from '../src/scheduler';
import { situations, words, concepts, builder } from '../src/content';

const now = new Date(2026, 11, 22, 19, 0).getTime();
const today = dayOf(now);
const options = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const card = (id: string, due: number, seen = 0, level = 0): Card => ({ id, due, seen, level });
const map = (...c: Card[]) => new Map(c.map((x) => [x.id, x]));

describe('rating', () => {
  it('starts a new good answer at level 1, due in 3 days', () => {
    expect(rate(undefined, 'a', 'good', now)).toMatchObject({ level: 1, due: today + 3 });
  });
  it('keeps the level on close and resets on again', () => {
    const c = card('a', today, 0, 3);
    expect(rate(c, 'a', 'close', now)).toMatchObject({ level: 3, due: today + 14 });
    expect(rate(c, 'a', 'again', now)).toMatchObject({ level: 0, due: today + 1 });
  });
  it('stops at level 5', () => {
    expect(rate(card('a', today, 0, 5), 'a', 'good', now)).toMatchObject({ level: 5, due: today + 60 });
  });
  it('rolls the day over at local midnight', () => {
    expect(dayOf(new Date(2026, 11, 23, 0, 1).getTime())).toBe(today + 1);
  });
});

describe('picking', () => {
  it('takes the most overdue first', () => {
    expect(pick(options, map(card('a', today), card('b', today - 5)), now).id).toBe('b');
  });
  it('then an unseen one', () => {
    expect(pick(options, map(card('a', today + 1), card('b', today + 1)), now).id).toBe('c');
  });
  it('then the least recently seen', () => {
    const cards = map(card('a', today + 1, 30), card('b', today + 1, 10), card('c', today + 1, 20));
    expect(pick(options, cards, now).id).toBe('b');
  });
});

describe('backup', () => {
  it('round-trips', () => {
    const cards = [card('a', today)];
    expect(parseBackup(JSON.stringify({ app: 'sagmal', version: 1, cards }))).toEqual(cards);
  });
  it('rejects other files', () => {
    for (const bad of ['nope', '{}', '{"app":"sagmal","cards":[{"id":1}]}', 'null'])
      expect(() => parseBackup(bad)).toThrow('not a Sag mal backup');
  });
});

describe('content', () => {
  it('has 10 situations of 6 positions x 4 options with unique ids', () => {
    const all = Object.values(situations);
    expect(all).toHaveLength(10);
    expect(all.every((p) => p.length === 6 && p.every((o) => o.length === 4))).toBe(true);
    const flat = all.flat(2);
    expect(new Set(flat.map((x) => x.id)).size).toBe(240);
    expect(flat.every((x) => x.they_say && x.your_goal && x.you_say && x.grammar)).toBe(true);
  });
});

describe('words', () => {
  it('starts 5 new words a day, then none until tomorrow', () => {
    const first = wordSession(words, new Map(), now);
    expect(first).toHaveLength(5);
    const cards = map(...first.map((w) => rate(undefined, w.id, 'good', now)));
    expect(wordSession(words, cards, now)).toHaveLength(0);
    expect(wordSession(words, cards, now + 86_400_000)).toHaveLength(5);
  });
  it('has 1,024 unique ids that never clash with exchange ids', () => {
    expect(new Set(words.map((w) => w.id)).size).toBe(1024);
    const exchanges = new Set(Object.values(situations).flat(2).map((x) => x.id));
    expect(words.some((w) => exchanges.has(w.id))).toBe(false);
  });
});

describe('sentences and grammar', () => {
  it('builds correct articles', () => {
    const all = builder.flat().map((s) => s.de);
    for (const s of ['Ich hätte gern einen Kaffee.', 'Ich hätte gern ein Brötchen.',
      'Wie komme ich zur Post?', 'Wie komme ich zum Rathaus?', 'Ich habe kein Auto.', 'Wo ist die Kasse?'])
      expect(all).toContain(s);
    expect(all.some((s) => s.includes('undefined'))).toBe(false);
  });
  it('only tags exchanges that exist', () => {
    const ids = new Set(Object.values(situations).flat(2).map((x) => x.id));
    expect(concepts.every((c) => c.exchanges.every((id) => ids.has(id)))).toBe(true);
  });
  it('unlocks a concept once one of its exchanges is practised', () => {
    expect(conceptSession(concepts, new Map(), now)).toHaveLength(0);
    const cards = map(rate(undefined, 'Work/2d', 'good', now));
    expect(conceptSession(concepts, cards, now).map((c) => c.id)).toEqual(['concept:weil']);
  });
});
