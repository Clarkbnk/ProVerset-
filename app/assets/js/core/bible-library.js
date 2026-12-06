/* Index de lecture commun au lecteur JYO et à la recherche. */
(function (PV) {
  'use strict';
  const directory = 'assets/reader/bible/';
  const files = new Map();
  let booksPending;
  const aliases = {
    1:['ge','gen'], 2:['ex'], 3:['lev'], 4:['nb','nom'], 5:['deut','dt'], 6:['jos'],
    19:['ps','psa','psaume'], 20:['pr','prov'], 21:['ec','eccl'], 22:['ct','cant'],
    23:['es','isa','isaie'], 24:['jer'], 40:['mt','mat','matt'], 41:['mc','mar'],
    42:['lc','lu'], 43:['jn','je'], 44:['ac'], 45:['ro','rom'], 46:['1 co','1 cor'],
    47:['2 co','2 cor'], 48:['ga'], 49:['ep','eph'], 50:['ph','phil'], 51:['col'],
    52:['1 th'], 53:['2 th'], 54:['1 tm'], 55:['2 tm'], 58:['he','heb'], 59:['jc','jac'],
    60:['1 pi'], 61:['2 pi'], 62:['1 jn'], 63:['2 jn'], 64:['3 jn'], 66:['ap','apo']
  };
  const stop = new Set(['a','au','aux','de','des','du','il','je','la','le','les','et','un','une','en','est','que','ce','sur','par','se','vous','nous']);
  const themes = {
    amour:['aime','aimer','charite','bien aime'],
    confiance:['confie','esperance','refuge','assurance'],
    courage:['fortifie','crains','fort','vaillant'],
    foi:['croit','croire','confiance','fidele'],
    paix:['repos','calme','paisible','tranquille'],
    pardon:['pardonne','misericorde','remission'],
    priere:['prie','invoque','supplication','demande']
  };

  async function json(file) {
    const response = await fetch(directory + file + '.json');
    if (!response.ok) throw Error('Texte biblique indisponible. Réessaie avec une connexion.');
    return response.json();
  }

  function books() { return booksPending ||= json('index').catch(error => { booksPending = null; throw error; }); }

  function chapters(book) {
    if (!files.has(book)) files.set(book, json(book).catch(error => { files.delete(book); throw error; }));
    return files.get(book);
  }

  function names(book) { return [PV.study.compact(book.name), ...(aliases[book.id] || [])]; }

  function bookMatches(input, list) {
    const q = PV.study.compact(input);
    if (!q) return [];
    const exact = list.filter(book => names(book).includes(q));
    return exact.length ? exact : list.filter(book => names(book).some(name => name.startsWith(q)));
  }

  function spokenNumber(input) {
    const phrase = PV.study.compact(input);
    if (/^\d+$/.test(phrase)) return Number(phrase);
    const units = ['zero','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize'];
    const words = phrase.split(' ').filter(word=>word!=='et');
    const hundred = words.findIndex(word=>word==='cent'||word==='cents');
    if (hundred>=0) {
      const multiplier = hundred===0 ? 1 : units.indexOf(words[0]);
      if (hundred>1 || multiplier<1 || multiplier>9) return NaN;
      return multiplier*100 + (hundred===words.length-1 ? 0 : spokenNumber(words.slice(hundred+1).join(' ')));
    }
    if (words.length===1 && units.includes(words[0])) return units.indexOf(words[0]);
    if (words[0]==='dix' && words.length===2 && units.indexOf(words[1])>=7 && units.indexOf(words[1])<=9) return 10+units.indexOf(words[1]);
    const fours = words[0]==='quatre' && ['vingt','vingts'].includes(words[1]);
    const tens = {vingt:20,trente:30,quarante:40,cinquante:50,soixante:60};
    const base = fours ? 80 : tens[words[0]];
    if (!base) return NaN;
    const rest = words.slice(fours?2:1);
    const tail = rest.length ? spokenNumber(rest.join(' ')) : 0;
    return tail >= 0 && tail <= (base >= 60 ? 19 : 9) ? base+tail : NaN;
  }

  function spokenReference(raw) {
    const match = raw.match(/^(.+?)\s+chapitre\s+(.+?)(?:[, ]+(?:du\s+)?versets?\s+(.+?)(?:\s+(?:à|au)\s+(?:verset\s+)?(.+))?)?$/iu);
    if (!match) return raw;
    const numbers=match.slice(2).map(part=>part===undefined?undefined:spokenNumber(part));
    if (numbers.some(Number.isNaN)) return raw;
    const [chapter,start,end]=numbers;
    return `${match[1]} ${chapter}` + (start===undefined?'':`:${start}`+(end===undefined?'':`-${end}`));
  }

  function parse(input, list) {
    const raw = spokenReference(input.trim());
    if (!raw) return null;
    const match = raw.match(/^((?:[1-3]\s*)?[^\d]+?)\s*(\d+)(?:(?:\s*[:.,]\s*|\s+)(\d+)(?:(?:\s*(?:[-–—à]|au)\s*|\s+)(\d+))?)?$/iu);
    if (!match) {
      const found = bookMatches(raw, list);
      return found.length ? { books:found } : null;
    }
    const found = bookMatches(match[1], list);
    if (found.length !== 1) return found.length ? { books:found } : null;
    const [book] = found;
    const chapter = Number(match[2]);
    const count = PV.versification[book.id - 1]?.[chapter - 1];
    if (!count) return { book, error:book.name + ' compte ' + book.chapters + ' chapitres.', field:'chapter' };
    const start = match[3] === undefined ? 1 : Number(match[3]);
    const end = match[4] === undefined ? (match[3] === undefined ? count : start) : Number(match[4]);
    if (start < 1 || start > count || end > count) return {
      book, chapter, count, error:book.name + ' ' + chapter + ' se termine au verset ' + count + '.',
      field:start < 1 || start > count ? 'start' : 'end'
    };
    if (end < start) return { book, chapter, count, error:'Le dernier verset doit suivre le premier.', field:'end' };
    return { book, chapter, start, end, count, chapterOnly:match[3] === undefined };
  }

  function referenceSeparator(input,list) {
    if (!/\d\s$/u.test(input) || /\bchapitre\b/iu.test(input)) return '';
    const parsed = parse(input,list);
    if (!parsed?.chapter || parsed.error) return '';
    if (parsed.chapterOnly) return ':';
    return parsed.start===parsed.end && !/\d\s*[-–—à]\s*\d|\d\s+au\s+\d/iu.test(input) &&
      !/\d+\s+\d+\s+\d+\s$/u.test(input) ? '-' : '';
  }

  async function passage(value) {
    const a = PV.study.address(value);
    if (!a) throw Error('Cette référence est en dehors de la Bible.');
    const [list, texts] = await Promise.all([books(), chapters(a.book)]);
    const book = list.find(item => item.id === a.book);
    const chapter = texts[a.chapter - 1];
    if (!chapter || a.end > chapter.length) throw Error('Vérifie la référence dans ce chapitre.');
    const ref = book.name + ' ' + a.chapter + ':' + a.start + (a.end === a.start ? '' : '–' + a.end);
    return { ...a, key:PV.study.refKey(a), ref, text:chapter.slice(a.start - 1,a.end).join(' '),
      chapterOnly:!!value.chapterOnly };
  }

  function tokens(text) { return text.split(' ').filter(word => word && !stop.has(word)); }

  function sameWord(word, candidate) {
    if (word === candidate) return true;
    if (word.length < 5 || candidate.length < 4) return false;
    if (candidate.startsWith(word) || word.startsWith(candidate)) return true;
    if (Math.abs(word.length - candidate.length) > 1) return false;
    let a = 0, b = 0, errors = 0;
    while (a < word.length && b < candidate.length) {
      if (word[a] === candidate[b]) { a++; b++; continue; }
      if (++errors > 1) return false;
      if (word.length >= candidate.length) a++;
      if (candidate.length >= word.length) b++;
    }
    return errors + word.length - a + candidate.length - b <= 1;
  }

  async function search(input, { book, testament, mode = 'auto', active = () => true } = {}) {
    const list = await books();
    const split = input.split(/\s+[—–-]\s+/);
    const qualifier = split.length > 1 ? bookMatches(split.at(-1),list) : [];
    if (qualifier.length === 1) { book = qualifier[0].id; input = split.slice(0,-1).join(' '); }
    const q = PV.study.compact(input);
    if (q.length < 2) return { items:[], unavailable:0 };
    const wanted = tokens(q);
    const similar = mode === 'auto' || mode === 'theme';
    const related = (themes[q] || []);
    const matchingBooks = list.filter(item => (!book || item.id === book) && (!testament || (item.id < 40 ? 'AT' : 'NT') === testament));
    const curated = new Set();
    if (similar) for (const p of PV.store.allPassages()) {
      if (p.translation === 'ls1910' && (PV.study.compact(p.category).includes(q) || p.themes?.some?.(tag => PV.study.compact(tag).includes(q))))
        curated.add([p.bookIndex,p.chapter,p.start].join('.'));
    }
    const all = [];
    let unavailable = 0, next = 0;
    async function scan() {
      while (active() && next < matchingBooks.length) {
        const item = matchingBooks[next++];
        let text;
        try { text = await chapters(item.id); } catch { unavailable++; continue; }
        if (!active()) return;
        for (const [ci, chapter] of text.entries()) {
          const normalizedChapter = chapter.map(PV.study.compact);
          for (const [vi, verse] of chapter.entries()) {
            const normalized = normalizedChapter[vi];
            const whole = (' ' + normalized + ' ').includes(' ' + q + ' ');
            const beginning = normalized.startsWith(q);
            const key = item.id + '.' + (ci+1) + '.' + (vi+1);
            let rank = mode === 'prefix' ? (beginning ? 12 : 0) : whole ? (beginning ? 12 : 10) : 0;
            if (similar && curated.has(key)) rank = Math.max(rank, 7);
            if (!rank && similar && related.some(word => (' ' + normalized + ' ').includes(' ' + word + ' '))) rank = 4;
            if (!rank && similar && wanted.length && mode !== 'theme') {
              const available = tokens(normalized);
              const matched = wanted.filter(word => available.some(candidate => sameWord(word,candidate))).length;
              if (matched === wanted.length || wanted.length > 3 && matched / wanted.length >= .8) rank = 2 + matched / wanted.length;
            }
            if (rank) all.push({ book:item.id, chapter:ci+1, start:vi+1, end:vi+1,
              key:key + '.' + (vi+1), ref:item.name + ' ' + (ci+1) + ':' + (vi+1), text:verse, rank });
            if (!whole && wanted.length>=2 && chapter[vi+1]) {
              const nextVerse = normalizedChapter[vi+1];
              const joined = ' ' + normalized + ' ' + nextVerse + ' ';
              const match = joined.indexOf(' ' + q + ' ');
              if (match>=0 && match<normalized.length && match+q.length>normalized.length && (mode!=='prefix'||match===0)) {
                all.push({book:item.id,chapter:ci+1,start:vi+1,end:vi+2,key:key+'.'+(vi+2),
                  ref:`${item.name} ${ci+1}:${vi+1}–${vi+2}`,text:verse+' '+chapter[vi+1],rank:match===0?12:11});
              }
            }
          }
        }
      }
    }
    await Promise.all(Array.from({ length:Math.min(6,matchingBooks.length) },scan));
    all.sort((a,b) => b.rank - a.rank || a.book - b.book || a.chapter - b.chapter || a.start - b.start);
    return { items:all.slice(0,100), total:all.length, unavailable };
  }

  PV.library = { books, chapters, bookMatches, parse, referenceSeparator, passage, search };
})(window.PV);
