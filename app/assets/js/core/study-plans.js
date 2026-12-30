/* Objectifs, échéances et programmation des activités bibliques. */
(function (PV) {
  'use strict';
  const { startOfDay, addDays, uid } = PV.util;
  const RHYTHMS = { free:'Libre', guided:'Accompagné', strict:'Engagé' };
  const KINDS = { reading:'Lecture', memorize:'Mémorisation', meditation:'Méditation',
    practice:'Entraînement', test:'Test', review:'Révision', challenge:'Défi', journey:'Parcours' };
  const days = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
  const months = ['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
  const periods = { day:1, week:7 };

  function localDate(at = Date.now()) {
    const d = new Date(at);
    const part = value => String(value).padStart(2,'0');
    return d.getFullYear() + '-' + part(d.getMonth()+1) + '-' + part(d.getDate());
  }

  function dateValue(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const at = new Date(value + 'T00:00:00').getTime();
    return Number.isFinite(at) && localDate(at) === value ? at : null;
  }

  function scheduleText(input, now = Date.now()) {
    const text = PV.study.compact(input);
    const today = startOfDay(now);
    const positive = /\b(dans|avant)\s+(\d+)\s+jours?\b/.exec(text);
    const name = days.find(day => new RegExp('\\b' + day + '\\b').test(text));
    const dateName = new RegExp('\\b(\\d{1,2})(?:er)?\\s+(' + months.join('|') + ')(?:\\s+(\\d{4}))?\\b').exec(text);
    const countUnit = /\b(\d+)\s+fois\s+par\s+(jour|semaine|mois)\b/.exec(text);
    const hour = /\b(\d{1,2})\s*h(?:\s*(\d{2}))?(?:\s*(?:et|a)\s*(\d{1,2})\s*h(?:\s*(\d{2}))?)?\b/.exec(text);
    let at = null, cadence = 'once', slots = 1, weekday = null;
    if (positive) at = addDays(today,Number(positive[2]));
    else if (dateName) {
      const d = new Date(now);
      const month = months.indexOf(dateName[2]), day = Number(dateName[1]);
      let date = new Date(Number(dateName[3]) || d.getFullYear(),month,day);
      if (!dateName[3] && date.getTime() < today) date = new Date(d.getFullYear()+1,month,day);
      if (date.getMonth() === month) at = date.getTime();
    } else if (text.includes('apres demain')) at = addDays(today,2);
    else if (text.includes('demain')) at = addDays(today,1);
    else if (text.includes('aujourd hui') || text.includes('ce soir')) at = today;
    else if (text.includes('fin du mois')) at = new Date(new Date(now).getFullYear(),new Date(now).getMonth()+1,0).getTime();
    else if (name) at = addDays(today,(days.indexOf(name) - new Date(today).getDay() + 7) % 7);
    else if (/cette semaine|fin de (la )?semaine/.test(text)) at = addDays(today,(7-new Date(today).getDay())%7);

    if (countUnit) { cadence = { jour:'day', semaine:'week', mois:'month' }[countUnit[2]]; slots = Math.max(1,Number(countUnit[1])); }
    else if (/chaque fin de mois/.test(text)) cadence = 'monthEnd';
    else if (name && /premier/.test(text)) { cadence = 'monthFirstWeekday'; weekday = days.indexOf(name); }
    else if (name && /chaque|tous les/.test(text)) { cadence = 'week'; weekday = days.indexOf(name); }
    else if (/chaque jour|par jour|tous les jours|tous les matins|chaque matin/.test(text)) cadence = 'day';
    else if (/par semaine|chaque semaine/.test(text)) cadence = 'week';
    else if (/par mois|chaque mois/.test(text)) cadence = 'month';

    const times = hour && Number(hour[1]) <= 23 && Number(hour[2] || 0) <= 59 ?
      [hour[1],hour[2] || '00'].map(value => value.padStart(2,'0')).join(':') : (/matin/.test(text) ? '08:00' : '18:00');
    const lastHour = hour?.[3] && Number(hour[3]) <= 23 && Number(hour[4] || 0) <= 59 ?
      [hour[3],hour[4] || '00'].map(value => value.padStart(2,'0')).join(':') : '';
    return { at, cadence, slots, weekday, time:times, windowEnd:lastHour };
  }

  function firstOccurrence(at, cadence, weekday) {
    const date = new Date(at);
    if (cadence === 'monthEnd') return new Date(date.getFullYear(),date.getMonth()+1,0).getTime();
    if (cadence !== 'monthFirstWeekday') return at;
    const first = new Date(date.getFullYear(),date.getMonth(),1);
    let occurrence = addDays(first.getTime(),(weekday-first.getDay()+7)%7);
    if (occurrence < startOfDay(at)) {
      const next = new Date(date.getFullYear(),date.getMonth()+1,1);
      occurrence = addDays(next.getTime(),(weekday-next.getDay()+7)%7);
    }
    return occurrence;
  }

  function nextOccurrence(task, from = task.at) {
    const next=followingDate(task,from);
    return task.until && next>task.until ? null : next;
  }

  function followingDate(task,from) {
    if (!task.cadence || task.cadence === 'once') return null;
    if (periods[task.cadence]) return addDays(from,Math.max(1,Math.round(periods[task.cadence] / (task.slots || 1))));
    const d = new Date(from);
    if (task.cadence === 'month' && task.slots > 1) return addDays(from,Math.max(1,Math.round(30/task.slots)));
    const monthStart = new Date(d.getFullYear(),d.getMonth()+1,1).getTime();
    if (task.cadence === 'month') {
      const day = Math.min(task.monthDay || d.getDate(),new Date(d.getFullYear(),d.getMonth()+2,0).getDate());
      return addDays(monthStart,day-1);
    }
    return firstOccurrence(monthStart,task.cadence,task.weekday);
  }

  function put(collection, values) {
    const rows = PV.study.data()[collection];
    const old = values.id && rows.find(row => row.id === values.id);
    if (old) Object.assign(old,values);
    else rows.push({ ...values, id:uid(collection === 'plans' ? 'bplan' : 'task'), createdAt:Date.now() });
    PV.study.save();
    return old || rows.at(-1);
  }

  // Le premier créneau non traité reste l’ancre des rappels, même si un jour
  // plus récent a déjà été validé ou retiré dans le calendrier.
  function advance(task) {
    const settled = new Set([...(task.skipped || []), ...(task.history || []).map(e => localDate(e.dueAt))]);
    while (!task.done && settled.has(localDate(task.at))) {
      const next = nextOccurrence(task);
      delete task.snoozeTo;
      if (next == null || next <= task.at) task.done = true;
      else task.at = next;
    }
  }

  function finishTask(task, at = Date.now(), scheduled = task.at, proof = null) {
    const day = localDate(scheduled);
    if (task.done || scheduled < startOfDay(task.at) || day > localDate(at) ||
        task.skipped?.includes(day) || task.history?.some(e => localDate(e.dueAt) === day)) return false;
    task.history ||= [];
    task.history.push({ dueAt:scheduled, completedAt:at, time:task.time, title:task.title,
      kind:task.kind, source:task.source || 'personal', proof });
    advance(task);
    PV.study.save();
    return true;
  }

  function skipDates(rows, now = Date.now()) {
    if (!rows.length || rows.some(({task,day}) => !task || task.done || day < startOfDay(now) ||
        day < startOfDay(task.at) || task.skipped?.includes(localDate(day)) ||
        task.history?.some(e => localDate(e.dueAt) === localDate(day)))) return false;
    for (const {task,day} of rows) {
      task.skipped ||= [];
      task.skipped.push(localDate(day));
    }
    for (const task of new Set(rows.map(row => row.task))) advance(task);
    PV.study.save();
    return true;
  }

  function dueAt(task) {
    if (task.snoozeTo) return task.snoozeTo;
    return new Date(localDate(task.at) + 'T' + (task.time || '18:00')).getTime();
  }

  function reminders(now = Date.now()) {
    return PV.study.data().tasks.filter(task => task.remind && !task.done && dueAt(task) <= now)
      .sort((a,b) => dueAt(a) - dueAt(b));
  }

  function eventsFor(plan,until) {
    const study = PV.study.data();
    if (plan.kind === 'reading') return study.readings.filter(event => event.at != null && event.source !== 'initial' &&
      (!plan.ranges?.length || plan.ranges.some(range => event.book === range.book && event.chapter >= range.start && event.chapter <= range.end)));
    const passages = Object.values(study.passages).filter(row => !plan.keys?.length || plan.keys.includes(row.key));
    if (plan.kind === 'meditation') return passages.flatMap(row => row.meditations.map(event => ({ ...event, key:row.key })));
    if (plan.kind === 'memorize') {
      const gains = study.events.filter(event => event.type === 'mastery_gain' && passages.some(row => row.key === event.key));
      const latest = new Map();
      for (const event of study.events) if(event.at<=until && ['mastery_gain','mastery_loss'].includes(event.type))
        latest.set(event.key,event.type);
      return gains.filter(event => latest.get(event.key) === 'mastery_gain');
    }
    if (plan.kind === 'test') return passages.flatMap(row => row.attempts);
    return PV.store.state.events.filter(event => event.type === 'learning' &&
      (!plan.keys?.length || passages.some(row => row.passageId === event.passageId)));
  }

  function progress(plan, now = Date.now()) {
    const horizon = addDays(plan.end,1);
    const live = Math.min(now,horizon);
    const elapsedDays = Math.max(0,Math.round((startOfDay(live)-plan.start) / PV.study.DAY));
    const totalDays = Math.max(1,Math.round((horizon-plan.start) / PV.study.DAY));
    const remainingDays = Math.max(0,totalDays-elapsedDays);
    const target = plan.coverage ? plan.ranges.reduce((sum,range) => sum + range.end - range.start + 1,0) : plan.target;
    const events = eventsFor(plan,Math.min(now,horizon-1)).filter(ev => ev.at >= plan.start && ev.at < horizon && ev.at <= now);
    const isInWindow = ev => {
      if (!plan.windowStart || !plan.windowEnd) return true;
      const d = new Date(ev.at);
      const time = d.toTimeString().slice(0,5);
      return plan.windowStart <= plan.windowEnd ? time >= plan.windowStart && time <= plan.windowEnd
        : time >= plan.windowStart || time <= plan.windowEnd;
    };
    const qualified = events.filter(event => (!plan.windowOnly || isInWindow(event)) &&
      (!plan.weekdays?.length || plan.weekdays.includes(new Date(event.at).getDay())));
    const distinct = values => plan.kind === 'reading'
      ? new Set(values.map(event => [event.book,event.chapter,plan.coverage ? '' : localDate(event.at)].join('.'))).size
      : plan.kind === 'memorize' ? new Set(values.map(event => event.key)).size : values.length;
    const done = distinct(qualified);
    const expected = Math.min(target,Math.floor(target * elapsedDays / totalDays));
    const byDay = new Map();
    for (const event of qualified) {
      const day = startOfDay(event.at);
      byDay.set(day,(byDay.get(day) || []).concat(event));
    }
    const periodTarget = plan.periodTarget || 1;
    const allowedDays = [];
    for (let at = plan.start; at < Math.min(startOfDay(live),horizon); at = addDays(at,1)) {
      if (!plan.weekdays?.length || plan.weekdays.includes(new Date(at).getDay())) allowedDays.push(at);
    }
    const countingDays = plan.period === 'day' ? allowedDays : [...byDay.keys()];
    const daysMet = countingDays.filter(day => distinct(byDay.get(day) || []) >= periodTarget).length;
    const daysMissed = plan.period === 'day' ? allowedDays.length-daysMet : 0;
    let streak = 0;
    for (const day of allowedDays.slice().reverse()) {
      if (distinct(byDay.get(day) || []) < periodTarget) break;
      streak++;
    }
    let periodStart = plan.start, periodEnd = horizon, closedPeriods=0, periodsMet=0;
    for (;;) {
      const d = new Date(periodStart);
      const next = plan.period === 'month' ? new Date(d.getFullYear(),d.getMonth()+1,1).getTime()
        : periods[plan.period] ? addDays(periodStart,periods[plan.period]) : horizon;
      periodEnd=Math.min(next,horizon);
      if (periodEnd > now || plan.period==='once') break;
      closedPeriods++;
      if (distinct(qualified.filter(event=>event.at>=periodStart&&event.at<periodEnd))>=periodTarget) periodsMet++;
      if (next >= horizon) break;
      periodStart = next;
    }
    const periodDone=distinct(qualified.filter(event=>event.at>=periodStart&&event.at<periodEnd));
    const daysInPeriod=Math.max(1,Math.round((periodEnd-periodStart)/PV.study.DAY));
    const elapsedInPeriod=Math.max(0,Math.round((startOfDay(live)-periodStart)/PV.study.DAY));
    const periodExpected=Math.min(periodTarget,Math.floor(periodTarget*elapsedInPeriod/daysInPeriod));
    return { target, done, expected, remainingDays,
      masteredKeys:plan.kind==='memorize'?[...new Set(qualified.map(event=>event.key))]:undefined,
      periodDone:distinct(qualified.filter(event => event.at>=periodStart)),
      periodDelta:periodDone-periodExpected, periodsMet, periodsMissed:closedPeriods-periodsMet,
      daysMet, daysMissed, streak, inside:events.filter(isInWindow).length,
      outside:events.filter(event => !isInWindow(event)).length, left:Math.max(0,target-done),
      delta:done-expected, ended:now >= horizon };
  }

  function calendar(task) {
    const encodeDate = at => new Date(at).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const safe = text => String(text).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');
    const rules = { day:'DAILY', week:'WEEKLY', month:'MONTHLY', monthEnd:'MONTHLY;BYMONTHDAY=-1',
      monthFirstWeekday:'MONTHLY;BYDAY=1' + ['SU','MO','TU','WE','TH','FR','SA'][task.weekday] };
    const recur = task.slots > 1 && task.cadence !== 'once'
      ? 'DAILY;INTERVAL=' + Math.max(1,Math.round((periods[task.cadence] || 30) / task.slots)) : rules[task.cadence];
    const ics = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ProVersets+//Agenda//FR','BEGIN:VEVENT',
      'UID:' + safe(task.id) + '@proversets','DTSTAMP:' + encodeDate(Date.now()),'DTSTART:' + encodeDate(dueAt(task)),
      'SUMMARY:' + safe(task.title),...(recur ? ['RRULE:' + recur + (task.until?';UNTIL='+encodeDate(addDays(task.until,1)-1000):'')] : []),
      ...(recur ? [...new Set([...(task.skipped || []), ...(task.history || []).map(e=>localDate(e.dueAt))])]
        .filter(day=>day>localDate(task.at)).map(day=>'EXDATE:'+encodeDate(dueAt({...task,at:dateValue(day),snoozeTo:null}))) : []),
      ...(task.remind ? ['BEGIN:VALARM','TRIGGER:-PT0M','ACTION:DISPLAY','DESCRIPTION:' + safe(task.title),'END:VALARM'] : []),
      'END:VEVENT','END:VCALENDAR',''].join('\r\n');
    return new Blob([ics],{ type:'text/calendar;charset=utf-8' });
  }

  PV.studyPlans = { RHYTHMS, KINDS, localDate, dateValue, scheduleText, firstOccurrence, nextOccurrence, put, skipDates, finishTask, reminders, dueAt, progress, calendar };
})(window.PV);
