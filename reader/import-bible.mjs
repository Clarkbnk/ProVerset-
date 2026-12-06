import { readFile, mkdir, writeFile } from 'node:fs/promises';

const output = new URL('../app/assets/reader/bible/', import.meta.url);
const source = process.argv[2] || new URL('../app/tools/ls1910_raw.json', import.meta.url);
const raw = JSON.parse(await readFile(source, 'utf8'));
if (raw.abbreviation !== 'ls1910' || raw.books?.length !== 66) throw Error('Édition Louis Segond 1910 complète attendue.');
const books = [];
const files = [];
for (const [index, book] of raw.books.entries()) {
  const id = index + 1;
  if (Number(book.nr) !== id || !book.name || !book.chapters?.length) throw Error('Ordre biblique invalide : ' + id);
  const chapters = book.chapters.map((chapter, chapterIndex) => {
    if (Number(chapter.chapter) !== chapterIndex + 1 || !chapter.verses.length) throw Error('Chapitre invalide : ' + book.name);
    return chapter.verses.map((verse, verseIndex) => {
      if (Number(verse.verse) !== verseIndex + 1 || typeof verse.text !== 'string' || !verse.text.trim()) {
        throw Error('Verset invalide : ' + book.name + ' ' + chapter.chapter + ':' + verse.verse);
      }
      return verse.text;
    });
  });
  books.push({ id, name: book.name, chapters: chapters.length });
  files.push([id + '.json', chapters]);
}
await mkdir(output, { recursive: true });
await Promise.all(files.concat([['index.json', books]]).map(([name, value]) => writeFile(new URL(name, output), JSON.stringify(value))));
console.log(`${books.length} livres · ${books.reduce((total, book) => total + book.chapters, 0)} chapitres`);
