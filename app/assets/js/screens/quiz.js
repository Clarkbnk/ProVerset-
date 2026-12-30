/* PRO VERSETS+ — écran de question (mots du verset / référence)
   Composition alignée sur les références du 02/12/2026 :
   en-tête, progression, anneau, panneau-livre, réponse, grille, paysage. */
(function (PV) {
  'use strict';
  const { h, icon, normalizeText } = PV.util;

  const CHAPTERS = {
    'Genèse': 50, 'Exode': 40, 'Lévitique': 27, 'Nombres': 36, 'Deutéronome': 34, 'Josué': 24,
    'Juges': 21, 'Ruth': 4, '1 Samuel': 31, '2 Samuel': 24, '1 Rois': 22, '2 Rois': 25,
    '1 Chroniques': 29, '2 Chroniques': 36, 'Esdras': 10, 'Néhémie': 13, 'Esther': 10, 'Job': 42,
    'Psaumes': 150, 'Proverbes': 31, 'Ecclésiaste': 12, 'Cantique des Cantiques': 8, 'Ésaïe': 66,
    'Jérémie': 52, 'Lamentations': 5, 'Ézéchiel': 48, 'Daniel': 12, 'Osée': 14, 'Joël': 3,
    'Amos': 9, 'Abdias': 1, 'Jonas': 4, 'Michée': 7, 'Nahum': 3, 'Habacuc': 3, 'Sophonie': 3,
    'Aggée': 2, 'Zacharie': 14, 'Malachie': 4, 'Matthieu': 28, 'Marc': 16, 'Luc': 24, 'Jean': 21,
    'Actes des Apôtres': 28, 'Romains': 16, '1 Corinthiens': 16, '2 Corinthiens': 13, 'Galates': 6,
    'Éphésiens': 6, 'Philippiens': 4, 'Colossiens': 4, '1 Thessaloniciens': 5, '2 Thessaloniciens': 3,
    '1 Timothée': 6, '2 Timothée': 4, 'Tite': 3, 'Philémon': 1, 'Hébreux': 13, 'Jacques': 5,
    '1 Pierre': 5, '2 Pierre': 3, '1 Jean': 5, '2 Jean': 1, '3 Jean': 1, 'Jude': 1, 'Apocalypse': 22
  };

  let st = { key: null };
  let lesson = null;
  let wordsLesson = null;
  const secondaryStopWords = new Set('a au aux avec ce ces cet cette de des du elle elles en et il ils je la le les leur lui me mes moi mon ne nos notre nous on ou par pas pour que qui sa se ses si son sur te tes toi ton tu un une vos votre vous y'.split(' '));

  function shuffle(values) {
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }

  function initMots(passage, level, parcours = false) {
    const need = level === 'facile' ? 3 : level === 'moyen' ? 4 : 5;
    const data = passage.motsData;
    const excerpt = passage.excerpt || passage.text;
    const tokens = [...excerpt.matchAll(/[\p{L}\p{N}]+/gu)];
    const words = tokens.map(token => token[0]);
    const times = new Map();
    words.forEach((word, index) => {
      const key = normalizeText(word);
      if (!times.has(key)) times.set(key, []);
      times.get(key).push(index);
    });
    const curated = [];
    for (const word of data?.keys || []) {
      const indices = times.get(normalizeText(word));
      const index = indices?.find((entry) => !curated.includes(entry));
      if (index !== undefined) curated.push(index);
    }
    const priority = words.map((_, i) => i).sort((a, b) => words[b].length - words[a].length);
    const secondary = parcours ? priority.filter(index => !secondaryStopWords.has(normalizeText(words[index]))) : [];
    const distinct = new Set();
    const indices = [...curated, ...secondary, ...priority].filter((index) => {
      const key = normalizeText(words[index]);
      if (distinct.has(key)) return false;
      distinct.add(key);
      return true;
    }).slice(0, need).sort((a, b) => a - b);
    const targets = indices.map((i) => words[i]);
    const fillers = [];
    const excluded = new Set(times.keys());
    const options = [...data?.options || [], 'fidélité', 'espérance', 'justice', 'sagesse', 'parole', 'alliance',
      'lumière', 'chemin', 'miséricorde', 'royaume', 'source', 'couronne', 'promesse', 'victoire',
      'épreuve', 'gloire', 'pardon', 'peuple', 'louange', 'serviteur', 'trésor', 'confiance', 'rocher'];
    for (const option of options) {
      const key = normalizeText(option);
      if (!key || excluded.has(key)) continue;
      excluded.add(key);
      fillers.push(option);
      if (fillers.length === 8 - targets.length) break;
    }
    return { kind: 'mots', passage, level, parcours, targets, need: targets.length, excerpt, tokens, indices,
      options: shuffle(targets.concat(fillers).map((w) => ({ w, used: false }))),
      picked: [], wrong: new Set(), done: false, score:PV.scoring.choiceScore('mots',targets.length), orderLoss:0 };
  }

  function initBlocs(passage, parcours = false) {
    return { kind: 'blocs', passage, parcours, block: 0, faults: 0, stepChoices:[],
      guess: { book: null, chapter: null, verse: null }, wrong: new Set(), done: false, score:PV.scoring.choiceScore('blocs') };
  }

  function numberedChoices(values, expected) {
    const candidates = values.filter((value) => value !== expected)
      .sort((left, right) => Math.abs(left - expected) - Math.abs(right - expected));
    return shuffle([expected, ...candidates.slice(0, 4)]);
  }

  function blockChoices(q) {
    const p = q.passage;
    const ref = p.refOptions;
    if (q.block === 0) {
      const expected = ref?.book || p.book;
      if (ref?.books?.length === 5) return { expected, values: ref.books };
      const options = shuffle(PV.scoring.BOOK_ORDER.filter((name) => name !== expected));
      return { expected, values: shuffle([expected, ...options.slice(0, 4)]) };
    }
    const chapters = PV.versification[p.bookIndex - 1];
    if (q.block === 1) {
      const expected = ref?.chapter || p.chapter;
      const values = ref?.chapters?.length ? ref.chapters : numberedChoices(
        Array.from({ length: chapters?.length || CHAPTERS[p.book] || expected }, (_, i) => i + 1), expected);
      return { expected, values };
    }
    const expected = ref?.verse || p.start;
    const verses = chapters?.[p.chapter - 1];
    const values = ref?.verses?.length ? ref.verses : numberedChoices(Array.isArray(verses) ? verses :
      Array.from({ length: verses || expected }, (_, i) => i + 1), expected);
    return { expected, values };
  }

  function referenceChoices(q) {
    if (!q.parcours) return blockChoices(q);
    if (!q.stepChoices[q.block]) {
      const { expected, values } = blockChoices(q);
      const falseChoices = shuffle(values.filter(value => String(value) !== String(expected))).slice(0,3);
      q.stepChoices[q.block] = { expected, values:shuffle([expected, ...falseChoices]) };
    }
    return q.stepChoices[q.block];
  }

  function landscape() {
    return h('div', { class: 'qland', 'aria-hidden': 'true' });
  }

  const WHEAT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11.3 22V10.6h1.4V22z"/><path d="M12 2c1.4 1.3 1.6 3.3.6 4.7L12 7.4l-.6-.7C10.4 5.3 10.6 3.3 12 2zM7.6 5.4c1.9.2 3.3 1.7 3.4 3.4v.9h-.9C8.4 9.6 7 8.1 6.9 6.4zm8.8 0 .7 1c-.1 1.7-1.5 3.2-3.2 3.3h-.9v-.9c.1-1.7 1.5-3.2 3.4-3.4zM7.2 10.2c1.9.2 3.3 1.7 3.4 3.4v.9h-.9c-1.7-.1-3.1-1.6-3.2-3.3zm9.6 0 .7 1c-.1 1.7-1.5 3.2-3.2 3.3h-.9v-.9c.1-1.7 1.5-3.2 3.4-3.4zM7.2 15c1.9.2 3.3 1.7 3.4 3.4v.9h-.9c-1.7-.1-3.1-1.6-3.2-3.3zm9.6 0 .7 1c-.1 1.7-1.5 3.2-3.2 3.3h-.9v-.9c.1-1.7 1.5-3.2 3.4-3.4z"/></svg>';
  function topBar(label, back, pause, player) {
    return h('header', { class: 'qtop' },
      h('button', { class: 'qround qback', 'aria-label': 'Retour', onclick: back }, h('span', { html: icon('chevron') })),
      h('div', { class:'qbrand' },h('div',{class:'qgame-brand'},h('img',{src:'assets/branding/jeu-192.png',alt:''}),
        h('span',null,'Pro Versets',h('b',null,'+'))),
        h('span',{class:'qv-divider','aria-hidden':'true'}),
        h('span',{class:'qsub qv-mode'},h('span',{class:'qv-mode-ic','aria-hidden':'true',html:label==='Parcours'?WHEAT:icon('trophy')}),label)),
      player?h('span',{class:'q-live-player',role:'status',title:player.name,'aria-label':'Au tour de '+player.name},player.name):null,
      pause ? h('button', { class: 'qround', 'aria-label': 'Mettre en pause', onclick: pause }, h('span', { html: icon('pause') })) : null);
  }

  function dots(total, completed) {
    return h('div', { class: 'qdots', 'aria-hidden': 'true' }, Array.from({ length: Math.min(total, 10) },
      (_, i) => h('i', { class: i < completed ? 'on' : i === completed ? 'cur' : '' })));
  }

  function progress(q, score) {
    const ring = PV.play.deadline ? h('div', { class: 'qring', 'data-global': 'true', 'aria-label': 'Temps restant' },
      PV.play.timerChipText()) : null;
    return h('div', { class: 'qrow' },
      h('div', { class: 'qprogress-pill' }, h('span', { class: 'qcount' }, 'Question ' + q.no + ' / ' + q.total),
        dots(q.total, q.no - 1)),h('div',{class:'q-time-score'},score,ring));
  }

  function tray(title, { prompt, back, pause, reference = false, delayed = false, read, listen, audio, ready = callback=>callback() }) {
    const body = h('div', { class: 'qtray-body' });
    const accessiblePrompt = h('p', { class: 'sr-only', id: 'quiz-choice-description' }, prompt);
    const opener = h('button', { class: 'btn btn-primary btn-block qchoices-open', type: 'button',
      'aria-haspopup': 'dialog', onclick: () => ready(show) }, 'Afficher les choix');
    let entry = null;

    function show() {
      if (entry || !opener.isConnected) return;
      const shell = opener.closest('.qshell');
      shell.classList.add('quiz-choices-open');
      opener.hidden = true;
      audio?.refresh();
      entry = PV.modal.open({
        title, className: 'game-choice-sheet quiz-v2-sheet' + (reference ? ' reference-choice-sheet' : '') + (audio ? ' parcours-choice-sheet' : ''),
        backdropDismiss: false, focus: false,
        freeBackground: true,
        descriptionId: accessiblePrompt.id,
        body: h('div', null, accessiblePrompt, body),
        actions: [
          audio?.button || (read?h('button',{class:'icon-btn',type:'button','aria-label':'Lire le passage en entier',onclick:read},icon('book')):
            listen?h('button',{class:'icon-btn',type:'button','aria-label':'Écouter la question',onclick:listen},icon('volume')):
            h('button',{class:'icon-btn',type:'button','aria-label':'Retour',onclick:back},icon('chevron'))),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mettre en pause', onclick: pause }, icon('pause'))
        ],
        onClose: () => {
          entry = null;
          room?.disconnect();
          shell.style.removeProperty('--qv-sheet-h');
          document.getElementById('view').style.removeProperty('scroll-padding-bottom');
          shell.classList.remove('quiz-choices-open');
          opener.hidden = false;
          if (!document.getElementById('view').inert && opener.isConnected) opener.focus({ preventScroll: true });
        }
      });
      if(shell.dataset.studioScope)PV.gameStudio.decorate(entry.element,shell.dataset.studioScope);
      reserveRoom(shell);
    }
    /* Le tiroir couvre le bas de l'écran : on réserve sa hauteur sous le
       contenu pour que « Ma réponse » reste visible, en faisant défiler
       l'écran si la place manque. */
    let room = null;
    function reserveRoom(shell) {
      if (!entry || !window.ResizeObserver) return;
      const view = document.getElementById('view');
      let revealed = false;
      const answer = shell.querySelector('.qanswer:not(.qpractice-correction)');
      // Ramène « Ma réponse » au-dessus du tiroir, avec un espace, dès qu'elle
      // déborde (ouverture du tiroir, ou résumé qui l'agrandit après un choix).
      const keepVisible = (smooth) => requestAnimationFrame(() => {
        if (!entry || !answer?.isConnected || answer.hidden) return;
        const limit = entry.sheet.getBoundingClientRect().top - 16;
        if (answer.getBoundingClientRect().bottom > limit) answer.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
      });
      room = new ResizeObserver(() => {
        if (!entry || !shell.isConnected) return;
        const height = Math.round(entry.sheet.getBoundingClientRect().height);
        shell.style.setProperty('--qv-sheet-h', height + 'px');
        view.style.scrollPaddingBottom = (height + 20) + 'px';
        if (!height) return;
        keepVisible(revealed);
        revealed = true;
      });
      room.observe(entry.sheet);
      if (answer) room.observe(answer);
      // Le tiroir arrive par une animation : on revérifie une fois en place.
      entry.sheet.addEventListener('transitionend', () => keepVisible(true));
      setTimeout(() => keepVisible(true), 500);
    }
    function setTitle(next, nextPrompt) {
      title = next;
      accessiblePrompt.textContent = nextPrompt;
      if (entry) {
        entry.sheet.querySelector('.sheet-head h2').textContent = next;
        entry.sheet.setAttribute('aria-label', next);
      }
    }
    function finish() {
      if (entry) PV.modal.close(entry, true);
      opener.hidden = true;
    }
    if (!delayed) queueMicrotask(()=>ready(show));
    return { opener, body, setTitle, finish,show };
  }


  function renderQuiz() {
    const s = PV.play.session;
    const turn = s && PV.sessionEngine.currentTurn(s);
    const passage = turn && PV.store.getPassage(turn.question.passageId);
    if (!passage) {
      const back = () => s ? PV.play.leaveMatch() : PV.router.go('/defi');
      mount(s?.parcours ? 'Parcours' : 'Défi', back, null, null,
        PV.ui.empty({ icon:'book', title:'Aucune question disponible', text:'Revenez au menu pour lancer une partie.',
          action:{ label:'Retour au menu', onClick:back } }));
      return;
    }
    const kind = turn.question.kind || 'mots';
    if (kind === 'passage-choice') { renderPassageChoice(s,turn,passage); return; }
    const key = s.id + ':' + s.cursor + ':' + kind;
    if (st.key !== key) {
      st = kind === 'mots' ? initMots(passage, PV.sessionEngine.questionLevel(s, turn), s.parcours) : initBlocs(passage, s.parcours);
      st.key = key;
    }
    const reveal=kind==='blocs'&&!st.introShown&&!PV.ui.motionReduced();
    const opening=s.directIntro;
    const waiting=[];
    let waitForIntro=opening;
    const ready=callback=>{ if(waitForIntro)waiting.push(callback); else callback(); };
    s.directIntro=false;
    PV.play.pauseForReading(reveal);
    PV.play.armTimer();
    const score=PV.play.scoreChip(PV.sessionEngine.currentPlayer(s));
    const header=progress(PV.sessionEngine.questionInfo(s),score);
    PV.play.play.quizReadyAt=performance.now()+2200;
    mount(s.hub === 'parcours' ? 'Parcours' : 'Défi', quit, pauseGame,
      h('div',null,s.parcours?PV.journey?.context(s):defiMatchInfo(s),header),
      kind==='mots'?motsBody(st,false,ready):blocsBody(st,false,reveal,ready));
    PV.play.mountTimer();
    updateScore(st.score.earned);
    if(opening){
      const head=document.querySelector('.qshell .qtop');
      const intro=h('div',{class:'q-game-intro'});
      head?.after(intro);
      PV.gameCoach.intro(s,intro,()=>{
        if(PV.play.session!==s||!head?.isConnected)return;
        intro.remove();
        PV.play.play.preparing=false;
        PV.play.pauseForReading(reveal);
        waitForIntro=false;
        waiting.splice(0).forEach(callback=>callback());
      });
    }
  }

  function defiMatchInfo(session) {
    const tour=PV.sessionEngine.tourInfo(session);
    return h('div',{class:'q-defi-match-info'},
      h('span',null,icon('chart'),PV.scoring.LEVEL_LABEL[session.level]||'Défi'),
      h('span',null,tour.phase?.semifinals?'Demi-finale':tour.phase?.finalists?'Finale':
        tour.total>1?'Tour '+tour.index+' / '+tour.total:session.players.length>1?'Entre amis':'Défi solo'));
  }

  function mount(label, back, pause, header, activity) {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');
    const parcours=label==='Parcours';
    const match=label==='Défi'||parcours;
    const session=match?PV.play.session:null;
    const scope=match?PV.gameStudio.scope(session):'training';
    const player=session?.players.length>1?PV.sessionEngine.currentPlayer(session):null;
    const top=topBar(label,back,pause,player);
    const shell=PV.gameStudio.decorate(h('div',{class:'qshell quiz-v2'+(parcours?' is-parcours-quiz':'')},
      top,header,h('div',{class:'qpage'},activity),landscape()),scope);
    if(match)shell.classList.add('has-match-header');
    view.appendChild(shell);
    if(match)PV.gameStudio.clockRelay(shell,top,shell.querySelector('.qring[data-global]'),PV.play.timerChipText());
    const question=shell.querySelector('.qbook');
    if(question)question.classList.add('studio-book-arrival');
    if (question && !parcours && PV.experience.animated()) question.animate([
      { opacity:.72, transform:'perspective(650px) rotateX(7deg) translateY(5px)' },
      { opacity:1, transform:'perspective(650px) rotateX(0) translateY(0)' }
    ], {duration:260, easing:'ease-out'});
  }

  const pointsText=value=>value.toLocaleString('fr-FR',{maximumFractionDigits:1});

  function speakPrompt(text,practice,manual=false,scope) {
    const session=PV.play.session;
    const cursor=session?.cursor;
    const host=document.querySelector('.qshell');
    PV.gameCoach.afterVoice(()=>{
      if(!host?.isConnected||(!practice&&(PV.play.session!==session||session?.cursor!==cursor)))return;
      PV.voice.readQuestion(text,{manual,scope,onStart:()=>{if(!practice)PV.play.pauseForQuestion(true);},
        onDone:()=>{if(!practice)PV.play.pauseForQuestion(false);}});
    });
  }

  function parcoursAudio(text, label) {
    const enabled=()=>PV.voice.questionReadingEnabled('parcours');
    const read=(manual=false)=>speakPrompt(text,false,manual,'parcours');
    let timer, origin, suppressClick=false;
    const button=h('button',{type:'button',class:'icon-btn qparcours-audio',onfocus:refresh,
      oncontextmenu:event=>event.preventDefault(),
      onclick:event=>{
        if(suppressClick&&event.detail){suppressClick=false;return;}
        refresh();
        if(enabled())read(true);
        else PV.ui.toast('Lecture coupée. Maintiens le bouton pour la réactiver.');
      },
      onpointerdown:event=>{
        if(!event.isPrimary||event.button!==0)return;
        clearPress();
        suppressClick=false;
        origin={x:event.clientX,y:event.clientY};
        button.setPointerCapture(event.pointerId);
        timer=setTimeout(()=>{
          if(!button.isConnected)return;
          suppressClick=true;
          const next=!enabled();
          PV.store.setPref('gameReadParcours',next);
          if(!next)PV.voice.stopQuestion();
          refresh();
          PV.ui.toast(next?'Lecture du Parcours activée.':'Lecture du Parcours coupée.');
        },550);
      },
      onpointermove:event=>{
        if(origin&&Math.hypot(event.clientX-origin.x,event.clientY-origin.y)>10){suppressClick=true;clearPress();}
      },onpointerup:clearPress,onpointercancel:clearPress,onlostpointercapture:clearPress},icon('volume'));
    function clearPress(){clearTimeout(timer);origin=null;}
    function refresh(){
      const on=enabled();
      const caption=on?label+' · appui long pour couper':'Lecture coupée · appui long pour réactiver';
      button.classList.toggle('is-muted',!on);
      button.title=caption;
      button.setAttribute('aria-label',caption);
    }
    refresh();
    return {button,refresh,read};
  }

  function updateScore(points) {
    const scoreboard=document.querySelector('.qshell .q-score-chip');
    if (!scoreboard) return;
    const label=scoreboard.querySelector('b');
    if(points<Number(scoreboard.dataset.questionPoints||0))return;
    scoreboard.dataset.questionPoints=points;
    const value=pointsText(Number(scoreboard.dataset.scoreBase)+points);
    if (label.textContent===value) return;
    label.textContent=value;
    if (PV.experience.animated()) scoreboard.animate([{scale:'1',filter:'brightness(1)'},{scale:'1.08',filter:'brightness(1.45)'},
      {scale:'1',filter:'brightness(1)'}],{duration:360});
  }

  function fillChoice(slot, value, label, button, gain, total) {
    const from = button.getBoundingClientRect();
    slot.textContent=value;
    slot.classList.remove('empty');
    slot.classList.add('filled');
    slot.setAttribute('aria-label',label);
    const to=slot.getBoundingClientRect();
    const animated=PV.experience.animated();
    const duration=animated?380:0;
    const showPoints=Number.isFinite(gain);
    const flight=h('span',{class:'q-choice-flight','aria-hidden':'true'},
      animated ? h('span',{class:'q-flight-word'},String(value)) : null,
      showPoints ? h('b',{class:'q-flight-gain'},'+'+pointsText(gain)+' pts') : null);
    if (animated||showPoints) {
      const endX=to.x+to.width/2,endY=to.y+to.height/2;
      flight.style.left=endX+'px';flight.style.top=endY+'px';
      document.getElementById('layer').append(flight);
      if (animated) {
        const offset='translate('+(from.x+from.width/2-endX)+'px,'+(from.y+from.height/2-endY)+'px)';
        flight.animate([{transform:offset+' scale(.86)'},{transform:'none'}],{duration,easing:'cubic-bezier(.18,.75,.2,1)'});
        slot.animate([{opacity:.25},{opacity:.25,offset:.8},{opacity:1}],{duration});
        flight.querySelector('.q-flight-word').animate([{opacity:1},{opacity:1,offset:.82},{opacity:0}],{duration,fill:'forwards'});
      }
      setTimeout(()=>flight.remove(),animated?910:690);
    }
    const settle=()=>{
      if (!slot.isConnected) return;
      if (animated) slot.animate([{filter:'brightness(1.36)'},{filter:'none'}],{duration:340});
      if (showPoints) updateScore(total);
    };
    if (duration) setTimeout(settle,duration); else settle();
    return duration;
  }

  function motsBody(q, practice = false, ready=callback=>callback()) {
    const count = h('b', { 'aria-live': 'polite' }, '· ' + q.picked.length + '/' + q.need + ' mots');
    const slots = Array.from({ length: q.need }, (_, i) => {
      const word=q.picked.find(item=>item.position===i)?.w;
      return h('span', { class: word ? 'qslot filled' : 'qslot empty', 'aria-label': 'Mot '+(i+1)+(word?': '+word:' à trouver') }, word);
    });
    const feedback = h('span', { class: 'quiz-feedback', role: 'status' });
    const ask=h('p',{class:'qask'},'Retrouve les mots du passage de :');
    const reference=PV.voice.referenceForSpeech(q.passage);
    const prompt='Retrouve les mots du passage de '+reference+'.';
    const audio=q.parcours?parcoursAudio(reference,'Réécouter la référence'):null;
    const drawer=tray('Mots du verset',{prompt,back:practice?leavePractice:quit,pause:practice?pausePractice:pauseGame,
      audio,ready,listen:()=>speakPrompt(prompt,practice,true)});
    if(!q.spoken&&!q.done){
      q.spoken=true;
      queueMicrotask(()=>ready(()=>{if(grid.isConnected){if(audio)audio.read();else speakPrompt(prompt,practice);}}));
    }
    const revealed = h('p', { class: 'qguided-excerpt', 'aria-live':'polite', hidden:true });
    function showExcerpt(position,animate=false) {
      q.excerptPosition = position;
      const tokenIndex = q.indices[position];
      const token=q.tokens[tokenIndex];
      const from=Math.max(0,tokenIndex-2), to=Math.min(q.tokens.length-1,tokenIndex+2);
      const end=to===q.tokens.length-1?q.excerpt.length:q.tokens[to].index+q.tokens[to][0].length;
      PV.util.clear(revealed).append(from?'… ':'',q.excerpt.slice(q.tokens[from].index,token.index),
        h('mark',null,token[0]),q.excerpt.slice(token.index+token[0].length,end),to<q.tokens.length-1?' …':'');
      revealed.hidden=false;
      if(animate)PV.ui.typeText(revealed,{duration:350});
    }
    const correction = practice ? h('section', { class:'qanswer qpractice-correction', hidden:true }) : null;
    const grid = h('div', { class: 'qgrid3 qchoices-grid' });
    const missesAllowed = q.options.length - q.need;
    function lastChance() {
      if (!q.parcours || q.wrong.size !== missesAllowed - 1) return '';
      return q.picked.length === q.need - 1 ? 'Dernier choix' : 'Il reste un intrus. Un faux choix termine la question.';
    }
    function complete() {
      q.done = true;
      revealed.hidden = true;
      drawer.finish();
      if (practice) finishPractice(q.passage, correction, 'mots_guides', q.wrong.size > 0 || q.picked.length < q.need);
      else submit(q, wordResult(q));
    }
    for (const [index, option] of q.options.entries()) {
      const invalid = q.wrong.has(index);
      grid.appendChild(h('button', { class: 'qwordbtn' + (option.used ? ' used' : invalid ? ' qwrong' : ''), disabled: option.used || invalid, onclick: (event) => {
        if (q.done || option.used || q.wrong.has(index)) return;
        PV.voice.stopQuestion();
        const button = event.currentTarget;
        const rank = q.targets.findIndex(word=>normalizeText(word)===normalizeText(option.w));
        if (rank < 0) {
          q.wrong.add(index);
          const loss=q.score.wrong();
          PV.ui.gameSound('retry');
          button.classList.remove('qwrong');
          void button.offsetWidth;
          button.classList.add('qwrong');
          button.disabled = true;
          if (q.parcours && q.wrong.size >= missesAllowed) { complete(); return; }
          feedback.textContent = practice ? 'Ce mot ne correspond pas au passage.' :
            ['Faux mot · −'+pointsText(loss)+' pt sur la suite',lastChance()].filter(Boolean).join(' · ');
          if(event.detail===0) grid.querySelector('button:not([disabled])')?.focus();
          return;
        }
        option.used = true;
        PV.ui.gameSound('step');
        q.picked.push({ position: rank, w: option.w });
        const {gain,orderLoss}=q.score.right(rank);
        q.orderLoss=Math.round((q.orderLoss+orderLoss)*10)/10;
        const delay=fillChoice(slots[rank],option.w,'Mot '+(rank+1)+' : '+option.w,button,
          practice?null:gain,q.score.earned);
        button.disabled = true;
        button.classList.add('used');
        count.textContent = '· ' + q.picked.length + '/' + q.need + ' mots';
        const orderText = !practice&&orderLoss ? 'Hors ordre · −'+pointsText(orderLoss)+' pt sur la suite' : '';
        feedback.textContent = [orderText,lastChance()].filter(Boolean).join(' · ');
        if (q.picked.length >= q.need) {
          q.done=true;
          if (practice) { if (delay) setTimeout(()=>{if(slots[rank].isConnected) complete();},delay); else complete(); }
          else {
            revealed.hidden=true;
            submit(q,wordResult(q),delay,drawer.finish);
          }
        } else {
          showExcerpt(rank,true);
          if (event.detail === 0) grid.querySelector('button:not([disabled])')?.focus();
        }
      } }, option.w));
    }
    if (!q.done) feedback.textContent = lastChance();
    drawer.body.append(grid, feedback);
    if (!q.done && Number.isInteger(q.excerptPosition)) showExcerpt(q.excerptPosition);
    return h('div', { class: 'qexercise qexercise-mots' },
      practice?null:ask,
      h('div', { class: 'qbook' },practice?ask:null,
        h('div', { class: 'qref' }, icon('book'), h('span',null,q.passage.ref.toUpperCase()))),
      h('div', { class: 'qanswer' }, h('div', { class: 'head' },icon('edit'),'Ma réponse',count),
        h('div', { class: 'qslots' }, slots), revealed), drawer.opener, correction);
  }

  function wordResult(q) {
    const found = q.picked.length;
    const score=q.score.earned;
    return { type:'recitation', score, max:10, fidelity:Math.round(found * 100 / Math.max(1,q.need)),
      counts:{ exact:found, omissions:q.need-found, additions:0, substitutions:0, ops:[] },
      transcript:'', expected:q.passage.text, game:'mots',
      detail:{ game:'mots', correct:found, total:q.need, faults:q.wrong.size, orderPenalty:q.orderLoss } };
  }

  function blocsBody(q, practice = false, reveal=false, ready=callback=>callback()) {
    const passage = q.passage;
    const asks = ['Quel est le livre de ce passage ?', 'Quel est le chapitre de ce passage ?', 'Quel est le verset de ce passage ?'];
    const titles = ['Choisis le livre', 'Choisis le chapitre', 'Choisis le verset'];
    const stage = h('div', { class: 'qsteps', 'aria-live': 'polite' });
    const prompt = h('p', { class: 'qask' });
    const text=passage.excerpt||passage.text;
    const quote=h('div',{class:'qpassage featured-passage'},text);
    const book=h('div',{class:'qbook qbook-ref'},practice?prompt:null,quote);
    const audio=q.parcours?parcoursAudio(text,'Réécouter le passage'):null;
    const drawer = tray(titles[0], { prompt: asks[0], back: practice ? leavePractice : quit,
      pause:practice?pausePractice:pauseGame,reference:true,delayed:reveal,audio,ready,
      listen:()=>speakPrompt(asks[Math.min(q.block,2)]+' '+(passage.excerpt||passage.text),practice,true) });
    q.introShown = true;
    if(reveal) queueMicrotask(()=>ready(()=>PV.ui.typeText(quote,{duration:700,onDone:()=>{
      if (!quote.isConnected) return;
      PV.play.pauseForReading(false);
      drawer.show();
    }})));
    const feedback = h('div', { class: 'quiz-feedback', role: 'status' });
    const choices = h('div', { class: 'qgrid3 qchoices-grid' });
    drawer.body.append(choices, feedback);
    const hintText = h('span', { class: 'txt', id: 'reference-hint', hidden: true });
    const hintButton = h('button', { class: 'lbl', type:'button', 'aria-expanded':'false', 'aria-controls':'reference-hint',
      onclick: (event) => {
        hintText.hidden = !hintText.hidden;
        if (!hintText.hidden) q.assisted = true;
        event.currentTarget.setAttribute('aria-expanded', String(!hintText.hidden));
      } }, icon('bulb'), 'Indice');
    const hint = practice ? h('div', { class: 'qhint' }, hintButton, hintText) : null;
    drawer.body.prepend(hint || document.createTextNode(''));
    const correction = h('section', { class: 'qanswer qpractice-correction', hidden: true });
    const fragments = ['book', 'chapter', 'verse'];
    const fragmentLabels = ['Livre','Chapitre','Verset'];
    const referenceSlots = fragments.map((key,index) => h('span', {
      class:'qslot '+(q.guess[key] ? 'filled' : 'empty')
    }, q.guess[key] || fragmentLabels[index]));
    const referenceAnswer = h('div',{class:'qanswer qanswer-reference'},
      h('div',{class:'head'},icon('edit'),'Ma référence'),
      h('div',{class:'qslots qreference-slots','aria-live':'polite'},referenceSlots));
    let placing=false;

    function update(focus = false) {
      const step = Math.min(q.block, 2);
      PV.util.clear(stage);
      stage.append(h('span', null, 'Étape ' + (step + 1) + ' / 3'), dots(3, q.block));
      prompt.textContent = asks[step];
      PV.ui.typeText(prompt);
      drawer.setTitle(titles[step], asks[step] + ' ' + (passage.excerpt || passage.text));
      if(audio&&!q.done&&!q.spoken){
        q.spoken=true;
        queueMicrotask(()=>ready(()=>{if(book.isConnected)audio.read();}));
      } else if(!audio&&!q.done&&q.spokenStep!==step){
        q.spokenStep=step;
        const words=step===0?asks[step]+' '+(passage.excerpt||passage.text):asks[step];
        queueMicrotask(()=>ready(()=>{if(book.isConnected&&q.block===step)speakPrompt(words,practice);}));
      }
      if (practice) {
        hintText.textContent = [
          passage.testament === 'AT' ? 'Le livre appartient à l’Ancien Testament.' : 'Le livre appartient au Nouveau Testament.',
          'Le livre compte ' + (PV.versification[passage.bookIndex - 1]?.length || CHAPTERS[passage.book] || passage.chapter) + ' chapitres.',
          'Cherchez le numéro du verset dans le chapitre ' + passage.chapter + '.'
        ][step];
        hintText.hidden = true;
        hintButton.setAttribute('aria-expanded', 'false');
      }
      feedback.textContent = '';
      PV.util.clear(choices);
      const optionSet = referenceChoices(q);
      if (q.parcours && optionSet.values.length-q.wrong.size === 2) feedback.textContent = 'Dernier choix';
      for (const value of optionSet.values) {
        const invalid = q.wrong.has(String(value));
        choices.append(h('button', { class: 'qwordbtn' + (String(value).length > 13 ? ' qchoice-long' : '') + (invalid ? ' qwrong' : ''), disabled:invalid, onclick: (event) => {
          if (q.done || placing || q.wrong.has(String(value))) return;
          PV.voice.stopQuestion();
          const fromKeyboard = event.detail === 0;
          if (String(value) === String(optionSet.expected)) {
            PV.ui.gameSound('step');
            const position=q.block, {gain}=q.score.right(position);
            q.guess[fragments[q.block]] = value;
            q.block++;
            const slot=referenceSlots[position];
            const delay=fillChoice(slot,value,fragmentLabels[position]+' : '+value,event.currentTarget,
              practice?null:gain,q.score.earned);
            q.wrong.clear();
            if (q.block < 3) {
              if (!delay) {update(fromKeyboard);return;}
              placing=true;
              event.currentTarget.disabled=true;
              setTimeout(()=>{placing=false;if(slot.isConnected)update(fromKeyboard);},delay);
              return;
            }
            q.done = true;
            if (!practice) { submit(q,referenceResult(q,true),delay,drawer.finish); return; }
            drawer.finish();
            hint.hidden = true;
            PV.util.clear(stage);
            stage.append(h('span', null, '3 / 3'), dots(3, 3));
            prompt.textContent = 'Référence retrouvée';
            finishPractice(passage, correction, 'reference_guidee', !!q.assisted);
            PV.ui.typeText(prompt);
            if (q.faults === 0) PV.ui.celebrate();
          } else {
            const button = event.currentTarget;
            q.wrong.add(String(value));
            PV.ui.gameSound('retry');
            button.classList.add('qwrong');
            button.disabled = true;
            q.faults++;
            const loss=q.score.wrong();
            const remaining = optionSet.values.length-q.wrong.size;
            if (!practice && (q.parcours ? remaining <= 1 : q.faults >= 3)) {
              q.done = true;
              drawer.finish();
              finishBlocs(q, false);
            } else {
              const hint=q.parcours ? (remaining===2?'Dernier choix':'') : (3-q.faults)+' essai(s) restant(s)';
              feedback.textContent=practice?'Essayez une autre proposition ou ouvrez l’indice.' :
                ['Faux choix · −'+pointsText(loss)+' pt sur la suite',hint].filter(Boolean).join(' · ');
              if (fromKeyboard) choices.querySelector('button:not([disabled])')?.focus();
            }
          }
        } }, String(value)));
      }
      if (focus) choices.querySelector('button')?.focus();
    }
    update();
    return h('div', { class: 'qexercise qexercise-blocs' },
      h('div', { class: 'qreference-progress' }, h('span', { class: 'qcount' }, icon('target'), 'Retrouver la référence'), stage),
      practice?null:prompt, book, referenceAnswer, drawer.opener, correction);
  }

  function finishPractice(passage, correction, activity, assisted) {
    PV.store.recordLearning(passage, activity, assisted);
    const spacing = PV.store.spacingFor(passage.id);
    if (!spacing || spacing.next <= Date.now()) PV.store.scheduleReview(passage.id);
    const verse = h('p', null, highlightedPassage(passage));
    correction.append(h('h2', null, passage.ref), verse,
      h('small', { class:'dim' }, passage.translationLabel || 'Louis Segond 1910'),
      PV.voice.readButton(PV.ui.passageText(passage)),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => PV.bible.open(passage) }, icon('book'), 'Lire dans la Bible'),
      PV.ui.learningActions(h('button', { class:'btn btn-primary', onclick:() => {
        if (PV.util.query().source === 'training-words') PV.screens.trainingWordNext(assisted);
        else leavePractice();
      } }, PV.util.query().source === 'training-words' ? 'Continuer l’entraînement' : 'Terminer'),
        passage.modes.dictee ? [{ label:'Vérifier sans aide', icon:'mic', run:() => PV.play.startLearningRecall(passage) }] : []));
    PV.experience.answer(correction.parentElement, { practice:true }, () => {
      if (!correction.isConnected) return;
      correction.hidden = false;
      correction.querySelector('button')?.focus();
    });
  }

  function beginExercise(source){
    if(['training','training-words','seance'].includes(source)||!PV.passes)return true;
    if(PV.passes.available('training'))return PV.passes.take('training');
    PV.router.go('/avancer',{replace:true});
    setTimeout(()=>PV.passes.open(8,'training'),100);
    return false;
  }

  function renderWordsPractice() {
    const params = PV.util.query();
    const requested = PV.store.getPassage(params.passage);
    const passage = params.passage ? (requested?.modes?.mots ? requested : null)
      : PV.store.allPassages().filter((item) => item.modes?.mots).sort((a,b) => a.level-b.level || a.rank-b.rank)[0];
    if (!passage) { unavailablePractice('Mots du verset'); return; }
    const level = ['facile','moyen','maitrise','pro'][(passage.level || 2) - 1];
    if (!wordsLesson || wordsLesson.passage.id !== passage.id || wordsLesson.done) {
      if(!beginExercise(params.source))return;
      wordsLesson = initMots(passage, level);
    }
    mount('Avancer · Entraînement', leavePractice, pausePractice, null, motsBody(wordsLesson, true));
  }

  function unavailablePractice(activity) {
    mount('Avancer · Entraînement', leavePractice, null, null,
      PV.ui.empty({ icon:'book', title:activity + ' indisponible', text:'Choisissez un autre exercice pour cette citation.',
        action:{ label:'Retour', onClick:leavePractice } }));
  }

  function highlightedPassage(passage) {
    const text = passage.text;
    const excerpt = passage.excerpt || text;
    const tagged = passage.extract;
    const start = tagged && text.slice(tagged.start, tagged.end) === excerpt ? tagged.start : text.indexOf(excerpt);
    if (start < 0) return [text];
    return [text.slice(0, start), h('u', null, text.slice(start, start + excerpt.length)), text.slice(start + excerpt.length)];
  }

  function finishBlocs(q, success) {
    submit(q, referenceResult(q,success));
  }

  function referenceResult(q, success) {
    const score=q.score.earned;
    const points={book:q.score.points(0),chapter:q.score.points(1),start:q.score.points(2),end:0};
    return { type:'reference', score, max:10, fidelity:score * 10, points,
      bookExact:!!q.guess.book, chapterOK:!!q.guess.chapter, startOK:!!q.guess.verse, endOK:success,
      parsed:{ ...q.guess, start:q.guess.verse, end:q.guess.verse },
      transcript:'', expected:q.passage.ref, noInvention:true, game:'blocs',
      detail:{ game:'blocs', faults:q.faults, success } };
  }

  function partialResult(session) {
    if (st.done || st.key !== session.id+':'+session.cursor+':'+st.kind) return null;
    const result = st.kind === 'mots' ? (st.picked.length || st.wrong.size ? wordResult(st) : null)
      : (st.block || st.faults ? referenceResult(st,false) : null);
    if (result) result.detail.timedOut = true;
    return result;
  }

  function partialPoints(session) {
    if(st.done||st.key!==session.id+':'+session.cursor+':'+st.kind)return null;
    return {earned:st.score.earned,possible:st.score.earned+st.score.available};
  }

  function submit(q, result, delay, beforeFeedback) {
    if (q.submitted) return;
    q.submitted = true;
    PV.play.submitTextResult(result,delay,beforeFeedback);
  }

  function renderPassageChoice(session,turn,passage) {
    const text='Quel passage correspond à cette référence ? '+PV.voice.referenceForSpeech(passage)+'.';
    const lesson=tray('Choisis le passage',{prompt:text,back:quit,pause:pauseGame,listen:()=>speakPrompt(text,false,true)});
    const candidates=PV.store.allPassages().filter(item=>item.id!==passage.id &&
      item.ref!==passage.ref && PV.study.compact(item.excerpt||item.text)!==PV.study.compact(passage.excerpt||passage.text));
    const rand=PV.util.rng(session.seed+session.cursor+1||Date.now());
    const options=[passage];
    const seen=new Set([passage.ref]);
    for(const item of candidates.slice().sort((a,b)=>(a.bookIndex===passage.bookIndex?0:1)-(b.bookIndex===passage.bookIndex?0:1))){
      if(seen.has(item.ref))continue;
      seen.add(item.ref);options.push(item);
      if(options.length===4)break;
    }
    for(let i=options.length-1;i>0;i--){ const index=Math.floor(rand()*(i+1)); [options[i],options[index]]=[options[index],options[i]]; }
    const control={ submitted:false };
    lesson.body.append(h('div',{class:'bible-list'},options.map(option=>h('button',{type:'button',class:'bible-result',
      onclick:()=>{
        PV.voice.stopQuestion();
        lesson.finish();
        const correct=option.id===passage.id;
        submit(control,{game:'passage-choice',type:'recitation',score:correct?10:0,max:10,fidelity:correct?100:0,
          transcript:option.excerpt||option.text,expected:passage.excerpt||passage.text,
          detail:{game:'passage-choice',success:correct}});
      }},h('span',null,option.excerpt||option.text)))));
    mount('Test de maîtrise',quit,pauseGame,progress(PV.sessionEngine.questionInfo(session),
      PV.play.scoreChip(PV.sessionEngine.currentPlayer(session))),h('div',{class:'qexercise'},
      h('p',{class:'prompt-label'},'Quel passage correspond à cette référence ?'),
      h('div',{class:'prompt-ref'},passage.ref),lesson.opener));
    const key=session.id+':'+session.cursor;
    if(session.lastPassagePrompt!==key){session.lastPassagePrompt=key;speakPrompt(text,false);}
  }

  function renderPractice() {
    const params = PV.util.query();
    const pool = PV.store.allPassages().filter((passage) => passage.modes?.reference);
    const requested = PV.store.getPassage(params.passage);
    const passage = params.passage ? (requested?.modes?.reference ? requested : null)
      : pool.find((item) => item.ref === 'Jean 3:16') || pool[0];
    if (!passage) { unavailablePractice('Retrouver la référence'); return; }
    if (!lesson || lesson.passage.id !== passage.id || lesson.done) {
      if(!beginExercise(params.source))return;
      lesson = initBlocs(passage);
    }
    mount('Avancer · Entraînement', leavePractice, pausePractice, null, blocsBody(lesson, true));
  }

  function leavePractice() {
    PV.voice.stopQuestion();
    lesson = null;
    wordsLesson = null;
    const source = PV.util.query().source;
    const target = { training: '/avancer/entrainement', 'training-words':'/avancer/entrainement', seance: '/avancer/seance' }[source];
    PV.router.go(target || '/avancer');
  }

  function pausePractice() {
    let sheet;
    sheet = PV.modal.open({ title:'Entraînement en pause', placement:'bottom',
      body:h('div',{class:'qpause-card'},h('p', null, 'Reprenez quand vous voulez.'),
        h('button',{class:'btn btn-ghost',type:'button',onclick:()=>PV.play.settings('training')},icon('settings'),'Réglages du jeu')),
      footer:h('button', { class:'btn btn-primary btn-block', onclick:() => PV.modal.close(sheet) }, 'Reprendre') });
  }


  /* ---------- Pause et sortie ---------- */
  function pauseGame() {
    PV.play.pause(true);
    PV.modal.open({
      title: 'Partie en pause',
      period: PV.play.deadline ? 'Le chronomètre est suspendu' : null,
      body: h('div', { class: 'qpause-card' },
        h('div', { class: 'big' }, 'Reprenez quand vous voulez'),
        h('div', { class: 'sub' }, 'Le temps de pause ne compte pas.'),
        h('button', { class:'btn btn-ghost', type:'button',
          onclick:() => PV.play.settings(PV.play.session?.parcours?'parcours':'defi') }, icon('settings'), 'Réglages du jeu')),
      footer: [
        h('button', {
          class: 'btn btn-quiet', onclick: () => PV.modal.close(PV.modal.stack.at(-1))
        }, 'Reprendre'),
        h('button', {
          class: 'btn btn-danger', onclick: () => PV.play.leaveMatch()
        }, 'Quitter')
      ],
      dismissible: false,
      onClose: () => PV.play.pause(false)
    });
  }

  function quit() {
    PV.play.pause(true);
    PV.modal.confirm({
      title: 'Quitter la partie ?',
      text: 'La manche en cours sera perdue ; les évaluations déjà enregistrées sont conservées.',
      confirmLabel: 'Quitter', danger: true
    }).then((ok) => {
      if (ok) PV.play.leaveMatch();
      else PV.play.pause(false);
    });
  }

  PV.screens = PV.screens || {};
  PV.screens.quiz = renderQuiz;
  PV.screens.referencePractice = renderPractice;
  PV.screens.wordsPractice = renderWordsPractice;
  PV.quiz = { reset() { st = { key: null }; }, get state() { return st; }, highlightedPassage, partialResult, partialPoints };
})(window.PV = window.PV || {});

