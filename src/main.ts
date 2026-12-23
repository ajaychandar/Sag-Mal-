import './style.css';
import { situations, phrases, words, concepts, builder, type Exchange, type Word } from './content';
import { dayOf, parseBackup, pick, rate, wordSession, conceptSession, type Rating } from './scheduler';
import * as store from './store';
import { hush, speak, watchVoice } from './speech';
import * as recorder from './recorder';

type Child = Node | string | false | undefined;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c): c is Node | string => !!c));
  return node;
}
const button = (label: string, onclick: () => void, className = '') =>
  el('button', { type: 'button', textContent: label, onclick, className });
const german = (text: string, className = 'de') => el('p', { className, lang: 'de', textContent: text });

const app = document.querySelector('#app')!;
const warning = el('p', { className: 'warn', hidden: true });
let noVoice = false;
let micRefused = false;

function show(...children: Child[]) {
  hush();
  recorder.discard();
  updateWarning();
  app.replaceChildren(warning, ...children.filter((c): c is Node | string => !!c));
  window.scrollTo(0, 0);
}

function updateWarning() {
  const notes = [
    noVoice && 'No German voice found. Add German in your phone\'s text-to-speech settings, then reload.',
    !store.persistent && 'Progress cannot be saved in this browser. Try a normal (not private) window.',
  ].filter(Boolean);
  warning.textContent = notes.join(' ');
  warning.hidden = notes.length === 0;
}

function home(message = '') {
  const today = dayOf(Date.now());
  const rows = Object.entries(situations).map(([name, positions]) => {
    const all = positions.flat();
    const seen = all.map((o) => store.cards.get(o.id)).filter((c) => c !== undefined);
    const due = seen.filter((c) => c.due <= today).length;
    const row = button('', () => startScene(name), 'situation');
    row.append(el('strong', { textContent: name }),
      el('span', { textContent: `${seen.length}/${all.length} seen · ${due} due` }));
    return row;
  });

  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  file.onchange = async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    try {
      const list = parseBackup(await chosen.text());
      await store.save(list);
      home(`Imported ${list.length} items.`);
    } catch (e) {
      home((e as Error).message);
    }
  };

  show(
    el('h1', { textContent: 'Sag mal' }),
    el('p', { className: 'muted', textContent: 'Pick a situation. Say your answer out loud before you reveal it.' }),
    ...rows,
    wordsRow(),
    builderRow(),
    conceptRow(),
    el('div', { className: 'row' },
      button('Export progress', exportProgress, 'quiet'),
      button('Import progress', () => file.click(), 'quiet')),
    file,
    el('p', { role: 'status', textContent: message }),
    el('p', { className: 'muted small', textContent: 'Prototype. The German has not been checked by a native speaker.' }),
  );
}

/** A single prompt to answer out loud. Words, sentences and grammar all use it. */
interface Drill {
  ids: string[]; label: string; prompt: string; answer: string; extra?: string; note?: string;
}

function menuRow(title: string, detail: string, onclick: () => void) {
  const row = button('', onclick, 'situation');
  row.append(el('strong', { textContent: title }), el('span', { textContent: detail }));
  return row;
}

const full = (w: Word) => (w.article ? `${w.article} ${w.word}` : w.word);

const wordDrills = (): Drill[] => wordSession(words, store.cards, Date.now()).map((w) => ({
  ids: [w.id],
  label: `Say it in German · ${w.theme === w.type ? w.type : `${w.type}, ${w.theme}`}`,
  prompt: w.en,
  answer: full(w),
  extra: w.plural ? `Plural: die ${w.plural}` : undefined,
}));

function wordsRow() {
  const learned = words.filter((w) => store.cards.has(w.id)).length;
  return menuRow('Words', `${learned}/${words.length} started · ${wordDrills().length} to do today`,
    () => drill('Words', wordDrills(), 0));
}

const builderDrills = (): Drill[] => builder.map((options) => {
  const s = pick(options, store.cards, Date.now());
  return { ids: [s.id], label: 'Build the sentence', prompt: s.en, answer: s.de };
});

function builderRow() {
  const total = builder.flat().length;
  const tried = builder.flat().filter((s) => store.cards.has(s.id)).length;
  return menuRow('Sentence builder', `${tried}/${total} sentences tried`,
    () => drill('Sentence builder', builderDrills(), 0));
}

const exchanges = new Map(Object.values(situations).flat(2).map((x) => [x.id, x]));

const conceptDrills = (): Drill[] => conceptSession(concepts, store.cards, Date.now()).map((c) => {
  const x = pick(c.exchanges.map((id) => exchanges.get(id)!), store.cards, Date.now());
  return {
    ids: [c.id, x.id], label: `${c.name} · They say: ${x.they_say}`, prompt: x.your_goal,
    answer: x.you_say, note: `${c.note} ${x.grammar}`,
  };
});

function conceptRow() {
  const n = conceptDrills().length;
  return menuRow('Grammar review', n ? `${n} to do today` : 'Nothing due. Play scenes to unlock more.',
    () => drill('Grammar review', conceptDrills(), 0));
}

