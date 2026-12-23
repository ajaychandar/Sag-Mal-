import type { Card } from './scheduler';

const request = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});

let db: IDBDatabase | undefined;
export const cards = new Map<string, Card>();
/** False when progress cannot be saved (some private browsing modes). */
export let persistent = true;

export async function load(): Promise<void> {
  try {
    const open = indexedDB.open('sagmal', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('cards', { keyPath: 'id' });
    db = await request(open);
    const all = await request<Card[]>(db.transaction('cards').objectStore('cards').getAll());
    for (const c of all) cards.set(c.id, c);
  } catch {
    persistent = false;
  }
}

export async function save(list: Card[]): Promise<void> {
  for (const c of list) cards.set(c.id, c);
  if (!db) return;
  try {
    const tx = db.transaction('cards', 'readwrite');
    for (const c of list) tx.objectStore('cards').put(c);
    await new Promise<void>((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = () => no(tx.error); });
  } catch {
    persistent = false;
  }
}
