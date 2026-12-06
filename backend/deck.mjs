import { readFile, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const window = {};
runInNewContext(await readFile(new URL('../app/assets/js/data/corpus700.js', import.meta.url), 'utf8'), { window });
const rows = [];
const passages = window.PV_CORPUS_V05.filter(p => p.modes.reference && p.refOptions && p.excerpt);
for (const passage of passages) {
  const { id, ref, book, chapter, start, bookIndex, excerpt } = passage;
  const unique = [...new Set([book, ...passage.refOptions.books])].slice(0, 4);
  if (unique.length < 3) continue;
  const offset = Number(id.slice(-4)) % unique.length;
  const options = [...unique.slice(offset), ...unique.slice(0, offset)];
  rows.push({ id, reference: ref, book: String(bookIndex), chapter, verse: start,
    content: { prompt: 'Quel est le livre de ce passage ?', text: excerpt, visible: excerpt, options, answer: options.indexOf(book) } });
  if (passage.modes.mots && passage.motsData?.keys?.length) {
    const correct = passage.motsData.keys[0];
    const normalized = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const expected = new Set(excerpt.split(/[^\p{L}\p{M}]+/u).filter(Boolean).map(normalized));
    if (!expected.has(normalized(correct))) continue;
    const choices = [...new Set(passage.motsData.options.filter(word => !expected.has(normalized(word))))].slice(0, 7);
    if (choices.length < 3) continue;
    choices.splice(Number(id.slice(-4)) % (choices.length + 1), 0, correct);
    rows.push({ id: id + '-mots', reference: ref, book: String(bookIndex), chapter, verse: start,
      content: { prompt: 'Quel mot appartient à cet extrait ?', text: excerpt, visible: ref, options: choices, answer: choices.indexOf(correct) } });
  }
}

const chunk = 80;
for (let from = 0; from < rows.length; from += chunk) {
const escaped = JSON.stringify(rows.slice(from, from + chunk)).replaceAll("'", "''");
const sql = `insert into proversets.deck(id,reference,book,chapter,verse,content)
select id,reference,book,chapter,verse,content from jsonb_to_recordset('${escaped}'::jsonb)
as x(id text,reference text,book text,chapter integer,verse integer,content jsonb)
on conflict(id) do update set content=excluded.content,reference=excluded.reference,book=excluded.book,chapter=excluded.chapter,verse=excluded.verse;`;
await writeFile(new URL('deck.generated.' + (from / chunk) + '.sql', import.meta.url), sql);
}
console.log(rows.length + ' questions validées pour les défis à distance.');