function drill(title: string, queue: Drill[], index: number) {
  const d = queue[index];
  if (!d) {
    show(
      el('h1', { textContent: 'Done' }),
      el('p', { textContent: queue.length ? `${queue.length} cards practised.` : 'Nothing due right now.' }),
      button('Home', () => home(), 'primary'),
    );
    return;
  }
  const answer = el('div');
  const recording = el('div');
  const reveal = button('Reveal answer', () => {
    recorder.stop();
    reveal.remove();
    speak(d.answer);
    let rated = false;
    const rateIt = async (rating: Rating) => {
      if (rated) return;
      rated = true;
      const now = Date.now();
      await store.save(d.ids.map((id) => rate(store.cards.get(id), id, rating, now)));
      if (rating === 'again') queue.push(d);
      drill(title, queue, index + 1);
    };
    const note = el('p', { className: 'grammar', textContent: d.note ?? '', hidden: true });
    answer.append(
      german(d.answer),
      ...(d.extra ? [el('p', { className: 'muted', textContent: d.extra })] : []),
      button('▶ Hear it', () => speak(d.answer), 'quiet'),
      ...(d.note ? [button('Why?', () => { note.hidden = !note.hidden; }, 'quiet'), note] : []),
      el('div', { className: 'row' },
        button('Again', () => rateIt('again'), 'again'),
        button('Close', () => rateIt('close'), 'close'),
        button('Good', () => rateIt('good'), 'good')),
    );
  }, 'primary');
  show(
    el('div', { className: 'row top' },
      button('← Back', () => home(), 'quiet'),
      el('span', { className: 'muted', textContent: `${title} · ${index + 1} of ${queue.length}` })),
    el('p', { className: 'label', textContent: d.label }),
    el('p', { className: 'goal', textContent: d.prompt }),
    recording,
    reveal,
    answer,
  );
  recordControls(recording);
}

function exportProgress() {
  const body = JSON.stringify({ app: 'sagmal', version: 1, cards: [...store.cards.values()] });
  const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
  el('a', { href: url, download: 'sagmal-progress.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function startScene(name: string) {
  const now = Date.now();
  const queue: Exchange[] = situations[name]!.map((options) => pick(options, store.cards, now));
  exchange(name, queue, 0);
}

function exchange(name: string, queue: Exchange[], index: number) {
  const x = queue[index];
  if (!x) return finished(name, queue.length);

  const answer = el('div', { className: 'answer' });
  const recording = el('div', { className: 'recording' });
  const reveal = button('Reveal answer', () => {
    recorder.stop();
    reveal.remove();
    speak([x.you_say, x.they_reply]);
    const grammar = el('p', { className: 'grammar', textContent: x.grammar, hidden: true });
    let rated = false;
    const rateIt = async (rating: Rating) => {
      if (rated) return;
      rated = true;
      await store.save([rate(store.cards.get(x.id), x.id, rating, Date.now())]);
      if (rating === 'again') queue.push(x);
      exchange(name, queue, index + 1);
    };
    answer.append(
      el('p', { className: 'label', textContent: 'You could say' }),
      german(x.you_say),
      button('▶ Hear it', () => speak(x.you_say), 'quiet'),
      ...(x.they_reply ? [el('p', { className: 'label', textContent: 'They reply' }), german(x.they_reply),
        button('▶ Hear reply', () => speak(x.they_reply), 'quiet')] : []),
      button('Why?', () => { grammar.hidden = !grammar.hidden; }, 'quiet'),
      grammar,
      el('p', { className: 'muted small', textContent: 'Tap Good only if you said it before revealing.' }),
      el('div', { className: 'row' },
        button('Again', () => rateIt('again'), 'again'),
        button('Close', () => rateIt('close'), 'close'),
        button('Good', () => rateIt('good'), 'good')),
    );
  }, 'primary');

  show(
    el('div', { className: 'row top' },
      button('← Back', () => home(), 'quiet'),
      el('span', { className: 'muted', textContent: `${name} · ${index + 1} of ${queue.length}` })),
    el('p', { className: 'label', textContent: 'They say' }),
    german(x.they_say),
    el('div', { className: 'row' },
      button('▶ Play', () => speak(x.they_say), 'quiet'),
      button(phrases.repeat, () => speak([phrases.repeat, x.they_say]), 'quiet')),
    button(phrases.slower, () => speak([phrases.slower, x.they_say], 0.65), 'quiet wide'),
    el('p', { className: 'label', textContent: 'Your goal' }),
    el('p', { className: 'goal', textContent: x.your_goal }),
    recording,
    reveal,
    answer,
  );
  recordControls(recording);
  speak(x.they_say);
}

function recordControls(box: HTMLElement) {
  if (!recorder.canRecord() || micRefused) {
    box.append(el('p', { className: 'muted small', textContent: 'Recording is off. Just say it out loud.' }));
    return;
  }
  const player = el('audio', { controls: true, hidden: true });
  const toggle = button('● Record myself', async () => {
    if (recorder.isRecording()) return recorder.stop();
    hush();
    toggle.disabled = true;
    try {
      await recorder.start((url) => {
        player.src = url;
        player.hidden = false;
        toggle.textContent = '● Record again';
      });
      if (recorder.isRecording()) toggle.textContent = '■ Stop';
    } catch {
      micRefused = true;
      box.replaceChildren();
      recordControls(box);
    } finally {
      toggle.disabled = false;
    }
  }, 'quiet wide');
  box.append(toggle, player);
}

function finished(name: string, count: number) {
  show(
    el('h1', { textContent: 'Scene done' }),
    el('p', { textContent: `${count} exchanges in ${name}.` }),
    button('Play another', () => startScene(name), 'primary'),
    button('All situations', () => home(), 'quiet wide'),
  );
}

await store.load();
home();
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  navigator.storage?.persist?.();
}
watchVoice((found) => { noVoice = !found; updateWarning(); });
