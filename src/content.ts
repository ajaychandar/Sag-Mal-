import scenes from '../data/scenes_long.json';
import phrases from '../data/phrases.json';
import wordList from '../data/words.json';
import concepts from '../data/concepts.json';
import templates from '../data/templates.json';

export interface Exchange {
  id: string; they_say: string; your_goal: string; you_say: string; they_reply: string; grammar: string;
}
export const situations: Record<string, Exchange[][]> = scenes;
export { phrases, concepts };

export interface Word {
  id: string; word: string; type: string; en: string; theme: string;
  article?: string; plural?: string | null;
}

// Words that appear in the dialogues are taught first.
const spoken = new Set(Object.values(scenes).flat(2)
  .flatMap((x) => `${x.they_say} ${x.you_say} ${x.they_reply}`.split(/[^\p{L}]+/u))
  .map((w) => w.toLowerCase()));
const rank = (w: Word) => (spoken.has(w.word.toLowerCase()) ? 0 : 1);
export const words: Word[] = [...(wordList as Word[])].sort((a, b) => rank(a) - rank(b));

export interface Built { id: string; en: string; de: string }

const byId = new Map(words.map((w) => [w.id, w]));
const forms: Record<string, Record<string, string>> = templates.forms;

/** Every sentence each template allows. Only listed words are used. */
export const builder: Built[][] = templates.templates.map((t) => t.words.map((id) => {
  const w = byId.get(id)!;
  const en = w.en.split(' or ').pop()!;
  const article = /^[aeiou]/i.test(en) ? t.en.replace('a {x}', 'an {x}') : t.en;
  return {
    id: `${t.id}|${id}`,
    en: article.replace('{x}', en),
    de: t.de.replace('{x}', `${forms[t.form]![w.article!]} ${w.word}`),
  };
}));
