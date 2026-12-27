/* Suivi personnel. Les preuves de jeu et les lectures déclarées gardent leur origine. */
(function (PV) {
  'use strict';
  const DAY = 86400000;
  const MIN_POOL = 10;
  const SKILLS = ['reference', 'recitation'];
  const STATES = { pending:'À mémoriser', weak:'À renforcer', acquired:'Acquis', mastered:'Maîtrisé' };

  function data() {
    const storage = PV.store.state.bibleStudy ||= {};
    const profile = PV.online?.account?.id || 'local';
    return storage[profile] ||= { passages:{}, readings:[], plans:[], tasks:[], events:[], cycle:1 };
  }

  function address(input) {
    const book = Number(input?.bookIndex || input?.book);
    const chapter = Number(input?.chapter);
    const start = Number(input?.start || input?.verse || 1);
    const end = Number(input?.end || start);
    const count = PV.versification?.[book - 1]?.[chapter - 1];
    if (![book, chapter, start, end].every(Number.isInteger) || !count || start < 1 || end < start || end > count) return null;
    return { book, chapter, start, end };
  }

  function refKey(a) { return [a.book, a.chapter, a.start, a.end].join('.'); }
  function compact(text) { return PV.util.normalizeText(String(text || '')); }

  function gameKey(passage) {
    const a = address(passage);
    if (!a) return null;
    const full = compact(passage.text);
    const excerpt = compact(passage.excerpt || passage.text);
    return refKey(a) + (full !== excerpt ? '~' + passage.id : '');
  }

  function stored(key) { return key ? data().passages[key] || null : null; }

  function fresh(a, key, {ref, text, passageId}, at) {
    return {
      ...a, key, ref, text, passageId:passageId || null, at, status:null, uses:{}, meditations:[],
      practice:0, testCount:0, attempts:[], alerts:{}
    };
  }

  function gameRow(passage, create = false, at = Date.now()) {
    const key = gameKey(passage);
    if (!key) return null;
    const row = stored(key);
    if (row || !create) return row;
    return data().passages[key] = fresh(address(passage), key, {
      ref:passage.ref, text:passage.excerpt || passage.text, passageId:passage.id
    }, at);
  }

  function save() { PV.store.emit('bible-study'); }

  function add(input, use) {
    const a = address(input);
    if (!a) return null;
    const key = input.key || (input.id ? gameKey(input) : refKey(a));
    if (!key) return null;
    const row = stored(key) || (data().passages[key] = fresh(a, key, {
      ref:input.ref, text:input.excerpt || input.text, passageId:input.passageId || input.id
    }, Date.now()));
    const declare=use==='declared';
    if(declare)use='memorize';
    if (!row.passageId && use==='memorize') {
      const corpus = PV.store.allPassages().find(p => gameKey(p) === key);
      row.passageId = corpus?.id || 'bible:' + key;
    }
    if (use) row.uses[use] ||= Date.now();
    if (use === 'memorize') row.status ||= 'pending';
    if (declare&&row.status==='pending') { row.status='weak';row.declaredAt=Date.now(); }
    save();
    return row;
  }

  function removeUse(row, use) {
    if (!row.uses[use]) return;
    delete row.uses[use];
    save();
  }

  function customPassage(id) {
    if (typeof id !== 'string' || !id.startsWith('bible:')) return null;
    const row = stored(id.slice(6));
    if (!row || !row.text) return null;
    return {
      id, ref:row.ref, book:row.ref.replace(/\s+\d+(?::.*)?$/, ''), bookIndex:row.book,
      chapter:row.chapter, start:row.start, end:row.end, translation:'ls1910',
      translationLabel:'Louis Segond 1910', text:row.text, excerpt:row.text,
      extract:{ start:0, end:row.text.length }, modes:{ dictee:true, reference:true, mots:false },
      testament:row.book < 40 ? 'AT' : 'NT', level:1, rank:1000
    };
  }

  function overlaps(value) {
    return Object.values(data().passages).filter(row => row.status && row.book === value.book
      && row.chapter === value.chapter && row.start <= value.end && value.start <= row.end && row.key !== value.key);
  }

  function recordPractice(passage, activity, assisted) {
    if (PV.store.isDemo() || PV.sim) return;
    const row = gameRow(passage, true);
    if (!row) return;
    row.practice++;
    if (!assisted && ['mots_guides', 'reference_guidee'].includes(activity) && row.status !== 'mastered') {
      row.uses.memorize ||= Date.now();
      row.status ||= 'weak';
      if (row.status === 'pending') row.status = 'weak';
    }
  }

  function changeMastery(row, gained, at) {
    data().events.push({
      id:PV.util.uid('mastery'), at, passageId:row.passageId, key:row.key,
      type:gained ? 'mastery_gain' : 'mastery_loss', skill:'recitation'
    });
    row.status = gained ? 'mastered' : 'weak';
    row.alerts = {};
    if (gained) row.masteredAt = at;
    else row.cycleStart = at;
  }

  function masteryProgress(row, at = Date.now()) {
    if (!row) return { reference:0, recitation:0, days:0, oralDays:0, firstOral:null, cycle:[],recentCount:0,recentSuccess:0 };
    const cycle = row.attempts.filter(event => (row.cycleStart == null || event.at > row.cycleStart) && event.at <= at);
    const reference = cycle.filter(event => event.skill === 'reference' && event.score >= 8 && event.evaluated);
    const recitation = cycle.filter(event => event.skill === 'recitation' && event.oral && event.score >= 9 && event.evaluated);
    const oral = cycle.filter(event => event.oral && event.evaluated && event.score >= 9);
    const firstOral = oral[0]?.at ?? null;
    const uniqueDays = values => new Set(values.map(event => PV.store.dayKey(event.at))).size;
    const recent=cycle.slice(-10);
    return { cycle,firstOral,oralDays:uniqueDays(oral),days:firstOral===null?0:Math.floor((at-firstOral)/DAY),
      recentCount:recent.length,recentSuccess:recent.filter(event=>event.evaluated&&event.score>=8).length,
      reference:firstOral===null ? 0 : uniqueDays(reference.filter(event=>event.at>=firstOral)),
      recitation:firstOral===null ? 0 : uniqueDays(recitation.filter(event=>event.at>=firstOral)) };
  }

  function validateCycle(row, at) {
    const progress=masteryProgress(row,at);
    if (progress.reference>=6 && progress.recitation>=6 && progress.oralDays>=3 && progress.days>=10) {
      changeMastery(row, true, at);
    } else if (progress.recentCount===10&&progress.recentSuccess>=8) {
      row.status = 'acquired';
    }
  }

  function nextMilestone(row,progress=masteryProgress(row)) {
    if (row?.status==='pending') {
      const n=row.practice||0;
      return {label:n?n+' '+(n===1?'révision':'révisions')+' · Essaie sans aide':'Commence par une révision',next:'À renforcer'};
    }
    if (row?.status==='weak') {
      const {recentSuccess,recentCount}=progress;
      return {label:recentSuccess+'/8 réussites · '+recentCount+'/10 évaluations',next:'Acquis'};
    }
    if (row?.status==='acquired') {
      const {reference,recitation,firstOral,days,oralDays}=progress;
      const step=!firstOral?'Commence par une réussite orale':
        days<10?'Jour '+days+'/10 depuis la première réussite orale':
        (reference<6||recitation<6)?'Continue sur des jours différents':oralDays<3?'Il reste des jours de pratique orale à valider':'';
      return {label:'Référence '+Math.min(6,reference)+'/6 · Récitation '+Math.min(6,recitation)+'/6',next:'Maîtrisé',step};
    }
    if (row?.status==='mastered'&&Object.keys(row.alerts||{}).length) return {label:'Une vérification est à faire',next:'Confirmer la maîtrise'};
    if (row?.status==='mastered') return {label:'Maîtrise validée',next:'Réviser quand tu veux'};
    return null;
  }

  function recordAttempt(record, passage) {
    const skill=record.studySkill || record.type;
    if (!passage || !record.studyEligible || PV.store.isDemo() || PV.sim || record.simulated || record.uncertain ||
        !SKILLS.concat('words').includes(skill) || !Number.isFinite(record.score)) return;
    const row = gameRow(passage, true, record.at);
    if (!row || row.attempts.some(event => event.id === record.id)) return;
    const event = { id:record.id, at:record.at, skill, score:record.score,
      oral:!!record.studyOral, evaluated:true, source:record.source };
    row.attempts.push(event);
    row.attempts.sort((a,b) => a.at - b.at);
    row.testCount++;
    row.lastTest = event.at;
    if (row.status === 'mastered') {
      if (event.score >= 8) delete row.alerts[event.skill];
      else {
        const alert = row.alerts[event.skill];
        if (!alert) row.alerts[event.skill] = event.at;
        else if (event.at > alert && PV.store.dayKey(alert) !== PV.store.dayKey(event.at)) changeMastery(row, false, event.at);
      }
      return;
    }
    const game = event.source === 'defi' || event.source === 'parcours';
    if (event.score >= (game ? 9 : 8)) {
      row.uses.memorize ||= event.at;
      if (!row.status || row.status === 'pending') row.status = 'weak';
    }
    if (row.status === 'weak' || row.status === 'acquired') validateCycle(row, event.at);
  }

  function seed() {
    const profile = data();
    if (profile.seeded) return;
    profile.seeded = true;
    const owner=PV.online?.account?.id || 'local';
    PV.store.state.bibleStudyLegacyOwner ||= owner;
    if (PV.store.state.bibleStudyLegacyOwner!==owner) return;
    for (const proof of PV.mastery.legacyEvidenceEvents()) {
      const row = gameRow(PV.store.getPassage(proof.passageId), true, proof.at);
      if (!row || row.status === 'mastered') continue;
      row.uses.memorize ||= proof.at;
      row.status = 'mastered';
      row.masteredAt = proof.at;
      profile.events.push({ ...proof, key:row.key });
    }
    for (const passage of PV.store.toReview()) {
      const row = gameRow(passage, true);
      if (row) row.uses.reread ||= PV.store.state.flags.revoir[passage.id] || Date.now();
    }
    PV.store.save();
    if (owner==='local') {
      let old=[];
      try { old=JSON.parse(localStorage.getItem('pv.bible.reviews')||'[]'); } catch {}
      for (const item of old) PV.library.passage(item).then(value=>{
        if (!PV.online?.account) add(value,'reread');
      }).catch(()=>{});
    }
  }

  function masteryStatus(id) {
    const passage = PV.store.getPassage(id);
    return passage ? gameRow(passage)?.status || null : null;
  }

  function pool() {
    const unique = new Map();
    for (const row of Object.values(data().passages)) {
      if (row.status !== 'weak' || !row.passageId) continue;
      const mode = PV.store.getPassage(row.passageId)?.modes;
      if (mode?.dictee || mode?.reference) {
        const key = refKey(row);
        if (!unique.has(key) || (row.lastTest || row.at) > (unique.get(key).lastTest || unique.get(key).at)) unique.set(key,row);
      }
    }
    return [...unique.values()];
  }

  function completeReading(book, chapter, { source = 'reader', at = Date.now(), cycle = data().cycle, repeats = 1 } = {}) {
    if (!address({ book, chapter })) return false;
    const entries = data().readings;
    const same = entries.find(event => event.book === book && event.chapter === chapter && event.cycle === cycle && event.source === source &&
      (source !== 'external' || event.at === at || event.at != null && at != null && PV.store.dayKey(event.at)===PV.store.dayKey(at)));
    if (same) {
      if (source !== 'initial') return false;
      same.repeats = repeats;
    } else {
      const entry={ id:PV.util.uid('read'), book, chapter, source, at, cycle, repeats };
      entries.push(entry);
      if(source!=='initial') PV.agenda?.credit({...entry,kinds:['reading']});
    }
    return true;
  }

  function cover(book, cycle) {
    return new Set(data().readings.filter(row => (!book || row.book === book) && (!cycle || row.cycle === cycle))
      .map(row => book ? row.chapter : row.book + '.' + row.chapter));
  }

  function summarizeReading() {
    const chapters = PV.versification.map((book, index) => ({ book:index + 1, total:book.length, done:cover(index + 1).size }));
    const total = chapters.reduce((sum, book) => sum + book.total, 0);
    const done = cover().size;
    const realCycles = [...new Set(data().readings.map(event => event.cycle))].filter(cycle => typeof cycle === 'number');
    return { chapters, total, done, books:chapters.filter(book => book.done === book.total).length,
      cycles:realCycles.filter(cycle => cover(undefined, cycle).size === total).length };
  }

  function marks(book, chapter) {
    const weight = { mastered:1, pending:2, acquired:3, weak:3 };
    const result = {};
    for (const row of Object.values(data().passages)) {
      if (row.book !== book || row.chapter !== chapter || !row.status || row.key.includes('~')) continue;
      for (let verse = row.start; verse <= row.end; verse++) {
        if ((weight[result[verse]] || 0) < weight[row.status]) result[verse] = row.status;
      }
    }
    return result;
  }

  PV.study = {
    DAY, MIN_POOL, STATES, data, seed, address, refKey, gameKey, compact, stored, add, removeUse, overlaps,
    recordPractice, recordAttempt, customPassage, masteryStatus, masteryProgress, nextMilestone, pool, completeReading, cover, summarizeReading, marks, save
  };
})(window.PV);
