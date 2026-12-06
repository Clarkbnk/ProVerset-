/* PRO VERSETS+ — parcours de jeu (visuels 1 à 4)
   Studio → concentration (récitation / référence) → résultat → classement de tour.
   Composition et hiérarchie fidèles aux références ; contenus pilotés par l'état réel. */
(function (PV) {
  'use strict';
  const { h, icon, fmtDuration, plural, sum, clamp } = PV.util;
  const { toast, avatar, lockup, wave, laurel, hexPlate } = PV.ui;

  const play = {
    session: null,
    lastResult: null,
    question: null,
    state: 'studio_pret',
    timers: [],
    cleanup: null
  };
  let finishedReport;
  let matchPortraits;

  /* ---------- Utilitaires ---------- */
  function estimateSeconds(passage) {
    const words = (passage.text || '').split(/\s+/).filter(Boolean).length;
    return clamp(Math.round(words * 0.55 + 7), 12, 60);
  }

  function clearTimers() {
    play.timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
    play.timers = [];
  }

  function start(session, { immediate = false, replace = false } = {}) {
    if (!PV.router.go('/defi/studio', { replace })) return false;
    play.session = session;
    session.autoLaunch = immediate && session.mode!=='amis';
    const objective = session.engagementId && PV.store.activeEngagement();
    if (objective && objective.id === session.engagementId) {
      session.experienceGoalPending = PV.analytics.engagementProgress(objective).mastered < objective.target;
    }
    session.simulated = !!PV.sim;
    play.lastResult = null;
    play.deadline = null;
    play.fallback = false;
    play.pauseAt = null;
    play.manualPause = false;
    play.preparing = false;
    play.readingIntro = false;
    play.readingQuestion = false;
    play.voiceIssue = false;
    play.state = 'studio_pret';
    return true;
  }

  /* ---------- Chrono global (durée d'essai, à valider) ---------- */
  let timerHandle = null;

  function timerText() {
    if (!play.deadline) return '';
    const left = Math.max(0, Math.ceil((play.deadline - (play.pauseAt || Date.now())) / 1000));
    const m = Math.floor(left / 60);
    const sec = left % 60;
    return m + ':' + String(sec).padStart(2, '0');
  }

  function timerChipText() {
    if (!play.deadline) return '';
    const left = Math.max(0, Math.ceil((play.deadline - (play.pauseAt || Date.now())) / 1000));
    const m = Math.floor(left / 60);
    return m + ':' + String(left % 60).padStart(2, '0');
  }

  /** Pause explicite : le temps de pause ne compte pas. */
  function setPaused(on) {
    play.manualPause = on;
    updateClockPause();
  }

  function updateClockPause() {
    if (play.manualPause || play.preparing || play.readingIntro || play.readingQuestion || play.voiceIssue || document.hidden) {
      if (play.deadline && !play.pauseAt) play.pauseAt = Date.now();
    } else if (play.pauseAt && play.deadline) {
      play.deadline += Date.now() - play.pauseAt;
      play.pauseAt = null;
    }
  }

  function timerChip() {
    if (!play.deadline) return null;
    return h('span', { class: 'q-badge pv-timer', 'aria-live': 'polite' }, timerText());
  }

  function mountTimer() {
    if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
    let float = document.getElementById('pv-timer-float');
    if (!play.deadline) {
      if (float) float.remove();
      return;
    }
    if (!float) {
      float = h('div', { id: 'pv-timer-float', class: 'pv-timer-float', 'aria-live': 'polite' }, timerText());
      document.getElementById('layer').appendChild(float);
    }
    if (!mountTimer.bound) {
      mountTimer.bound = true;
      document.addEventListener('visibilitychange', updateClockPause);
    }
    const tick = () => {
      if (!play.deadline || play.pauseAt) return;
      const ring = document.querySelector('.qring[data-global]');
      if (ring) {
        ring.textContent = timerText();
        const remaining = Math.max(0, play.deadline - Date.now());
        ring.style.setProperty('--timer-remaining', String(Math.min(100, remaining * 100 / play.clockDuration)) + '%');
      }
      const left = Math.max(0, Math.ceil((play.deadline - (play.pauseAt || Date.now())) / 1000));
      if (float) float.textContent = timerText();
      if (float) float.classList.toggle('low', left <= 30);
      ring?.classList.toggle('qring-low', left > 0 && left <= 5);
      if (ring && left > 0 && left <= 5 && !play.session.clockAlerted) {
        play.session.clockAlerted = true;
        PV.ui.gameSound('warning');
        PV.experience.cue('TIMER_WARNING', { target:ring });
      }
      if (Date.now() >= play.deadline) {
        clearInterval(timerHandle); timerHandle = null;
        play.deadline = null;
        if (play.perQuestion && play.session) {
          float?.remove();
          PV.modal.closeAll();
          const type=PV.sessionEngine.currentTurn(play.session).question.type;
          submitTextResult(PV.quiz?.partialResult(play.session)||{type,score:0,max:10,fidelity:0,transcript:'',detail:{timedOut:true}});
          return;
        }
        if (play.session) {
          play.session.expired = true;
          const partial = PV.quiz?.partialResult(play.session);
          if (partial) PV.sessionEngine.applyResult(play.session,partial,{simulated:play.session.simulated});
        }
        if (float) float.remove();
        clearTimers();
        finishContinuous(play.session);
      }
    };
    tick();
    timerHandle = setInterval(tick, 500);
  }

  function armTimer() {
    const s = play.session;
    if (!s || play.deadline) return;
    play.perQuestion=s.mode==='amis' && !s.timerMs && s.gameMode==='text';
    play.clockDuration=s.timerMs || (play.perQuestion?30000:0);
    if (!play.clockDuration) return;
    if (play.perQuestion) s.clockAlerted=false;
    play.deadline = Date.now() + play.clockDuration;
    updateClockPause();
  }

  function startLearningRecall(passage, options = {}) {
    if (!passage?.modes?.dictee) { PV.ui.toast('Récitation indisponible pour cette citation.'); return; }
    const session = PV.sessionEngine.build({ mode:'solo', gameMode:'voice', hub:'avancer',
      passageIds:[passage.id], questionsPerPlayer:1, level:['facile','moyen','maitrise','pro'][(passage.level || 2)-1] });
    if (!session.turns.length) { PV.ui.toast('Aucun rappel disponible pour cette citation.'); return; }
    session.learning = { guided: !!options.guided, returnTo: options.returnTo || '/avancer' };
    if (options.guided) {
      let entry;
      const launch = () => {
        PV.modal.close(entry);
        start(session);
      };
      entry = PV.modal.open({ title:'Récitation guidée', period:passage.ref,
        body:h('div', { class:'learning-context' }, h('p', { class:'verse-text' }, PV.ui.passageText(passage)),
          PV.voice.readButton(PV.ui.passageText(passage))),
        footer:h('button', { class:'btn btn-primary btn-block', onclick:launch }, 'Réciter'),
        onClose:() => PV.voice.stopSpeaking() });
    } else start(session);
  }

  /** Preuve autonome : uniquement un rappel dédié réussi. */
  function recordEvidence(session, turn, result) {
    if (session?.learning?.guided || !turn || !result || result.score < 9 || session.simulated || turn.playerId !== session.players[0].id) return;
    if (result.help || result.assistance || result.uncertain) return;
    // Une preuve exige un rappel autonome : jamais un jeu de mots, de blocs,
    // une saisie de secours ni un mode sans dictée.
    if (session.gameMode === 'text') return;
    if (turn.question.kind) return;
    if (play.fallback) return;
    const kind = turn.question.type;
    if (kind !== 'recitation' && kind !== 'reference') return;
    return PV.store.addEvidence({
      passageId: turn.question.passageId,
      kind,
      modality: 'voice',
      autonomous: true,
      score: result.score,
      mode: 'rappel_autonome',
      confidence: result.confidence,
      track: session.track || null
    });
  }

  /** Enregistre une réponse du jeu sans dictée et présente le retour dans la question. */
  function submitTextResult(result,delay=0,beforeFeedback) {
    const s = play.session;
    const turn = PV.sessionEngine.currentTurn(s);
    if (!s || !turn) { PV.router.go('/defi'); return; }
    const passage = PV.store.getPassage(turn.question.passageId);
    const player = PV.sessionEngine.currentPlayer(s);
    const record = PV.sessionEngine.applyResult(s,result,{simulated:s.simulated,studyExcluded:!!result.detail?.timedOut});
    const feedback = { turn, score:result, record, passage, player, type:result.type };
    play.lastResult=feedback;
    play.preparing = true;
    PV.voice.stopQuestion();
    updateClockPause();
    if (play.perQuestion) { play.deadline=null;play.pauseAt=null;mountTimer(); }
    play.state = 'evaluation';
    const reveal=()=>{
      if (play.session!==s||play.lastResult!==feedback) return;
      beforeFeedback?.();
      showFeedback();
    };
    if (delay) play.timers.push(setTimeout(reveal,delay)); else reveal();
  }

  function finishContinuous(session) {
    if (!session) return;
    if (session.parcours || (!session.expired && session.players.length===2 && !session.tiebreak && PV.sessionEngine.isTie(session))) {
      PV.router.go('/defi/classement');
      return;
    }
    const record=PV.sessionEngine.finish(session);
    if(record) {
      if (session.mode==='amis') matchPortraits={id:record.id,players:session.players};
      PV.router.setGuard(null);
      play.session=null;
      play.deadline=null;
      play.pauseAt=null;
      clearTimers();
      mountTimer();
      finishedReport = record.id;
      PV.router.go('/defi/rapport/'+record.id);
    }
    else leaveMatch();
  }

  function showFeedback() {
    const session=play.session, result=play.lastResult;
    if (!session || !result) return;
    const exercise=document.querySelector('.qexercise, .conc-arena');
    if(!exercise){ PV.router.go('/defi/resultat');return; }
    const total=document.querySelector('.q-score-chip b');
    if(total&&result.player)total.textContent=result.player.score.toLocaleString('fr-FR',{maximumFractionDigits:1});
    const next=PV.sessionEngine.currentTurn(session);
    const player=PV.sessionEngine.currentPlayer(session);
    const handoff=next && next.playerId!==result.turn.playerId;
    const phase=next && session.phases[next.phaseIndex];
    const duelStart=phase && next.phaseIndex!==result.turn.phaseIndex && (phase.semifinals || phase.finalists);
    let timeout;
    let holdTimer;
    let origin;
    const solo = session.players.length === 1;
    const advance=()=>{
      if(play.session!==session||play.lastResult!==result||!feedback.isConnected) return;
      clearTimeout(timeout);
      clearTimeout(holdTimer);
      PV.experience.cancel();
      PV.voice.stopSpeaking();
      play.lastResult=null;
      if(!next){finishContinuous(session);return;}
      const passage=PV.store.getPassage(next.question.passageId);
      play.question={turn:next,passage,type:next.question.type};
      play.preparing=true;
      play.state='preparation_3s';
      if (session.mode==='amis' || duelStart) {
        session.autoLaunch=session.mode!=='amis';
        PV.router.go('/defi/studio');
        return;
      }
      const target=session.gameMode==='text'?'/defi/quiz':'/defi/concentration';
      if(session.gameMode==='text'){play.preparing=false;updateClockPause();}
      if(PV.router.path===target) PV.router.render();
      else PV.router.go(target);
    };
    const text = PV.ui.passageText(result.passage);
    const nextButton = h('button',{class:'btn btn-primary btn-sm',type:'button',onclick:advance},
      handoff?'À '+player.name+' de jouer':duelStart?phase.name:next?'Question suivante':'Voir le résultat final');
    const holdButton = solo ? h('button', { class:'btn btn-ghost btn-sm', type:'button', onclick:hold }, 'Garder la correction') : null;
    const listen=PV.voice.readButton((result.type==='reference'?PV.voice.referenceForSpeech(result.passage)+'. ':'')+text,'Écouter la correction');
    listen.addEventListener('click',()=>{ if(solo)hold(); },{capture:true});
    const passageButton = h('button',{class:'btn btn-ghost btn-sm',type:'button',onclick:()=>{
      clearTimeout(timeout);
      if(solo)hold();
      PV.passageSheet.open(result.passage,{origin:'correction'});
    }},'Fiche du passage');
    const holdStatus = h('span', { class:'small', role:'status', hidden:true }, 'Correction gardée à l’écran.');
    function hold() {
      if (!feedback.isConnected || !holdStatus.hidden) return;
      clearTimeout(timeout);
      holdStatus.hidden = false;
      if (document.activeElement === holdButton) nextButton.focus({ preventScroll: true });
      holdButton.hidden = true;
      nextButton.textContent = 'Continuer';
    }
    function endPress() { clearTimeout(holdTimer); origin = null; }
    const feedback=h('section',{class:'pv-inline-result'+(result.score.score===10?' perfect':''),
      onpointerdown:event=>{
        if (!solo || event.button !== 0 || event.target.closest('button, a')) return;
        origin = [event.clientX, event.clientY];
        holdTimer = setTimeout(hold, 480);
      }, onpointermove:event=>{
        if (origin && Math.hypot(event.clientX-origin[0], event.clientY-origin[1])>12) endPress();
      }, onpointerup:endPress, onpointercancel:endPress, onpointerleave:endPress },
      h('div',{class:'pv-inline-summary',role:'status'},icon(result.score.score>=8?'check':'book'),
        h('strong',null,SCORE_LABEL(result.score.score)),h('b',null,'+'+result.score.score.toLocaleString('fr-FR',{maximumFractionDigits:1})+' / 10 points')),
      h('div', { class:'pv-feedback-answer' },
        h('small', null, result.type === 'recitation' ? 'Réponse attendue' : 'Référence attendue'),
        h('strong',null,result.passage.ref), h('p',null,text)),
      h('div', { class:'pv-feedback-actions' },nextButton,holdButton,listen,passageButton,solo?holdStatus:null));
    const score = result.score.score;
    const earlier = PV.store.attemptsFor(result.passage.id).filter(item => item.id !== result.record?.id);
    const recovered = score >= 9 && earlier.at(-1)?.score < 7;
    const objective = session.experienceGoalPending && PV.store.activeEngagement();
    const goalAchieved = !!objective && objective.id === session.engagementId && PV.analytics.engagementProgress(objective).mastered >= objective.target;
    if (goalAchieved) session.experienceGoalPending = false;
    PV.router.setGuard(studioGuard);
    PV.experience.answer(exercise, { score, recovered, timeout:result.score.detail?.timedOut, streak:session.lastOutcome?.combo || 0, goalAchieved }, () => {
      if (play.session !== session || play.lastResult !== result || !exercise.isConnected) return;
      exercise.append(feedback);
      feedback.scrollIntoView({block:'nearest',behavior:'instant'});
      if (!next || !handoff) {
        const words = text.trim().split(/\s+/).length;
        timeout = setTimeout(advance, Math.max(4000, Math.min(8000, words * 220)));
        play.timers.push(timeout);
      }
    });
  }

  function ensureSession() {
    if (!play.session) { PV.router.go('/defi'); return false; }
    if (!PV.sessionEngine.currentTurn(play.session)) { PV.router.go('/defi/classement'); return false; }
    return true;
  }

  const SCORE_LABEL = (n) => n >= 9 ? 'EXCELLENT !' : n >= 8 ? 'TRÈS BIEN !' : n >= 7 ? 'BIEN !' : n >= 5 ? 'PAS MAL' : 'À REVOIR';
  function playerAvatar(player, options) {
    const portrait=player?.portrait === undefined ? Number(player?.id?.slice(1))-1 : player.portrait;
    return avatar(player?.name || '?',{...options,portrait,photo:player?.photo});
  }

  function activePlayerBadge(session, turn) {
    if (session?.mode !== 'amis' || !turn) return null;
    const player=PV.sessionEngine.currentPlayer(session);
    if (!player) return null;
    const phase=session.phases[turn.phaseIndex];
    const arrival=session.activePlayerShown!==turn.playerId || session.activePhaseShown!==turn.phaseIndex;
    session.activePlayerShown=turn.playerId;
    session.activePhaseShown=turn.phaseIndex;
    return h('div', { class:'pv-turn-player' + (arrival && PV.experience.animated() ? ' arrival' : ''), role:'status' },
      playerAvatar(player,{size:30}),
      h('span',{class:'pv-turn-copy'},h('span',null,'Joueur actif'),h('strong',null,player.name)),
      h('span',{class:'pv-turn-phase'},phase?.name || 'Défi'));
  }

  function scoreChip(player) {
    const session=play.session;
    const enteringFinal=session&&!session.finalStarted&&PV.sessionEngine.currentPhase(session)?.finalists;
    const base=enteringFinal?0:player?.score||0;
    return h('span',{class:'q-score-chip','data-score-base':base,role:'status'},
      h('small',null,'Total'),h('span',{class:'q-score-value'},h('b',null,base.toLocaleString('fr-FR',{maximumFractionDigits:1})),h('span',null,' pts')));
  }

  function pauseForReading(active) { play.readingIntro=active;updateClockPause(); }
  function pauseForQuestion(active) { play.readingQuestion=active;updateClockPause(); }

  function autoLaunchStudio(session, arena, delay = 0) {
    if (!session.autoLaunch) return;
    session.autoLaunch=false;
    const run=()=>{
      const launch=arena.querySelector('#lancerBtn');
      if (!launch?.isConnected || play.session!==session || launch.disabled) return;
      if (PV.modal.stack.length) {
        play.timers.push(setTimeout(run,180));
        return;
      }
      lancer(launch);
    };
    if (delay) play.timers.push(setTimeout(run,delay));
    else queueMicrotask(run);
  }

  /* ---------- VISUEL 1 — Studio ---------- */
  function renderStudio() {
    if (PV.play && PV.play.mountTimer) PV.play.mountTimer();
    if (!ensureSession()) return;
    const view = document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');

    const s = play.session;
    const turn = PV.sessionEngine.currentTurn(s);
    const player = PV.sessionEngine.currentPlayer(s);
    const passage = PV.store.getPassage(turn.question.passageId);
    const tour = PV.sessionEngine.tourInfo(s);
    const q = PV.sessionEngine.questionInfo(s);
    if (!passage) { PV.router.go('/defi'); return; }

    const pair = tour.phase?.semifinals
      ? tour.phase.pairs?.find((players) => players.some((entry) => entry.id === player.id))
      : tour.phase?.finalists && !s.tiebreak ? tour.phase.finalistIds.map((id) => s.players.find((entry) => entry.id === id)) : null;
    if (pair?.length === 2 && s.mode!=='amis') {
      const arena=renderDuel(view, pair, tour.phase.semifinals ? 'Demi-finale' : 'Grande finale',
        'Question ' + q.no + ' / ' + q.total + ' · À ' + player.name + ' de jouer', lancer);
      PV.router.setGuard(studioGuard);
      autoLaunchStudio(s, arena, PV.experience.animated() ? 720 : 0);
      return;
    }
    const maxScore = Math.max(1, ...s.players.map((p) => p.score));

    const stage = h('div', { class: 'stage-wrap' },
      h('span', { class: 'stage-banner left', 'aria-hidden': 'true', html: icon('book') }),
      h('span', { class: 'stage-banner right', 'aria-hidden': 'true', html: icon('trophy') }),
      h('div', { class: 'stage' },
        (s.combo && s.combo[player && player.id] >= 2)
          ? h('div', { class: 'combo-badge' }, h('span', { html: icon('flame') }), `Série ×${s.combo[player.id]}`)
          : null,
        playerAvatar(player,{size:96,crown:true,glow:true}),
        h('h1', { class: 'stage-name gold-text' }, (player ? player.name : '').toUpperCase()),
        h('p', { class: 'stage-sub' }, 'À toi de jouer !'),
        pair ? h('span',{class:'stage-opponent'},tour.phase.name+' · face à '+pair.find(entry=>entry.id!==player.id).name) : null
      ),
      h('button', {
        class: 'btn-lancer', type: 'button', id: 'lancerBtn',
        onclick: (e) => lancer(e.currentTarget)
      }, h('span', { html: icon('play') }), 'LANCER')
    );

    const players = h('div', { class: 'players' + (s.players.length > 2 ? ' many' : '') },
      s.players.map((p) => {
        const active = player && p.id === player.id;
        const ratio = maxScore ? clamp(p.score / maxScore, 0, 1) : 0;
        return h('button', {
          class: 'player-card' + (active ? ' active' : ''), type: 'button',
          'aria-label': `${p.name}, ${p.score} points`,
          onclick: () => playerSheet(p)
        },
          h('span', { class: 'top' },
            playerAvatar(p,{size:26}),
            h('span', { class: 'nm' }, p.name),
            h('span', { class: 'pts' }, String(p.score), h('small', null, ' pts'))
          ),
          h('span', { class: 'pbar' }, h('i', { style: { width: Math.round(ratio * 100) + '%' } }))
        );
      })
    );

    const arena = h('div', { class: 'arena studio-arena studio-hero'+(PV.experience.animated()?' studio-arrival':'') },
      h('div', { class: 'beam left' }), h('div', { class: 'beam right' }),
      h('header', { class: 'arena-top' },
        h('button', { class: 'orb-btn', 'aria-label': 'Quitter la partie', onclick: homeDialog }, h('span', { html: icon('home') })),
        h('div',{class:'studio-brand-lockup'},h('img',{src:'assets/branding/jeu-192.png',alt:''}),
          h('strong',null,'Pro Versets',h('b',null,'+')),h('span',null,'Apprends · Relève le défi · Deviens champion')),
        h('div', { class: 'row-center', style: { gap: '6px' } },
          h('button', { class: 'orb-btn' + (PV.store.state.prefs.sound ? ' on' : ''), 'aria-label': 'Sons du jeu', 'aria-pressed': String(!!PV.store.state.prefs.sound), onclick: soundToggle }, h('span', { html: icon('volume') })),
          h('button', { class: 'orb-btn', 'aria-label': 'Réglages du jeu', onclick: () => studioSettings(s.parcours?'parcours':'defi') }, h('span', { html: icon('settings') }))
        )
      ),
      h('div', { class: 'ctx-row' },
        hexPlate([h('span', { html: icon('chart') }), s.hub === 'parcours' ? `Niveau ${s.tribe + 1} / 12` : `Niveau : ${PV.scoring.LEVEL_LABEL[s.level]}`], { cls: 'ctx' }),
        hexPlate(`TOUR ${tour.index} / ${tour.total}`, { cls: 'ctx center' }),
        hexPlate(`Question ${q.no} / ${q.total}`, { cls: 'ctx' })
      ),
      PV.journey?.context(s),
      stage,
      players,
      h('img', { class:'studio-book-floor studio-book-podium', src:'assets/img/relief/studio-book.webp', alt:'' })
    );

    view.appendChild(arena);
    // La lumière de la scène suit le joueur actif
    const activeIdx = Math.max(0, s.players.indexOf(player));
    arena.style.setProperty('--lightx', `${s.players.length > 1 ? 28 + activeIdx * (44 / Math.max(1, s.players.length - 1)) : 50}%`);
    PV.router.setGuard(studioGuard);
    autoLaunchStudio(s,arena);
  }

  function renderDuel(view, pair, title, subtitle, launch) {
    const showCup = title === 'Grande finale';
    const reduced = document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const trophy = !showCup ? null : reduced
      ? h('img', { class: 'duel-cup-static', src: 'assets/img/relief/coupe.webp', alt: '' })
      : h('iframe', { class: 'duel-cup-3d', src: 'assets/studio/embleme.html?tribu=lion&scene=coupe', tabindex: '-1', title: 'Coupe de la finale' });
    const card = (player) => h('div', { class: 'duel-player' },
      playerAvatar(player,{size:106,glow:true}),
      h('strong', null, player.name),
      h('span', null, player.score + ' pts'));
    return view.appendChild(h('div', { class: 'arena studio-arena duel-arena studio-hero' + (showCup ? ' duel-final' : '') },
      h('header', { class: 'arena-top' },
        h('button', { class: 'orb-btn', 'aria-label': 'Quitter la partie', onclick: homeDialog }, h('span', { html: icon('home') })),
        lockup({ tagline: true }),
        h('div', { class: 'duel-controls' },
          h('button', { class: 'orb-btn', 'aria-label': 'Sons du jeu', 'aria-pressed': String(!!PV.store.state.prefs.sound), onclick: soundToggle }, icon('volume')),
          h('button', { class: 'orb-btn', 'aria-label': 'Réglages du jeu', onclick: () => studioSettings('defi') }, icon('settings')))),
      h('h1', { class: 'duel-title' }, PV.ui.hexPlate(title, { big: true })),
      showCup ? h('p', { class: 'duel-caption' }, subtitle === 'La question décisive' ? subtitle : 'Face-à-face des finalistes') : null,
      h('div', { class: 'duel-pair' }, card(pair[0]),
        h('div', { class: 'duel-versus', 'aria-hidden': 'true' }, trophy, h('b', null, 'VS')),
        card(pair[1])),
      h('p', { class: 'duel-meta' }, subtitle),
      h('button', { class: 'btn-lancer', id: 'lancerBtn', onclick: (event) => launch(event.currentTarget) }, h('span', { html: icon('play') }), 'LANCER'),
      h('img', { class:'studio-book-floor', src:'assets/img/relief/studio-floor.webp', alt:'' })
    ));
  }

  function bibleSvg() {
    return `<svg viewBox="0 0 120 64" fill="none">
      <defs><linearGradient id="bibleG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FFF1CE"/><stop offset="55%" stop-color="#E3C07A"/><stop offset="100%" stop-color="#A87C33"/>
      </linearGradient></defs>
      <path d="M60 20c-10-7-24-7-38-3v34c14-4 28-4 38 3 10-7 24-7 38-3V17c-14-4-28-4-38 3z" fill="url(#bibleG)" opacity="0.18"/>
      <path d="M60 20c-10-7-24-7-38-3v34c14-4 28-4 38 3 10-7 24-7 38-3V17c-14-4-28-4-38 3z" stroke="url(#bibleG)" stroke-width="2"/>
      <path d="M60 20v34" stroke="url(#bibleG)" stroke-width="1.5" opacity="0.9"/>
      <path d="M30 27c8-1.6 16-1.2 24 2M30 34c8-1.6 16-1.2 24 2M30 41c8-1.6 16-1.2 24 2" stroke="#FFF1CE" stroke-width="0.9" opacity="0.45"/>
      <path d="M90 27c-8-1.6-16-1.2-24 2M90 34c-8-1.6-16-1.2-24 2M90 41c-8-1.6-16-1.2-24 2" stroke="#FFF1CE" stroke-width="0.9" opacity="0.45"/>
    </svg>`;
  }

  function archSvg() {
    return `<svg class="arch-svg" viewBox="0 0 390 520" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="archGold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#6f4a15"/><stop offset="16%" stop-color="#E3C07A"/>
          <stop offset="33%" stop-color="#FFF3D2"/><stop offset="50%" stop-color="#BD9143"/>
          <stop offset="67%" stop-color="#FFF3D2"/><stop offset="84%" stop-color="#E3C07A"/><stop offset="100%" stop-color="#6f4a15"/>
        </linearGradient>
      </defs>
      <path d="M 4 520 C 4 150 80 12 195 12 C 310 12 386 150 386 520" fill="none" stroke="url(#archGold)" stroke-width="3"/>
      <path d="M 22 520 C 22 168 92 30 195 30 C 298 30 368 168 368 520" fill="none" stroke="#FFF3D2" stroke-opacity="0.13" stroke-width="1"/>
    </svg>`;
  }

  function archLayer() {
    return h('div', { class: 'arch-holder', html: archSvg(), 'aria-hidden': 'true' });
  }

  function lancer(btn) {
    if (btn.disabled) return;              // pas de double clic
    play.preparing = true;
    play.fallback = false;
    if (play.session.gameMode !== 'text') armTimer();
    PV.ui.gameSound('prepare');
    updateClockPause();
    btn.disabled = true;
    btn.classList.add('pressed');
    play.state = 'transition';
    // Flash doré de transition
    const reduced = document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      const flash = h('div', { class: 'flash', 'aria-hidden': 'true' });
      document.getElementById('layer').appendChild(flash);
      setTimeout(() => flash.remove(), 250);
    }
    const s = play.session;
    const turn = PV.sessionEngine.currentTurn(s);
    play.question = {
      turn,
      passage: PV.store.getPassage(turn.question.passageId),
      type: turn.question.type
    };
    // Transition de 0,5 à 0,8 s avant la question (dictée ou jeu sans dictée)
    play.timers.push(setTimeout(() => {
      play.state = 'preparation_3s';
      if (s.gameMode === 'text') { play.preparing = false; updateClockPause(); }
      PV.router.go(s.gameMode === 'text' ? '/defi/quiz' : '/defi/concentration');
    }, reduced ? 0 : 240));
  }

  function leaveMatch() {
    const route = play.session?.learning?.returnTo || (play.session?.studyTest ? '/bible/passages' : play.session?.hub === 'parcours' ? '/parcours' : '/defi');
    if (play.cleanup) play.cleanup();
    PV.voice.stopQuestion();
    clearTimers();
    play.session = null;
    play.deadline = null;
    play.pauseAt = null;
    mountTimer();
    PV.modal.closeAll();
    PV.router.setGuard(null);
    PV.router.go(route);
  }

  async function homeDialog() {
    setPaused(true);
    const leave = await PV.modal.confirm({
      title: 'Quitter la partie ?',
      text: 'Vos réponses déjà jouées restent dans votre historique. La partie en cours s’arrête.',
      confirmLabel: 'Quitter', cancelLabel: 'Reprendre', danger: true
    });
    if (leave) leaveMatch();
    else setPaused(false);
  }

  function soundToggle(event) {
    const next = !PV.store.state.prefs.sound;
    PV.store.setPref('sound', next);
    event.currentTarget.classList.toggle('on', next);
    event.currentTarget.setAttribute('aria-pressed', String(next));
    if (next) PV.ui.gameSound('prepare');
  }

  function studioSettings(active) {
    const prefs = PV.store.state.prefs;
    function toggle(key, label, enabled, value) {
      return h('div', { class: 'switch-row' }, h('span', { class: 'grow' }, label),
        h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-label': label,
          'aria-checked': String(enabled()), onclick: (event) => {
            PV.store.setPref(key, value(!enabled()));
            event.currentTarget.setAttribute('aria-checked', String(enabled()));
            PV.app.applyPrefs();
            if (key === 'quietGame' && prefs.quietGame) {
              PV.experience.cancel();
              PV.ui.stopGameSound();
            }
            if (key==='gameReadQuestions'&&prefs.gameReadQuestions===false)PV.voice.stopQuestion();
            const sound = document.querySelector('.arena-top [aria-label="Sons du jeu"]');
            if (sound && key === 'sound') {
              sound.classList.toggle('on', prefs.sound);
              sound.setAttribute('aria-pressed', String(prefs.sound));
            }
          } }));
    }
    const flag = (key, label, fallback = false) => toggle(key, label, () => prefs[key] ?? fallback, (on) => on);
    const select = (label, key, options, fallback) => h('label', { class:'field' }, label,
      h('select', { class:'select', onchange:event=>PV.store.setPref(key,event.target.value) },
        options.map(([value,text])=>h('option',{value,selected:(prefs[key] ?? fallback)===value},text))));
    const volume = (label,key,fallback) => h('label', { class:'field' }, label,
      h('input', { type:'range', min:0, max:1, step:.05, value:prefs[key] ?? fallback,
        oninput:event=>PV.store.setPref(key,Number(event.target.value)) }));
    let entry;
    entry = PV.modal.open({
      title: 'Réglages du jeu',
      placement: 'bottom',
      body: h('div', { class: 'game-option-stack' },
        h('h3', null, 'Ambiance du studio'),
        toggle('sound', 'Sons du jeu', () => !!prefs.sound, (on) => on),
        toggle('motion', 'Animations réduites', () => prefs.motion === 'reduced', (on) => on ? 'reduced' : 'full'),
        flag('gameMusic', 'Jingles musicaux', true),
        flag('gameCoach', 'Commentateur vocal', true),
        flag('gameReadQuestions','Lire les questions à voix haute',true),
        h('details', { class: 'game-more' },
          h('summary', { class: 'game-advanced' },
            h('span', { class: 'game-advanced-plus', 'aria-hidden': 'true' }), h('strong', null, 'Options avancées de l’ambiance')),
          select('Profil d’ambiance','experience',[['discreet','Discret'],['balanced','Équilibré'],['immersive','Immersif']],'balanced'),
          flag('quietGame','Mode silencieux'),
          flag('gameMotion','Animations de jeu',true),
          flag('gameContrast','Contraste renforcé'),
          flag('gameParticles','Particules de célébration',true),
          flag('gameVibration','Vibration au toucher'),
          h('fieldset', { class: 'game-option-group' }, h('legend', null, 'Qualité graphique'),
            h('div', { class: 'game-choice-grid' },
              ['eco', 'standard', 'ultra'].map((quality, index) => h('button', {
                type: 'button', class: 'game-choice', 'aria-pressed': String(prefs.quality === quality),
                onclick: (event) => {
                  PV.store.setPref('quality', quality);
                  PV.app.applyPrefs();
                  Array.from(event.currentTarget.parentNode.children).forEach((button) =>
                    button.setAttribute('aria-pressed', String(button === event.currentTarget)));
                }
              }, ['Éco', 'Standard', 'Ultra'][index])))),
          h('label', { class: 'field game-effect-range' },
            h('span', null, 'Intensité des effets'),
            h('input', { type: 'range', min: '0', max: '1', step: '0.1', value: String(prefs.fx),
              oninput: (event) => { PV.store.setPref('fx', Number(event.target.value)); PV.app.applyPrefs(); } })),
          volume('Volume des jingles','musicVolume',.65),
          volume('Volume des effets sonores','effectsVolume',.65),
          flag('gameCaptions','Sous-titres du coach',true),
          select('Fréquence du coach','coachFrequency',[['rare','Rare'],['normal','Normale'],['often','Fréquente']],'normal'),
          select('Style de voix','gameVoice',[['calm','Coach calme'],['dynamic','Présentateur dynamique'],['guide','Guide pédagogique']],'guide'),
          volume('Volume du commentateur','coachVolume',.75)),
        play.session ? h('p',{class:'game-option-hint'},'Les réglages de partie s’appliquent au prochain lancement.') : null,
        PV.gameSetup.settings(active)
      ),
      footer: h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.close(entry) }, 'Terminé')
    });
  }


  function playerSheet(p) {
    const done = play.session.results.filter((r) => r.playerId === p.id);
    const avg = done.length ? Math.round((sum(done, (r) => r.result.score) / done.length) * 10) / 10 : null;
    PV.modal.open({
      title: p.name,
      period: `${p.score} points · ${done.length} question(s) jouée(s)`,
      body: h('div', null,
        h('div', { class: 'split-kpi', style: { marginTop: '0' } },
          PV.ui.statChip('Score total', String(p.score)),
          PV.ui.statChip('Moyenne', avg === null ? '—' : `${avg}/10`)),
        h('div', { class: 'section-label' }, 'Questions jouées'),
        done.length
          ? h('div', { class: 'list' }, done.map((r) => {
              const ps = PV.store.getPassage(r.passageId);
              return h('div', { class: 'history-item' },
                h('div', { class: 'top' },
                  h('span', { class: 'ref' }, ps ? ps.ref : ''),
                  h('span', { class: 'badge plain', style: { marginLeft: 'auto' } }, r.turn.question.type === 'recitation' ? 'Récitation' : 'Référence'),
                  h('span', { class: 'sc', style: { color: PV.ui.scoreColor(r.result.score), marginLeft: '8px' } }, `${r.result.score}/10`)));
            }))
          : h('p', { class: 'explain' }, 'Aucune question jouée pour ce joueur.'),
        h('p', { class: 'tiny dim', style: { marginTop: '10px' } }, 'Détail complet disponible dans le rapport de partie.')
      ),
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  function studioGuard(from, to) {
    if (['/defi/studio', '/defi/concentration', '/defi/quiz', '/defi/resultat', '/defi/classement'].includes(to) || to.startsWith('/defi/rapport/')) return true;
    if (!play.session) return true;
    homeDialog();
    return false;
  }

  /* ---------- VISUELS 2 & 3 — Concentration ---------- */
  function renderConcentration() {
    if (PV.play && PV.play.mountTimer) PV.play.mountTimer();
    if (!ensureSession() || !play.question) { PV.router.go('/defi/studio'); return; }
    const view = document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');
    clearTimers();

    const s = play.session;
    const turn = PV.sessionEngine.currentTurn(s);
    const player = PV.sessionEngine.currentPlayer(s);
    const passage = PV.store.getPassage(turn.question.passageId);
    const type = turn.question.type;
    const global = !!s.timerMs;
    const totalSeconds = estimateSeconds({ text: passage.excerpt || passage.text });
    let remaining = totalSeconds;

    const answerBody = h('div', { class: 'answer-body' }, h('span', { class: 'placeholder' }, 'La transcription apparaîtra ici.'));
    const refField = h('div', { class: 'ref-field' },
      h('div', { class: 'ref-live' }, h('span', { class: 'empty' }, '…')));

    const answer = h('div', { class: 'answer' },
      h('div', { class: 'answer-head' }, h('span', { html: icon('mic') }), 'Ta réponse (en cours…)'),
      type === 'reference' ? refField : answerBody
    );

    const timerVal = h('span', { class: 'val' });
    const arc = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    const R = 22;
    const C = 2 * Math.PI * R;
    const timerSvg = h('div', { class: 'timer-ring', html: `
      <svg viewBox="0 0 52 52">
        <defs><linearGradient id="timerGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFF1CE"/><stop offset="60%" stop-color="#E3C07A"/><stop offset="100%" stop-color="#BD9143"/>
        </linearGradient></defs>
        <circle class="track" cx="26" cy="26" r="${R}"/>
        <circle class="arc" cx="26" cy="26" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="0"/>
      </svg>` });
    timerSvg.appendChild(timerVal);
    const shownTimer=global?h('span',{class:'qring','data-global':'true','aria-label':'Temps restant'},timerChipText()):timerSvg;

    const w = wave(27);
    w.classList.add('live');

    const instruction = type === 'recitation' ? 'Récite le passage de :' : 'Donne la référence de ce passage :';

    const active=activePlayerBadge(s,turn);
    const arena = h('div', { class: 'arena conc-arena' },
      h('div', { class: 'beam left' }), h('div', { class: 'beam right' }),
      h('header', { class: 'arena-top conc-top' },
        active || h('div', { class: 'player-chip' },
          playerAvatar(player,{size:34}),
          h('span', { class: 'nm' }, (player ? player.name : '').toUpperCase())
        ),
        lockup({ small: true }),
        h('div',{class:'voice-time-score'},s.learning?null:scoreChip(player),shownTimer)
      ),
      PV.journey?.context(s),
      h('p', { class: 'conc-instruction' }, instruction),
      type === 'recitation'
        ? h('div', { class: 'conc-ref' }, hexPlate(h('span', { class: 'gold-text' }, passage.ref.toUpperCase()), { big: true }))
        : h('div', { class:'verse-plate featured-passage' },
            h('p',null,'« ',passage.excerpt||passage.text,'\u00a0»')),
      answer,
      w,
      h('div', { class: 'stage-floor' }, h('div', { class: 'podium' }))
    );
    view.appendChild(arena);
    if (type==='reference') PV.ui.typeText(arena.querySelector('.featured-passage p'),{duration:670});

    const arcEl = timerSvg.querySelector('.arc');
    const tickTimer = () => {
      remaining = Math.max(0, remaining - 1);
      timerVal.innerHTML = `≈ ${remaining}<small>s</small>`;
      arcEl.style.strokeDashoffset = String(C * (1 - remaining / totalSeconds));
      if (remaining === 5) PV.experience.cue('TIMER_WARNING', { target:timerSvg });
      if (remaining <= 0) finish(listening ? listening.text : '');
    };
    timerVal.innerHTML = global ? '∞' : `≈ ${remaining}<small>s</small>`;
    timerSvg.hidden = global;

    /* Préparation 3-2-1 */
    const prep = h('div', { class: 'prep-overlay' },
      h('div', { style: { textAlign: 'center' } },
        h('div', { class: 'prep-count' }, '3'),
        h('div', { class: 'prep-label' }, 'Préparation')
      )
    );
    answer.appendChild(prep);
    play.state = 'preparation_3s';
    let count = 3;
    let countdownReady=false, voiceReady=false, leaving=false, narrationRevision=0;
    const prompt=type==='reference'?instruction+' '+(passage.excerpt||passage.text):instruction+' '+PV.voice.referenceForSpeech(passage)+'.';
    const replay=h('button',{type:'button',class:'btn btn-ghost btn-sm pv-voice-question-replay',onclick:()=>narrate(true)},
      icon('volume'),'Écouter la question');
    prep.firstElementChild.append(replay);
    function continueWhenReady() {
      if(!countdownReady||!voiceReady||leaving||!arena.isConnected)return;
      prep.remove();
      beginListening();
    }
    function narrate(manual=false) {
      const revision=++narrationRevision;
      PV.voice.readQuestion(prompt,{manual,onStart:()=>{voiceReady=false;},onDone:()=>{
        if(leaving||revision!==narrationRevision)return;
        voiceReady=true;continueWhenReady();
      }});
    }
    const prepTimer = setInterval(() => {
      count--;
      const el = prep.querySelector('.prep-count');
      if (el) el.textContent = String(Math.max(1, count));
      if (count <= 0) {
        clearInterval(prepTimer);
        countdownReady=true;
        if(!voiceReady&&el)el.textContent='';
        continueWhenReady();
      }
    }, 1000);
    play.timers.push(prepTimer);

    let listening = null;
    let finished = false;
    let lastLen = 0;
    let words = 0;
    let silenceTimer = null;
    let startTimer = null;
    let confidence = 0;
    let timerInterval = null;

    function cleanup() {
      leaving=true;
      PV.voice.stopQuestion();
      clearTimers();
      if (silenceTimer) clearTimeout(silenceTimer);
      if (startTimer) clearTimeout(startTimer);
      if (listening) { try { listening.abort(); } catch (e) {} }
      play.cleanup = null;
      window.removeEventListener('hashchange', onLeave);
      PV.router.setGuard(null);
    }
    function onLeave() { cleanup(); }
    window.addEventListener('hashchange', onLeave, { once: true });
    play.cleanup = cleanup;
    narrate();

    function onSpeech(text, conf) {
      confidence = Math.max(confidence, conf || 0);
      renderTranscript(text);
      const len = (text || '').trim().length;
      if (len > lastLen) {
        lastLen = len;
        words = (text || '').trim().split(/\s+/).filter(Boolean).length;
        clearTimeout(startTimer);
        clearTimeout(silenceTimer);
        if (words >= 3) {
          play.state = 'ecoute_active';
          silenceTimer = setTimeout(() => finish(text), 2200);
        }
        w.classList.add('live');
      }
    }

    function beginListening() {
      play.preparing = false;
      play.voiceIssue = false;
      updateClockPause();
      play.state = 'ecoute_attente_5s';
      arcEl.style.strokeDashoffset = '0';
      if (!global) {
        timerInterval = setInterval(tickTimer, 1000);
        play.timers.push(timerInterval);
      }

      // Revue visuelle / démonstration : le texte est joué mot à mot, sans microphone.
      if (PV.sim) {
        const head = answer.querySelector('.answer-head');
        if (head) head.appendChild(h('span', { class: 'badge plain', style: { marginLeft: 'auto', color: 'var(--gold-300)' } }, 'démo'));
        const expectedSay = type === 'recitation' ? (passage.excerpt || passage.text) : passage.ref;
        const parts = expectedSay.split(/\s+/);
        let i = 0;
        let acc = '';
        let simTimer = null;
        listening = {
          isDemo: false,
          isSim: true,
          get text() { return acc; },
          stop() { if (simTimer) clearInterval(simTimer); },
          abort() { if (simTimer) clearInterval(simTimer); }
        };
        simTimer = setInterval(() => {
          acc = acc ? acc + ' ' + parts[i] : parts[i];
          i++;
          onSpeech(acc, 0.93);
          if (i >= parts.length) {
            clearInterval(simTimer);
            play.timers.push(setTimeout(() => finish(acc, 0.93), 900));
          }
        }, type === 'reference' ? 430 : 170);
        play.timers.push(simTimer);
        return;
      }

      listening = PV.voice.listen({
        lang: 'fr-FR',
        onFallback: (reason) => showFallback(reason),
        onTranscript: (text, info) => onSpeech(text, info && info.confidence),
        onError: (err) => { cleanup(); showError(err); },
        onEnd: (text, conf) => { finish(text, conf); }
      });

      if (listening.isDemo) return;

      startTimer = setTimeout(() => {
        if (!lastLen) finish('');
      }, 5000);
    }

    function renderTranscript(text) {
      if (type === 'reference') {
        const parsed = PV.scoring.parseReference(text || '');
        renderReference(parsed);
        return;
      }
      PV.util.clear(answerBody);
      if (!text) {
        answerBody.appendChild(h('span', { class: 'placeholder' }, 'Parlez maintenant…'));
        return;
      }
      answerBody.appendChild(document.createTextNode(text));
      answerBody.appendChild(h('span', { class: 'caret' }));
      answerBody.scrollTop = answerBody.scrollHeight;
    }

    function renderReference(parsed) {
      const live = refField.querySelector('.ref-live');
      PV.util.clear(live);
      if (!parsed || !parsed.book) {
        live.appendChild(h('span', { class: 'empty' }, '…'));
        return;
      }
      const parts = [parsed.book.toUpperCase()];
      if (parsed.chapter) {
        parts.push(String(parsed.chapter));
        if (parsed.start) {
          const verse = parsed.end && parsed.end !== parsed.start
            ? `${parsed.start}-${parsed.end}`
            : String(parsed.start);
          live.appendChild(h('span', { class: 'seg gold-text' }, parts[0]));
          live.appendChild(document.createTextNode(' '));
          const tail = h('span', { class: 'seg gold-text' }, `${parsed.chapter}:${verse}`);
          live.appendChild(tail);
          return;
        }
      }
      live.appendChild(h('span', { class: 'seg gold-text' }, parts[0]));
      if (parts[1]) {
        live.appendChild(document.createTextNode(' '));
        live.appendChild(h('span', { class: 'seg gold-text' }, parts[1]));
      }
    }

    function finish(transcript, conf) {
      if (play.voiceIssue && !play.fallback) return;
      play.voiceIssue = false;
      updateClockPause();
      if (finished) return;
      finished = true;
      play.state = 'finalisation';
      cleanup();
      const durationMs = Date.now() - startedAt;
      const clean = PV.voice.applyCorrections(transcript || '');
      const level = PV.sessionEngine.questionLevel(s, turn);
      const score = type === 'recitation'
        ? PV.scoring.scoreRecitation({
            expected: passage.excerpt || passage.text, transcript: clean, level,
            durationMs, confidence: conf !== undefined ? conf : confidence
          })
        : PV.scoring.scoreReference({
            passage, transcript: clean, level,
            confidence: conf !== undefined ? conf : confidence
          });
      score.transcript = clean;
      score.type = type;
      const previousMastery = PV.mastery.isMastered(turn.question.passageId);
      score.confidence = conf !== undefined ? conf : confidence;
      const record = PV.sessionEngine.applyResult(s, score, { confidence: score.confidence, durationMs,
        simulated:s.simulated || !!s.learning, studyExcluded:play.fallback || !clean.trim() });
      play.learningEvidence = recordEvidence(s, turn, score) || null;
      if (s.learning && !s.simulated) {
        if (play.learningEvidence?.added) {
          PV.study?.recordAttempt({ id:play.learningEvidence.evidence.id, at:Date.now(), studyEligible:true,
            studyOral:true, type, score:score.score, source:'rappel_autonome' }, passage);
        }
        PV.store.recordLearning(passage, s.learning.guided ? 'dictee_guidee' : 'rappel', s.learning.guided || play.fallback);
        if (s.learning.guided || play.learningEvidence?.added) PV.store.scheduleReview(passage.id);
      }
      if (s.lastOutcome) s.lastOutcome.masteryUp = !previousMastery && PV.mastery.isMastered(turn.question.passageId);
      play.lastResult = { turn, score, record, passage, player, type };
      const total=arena.querySelector('.q-score-chip b');
      if(total)total.textContent=player.score.toLocaleString('fr-FR',{maximumFractionDigits:1});
      play.preparing = true;
      updateClockPause();
      play.state = 'evaluation';
      if(s.learning) PV.router.go('/defi/resultat');
      else showFeedback();
    }

    const startedAt = Date.now();

    function showFallback(reason) {
      play.voiceIssue = true;
      updateClockPause();
      play.state = 'erreur_permission';
      PV.modal.open({
        title: 'Autoriser le microphone',
        period: 'Reprise possible sans pénalité',
        body: h('div', null,
          h('p', { class: 'explain' }, reason || 'La reconnaissance vocale n’est pas disponible dans ce contexte.'),
          h('p', { class: 'explain', style: { marginTop: '8px' } },
            'En attendant, une saisie de secours permet de poursuivre la question sans être noté sur le matériel.')),
        footer: [
          h('button', { class: 'btn btn-quiet', onclick: () => { PV.modal.closeAll(); PV.router.go('/defi/studio'); } }, 'Studio'),
          h('button', { class: 'btn btn-primary', onclick: () => { PV.modal.closeAll(); fallbackInput(); } }, 'Saisie de secours')
        ]
      });
    }

    function fallbackInput() {
      play.fallback = true;
      play.voiceIssue = false;
      updateClockPause();
      PV.util.clear(answerBody);
      const input = h('textarea', {
        class: 'input', rows: '3', placeholder: 'Saisissez ce que vous auriez prononcé…',
        style: { fontFamily: 'var(--font-serif)', fontSize: '1rem' }
      });
      const box = h('div', { class: 'stack-2', style: { width: '100%' } },
        input,
        h('div', { class: 'action-row' },
          
          h('button', { class: 'btn btn-primary btn-sm', onclick: () => { PV.modal.closeAll(); finish(input.value, 0.95); } }, 'Valider')
        )
      );
      if (type === 'reference') {
        PV.util.clear(refField);
        refField.appendChild(box);
      } else {
        PV.util.clear(answerBody);
        answerBody.appendChild(box);
      }
      input.focus();
    }

    function showError(err) {
      play.voiceIssue = true;
      updateClockPause();
      play.state = 'erreur_vocale';
      PV.modal.open({
        title: 'Incident vocal',
        period: 'Reprise équitable, sans révéler la réponse',
        body: h('p', { class: 'explain' },
          err === 'not-allowed' ? 'L’accès au microphone a été refusé. Autorisez-le, puis réessayez.'
            : err === 'network' ? 'La reconnaissance nécessite une connexion réseau. Vous pouvez réessayer ou saisir la réponse.'
            : 'La dictée n’a pas pu démarrer.'),
        footer: [
          h('button', { class: 'btn btn-ghost', onclick: () => { PV.modal.closeAll(); renderConcentration(); } }, 'Réessayer'),
          h('button', { class: 'btn btn-primary', onclick: () => { PV.modal.closeAll(); fallbackInput(); } }, 'Saisie de secours')
        ]
      });
    }
  }

  /* ---------- VISUEL 4 — Résultat ---------- */
  function renderResultat() {
    if (!play.lastResult) { PV.router.go('/defi/studio'); return; }
    const view = document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');
    const { score, passage, type, player, turn } = play.lastResult;
    const s = play.session;
    const q = { no: turn.playerQuestionNo, total: turn.playerQuestionTotal };
    const isLast = s.cursor >= s.turns.length;

    const circleNum = h('button', { class: 'score-num gold-text score-skip', type: 'button',
      'aria-label': 'Score ' + score.score + ' sur 10 · Terminer le décompte' }, '0', h('span', { class: 'of' }, '/10'));
    const learning = s.learning;
    const status = learning?.guided ? 'Récitation guidée' : play.learningEvidence?.added ? 'Rappel enregistré'
      : play.learningEvidence?.reason === 'deja_ce_jour' ? 'Rappel déjà enregistré aujourd’hui' : 'Rappel à retravailler';
    const ribbonLabel = score.game === 'blocs' && score.endOK ? 'Référence retrouvée'
      : score.game === 'mots' && score.score >= 8 ? 'Verset restitué' : SCORE_LABEL(score.score);

    const metrics = type === 'recitation'
      ? [
          { ic: 'ok', label: 'mots corrects', value: score.counts.exact },
          { ic: 'miss', label: 'mots oubliés', value: score.counts.omissions },
          { ic: 'add', label: 'mots ajoutés', value: score.counts.additions }
        ]
      : [
          { ic: score.bookExact ? 'ok' : 'miss', label: 'livre', value: score.bookExact ? '4/4' : '0/4' },
          { ic: score.chapterOK ? 'ok' : 'miss', label: 'chapitre', value: score.chapterOK ? '3/3' : '0/3' },
          { ic: (score.startOK && score.endOK) ? 'ok' : (score.startOK || score.endOK ? 'miss' : 'miss'),
            label: 'verset', value: (score.startOK && score.endOK) ? 'exact' : (score.startOK ? 'partiel' : '—') }
        ];

    const expectedText = passage.text;
    const expectedRef = passage.ref;
    const RING_R = 70;
    const RING_C = 2 * Math.PI * RING_R;
    const ringSvg = h('div', {
      class: 'ring-svg',
      html: `<svg viewBox="0 0 160 160" aria-hidden="true">
        <defs>
          <linearGradient id="scoreGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFF3D2"/><stop offset="45%" stop-color="#E3C07A"/>
            <stop offset="78%" stop-color="#BD9143"/><stop offset="100%" stop-color="#8C6624"/>
          </linearGradient>
        </defs>
        <circle class="ring-track" cx="80" cy="80" r="${RING_R}"/>
        <circle class="ring-fill" cx="80" cy="80" r="${RING_R}"
          stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}"
          transform="rotate(-90 80 80)"/>
      </svg>`
    });

    const arena = h('div', { class: 'arena result-arena' + (learning ? '' : ' result-premium') },
      h('div', { class: 'beam left' }), h('div', { class: 'beam right' }),
      h('header', { class: 'arena-top result-top' },
        h('div', { class: 'player-chip' },
          playerAvatar(player,{size:34}),
          h('span', { class: 'nm' }, (player ? player.name : '').toUpperCase())
        ),
        lockup({ small: true }),
        h('span', { class: 'q-badge' }, `Question ${q.no} / ${q.total}`)
      ),
      learning ? h('h1', { class:'learning-result' }, status) : h('div', { class: 'result-hero' },
        laurel('left'), laurel('right'),
        h('div', { class: 'score-circle' }, ringSvg, circleNum,
          h('span', { class: 'score-crown', html: icon('crown'), 'aria-hidden': 'true' })),
        h('div', { class: 'ribbon' }, ribbonLabel)
      ),
      h('div', { class: 'fidelity-pill' },
        h('span', { html: icon('check') }),
        `${score.fidelity} % de fidélité ${type === 'recitation' ? 'au texte' : 'à la référence'}`
      ),
      (s.lastOutcome && s.lastOutcome.combo >= 2)
        ? h('div', { class: 'combo-line' },
            h('span', { class: 'combo-badge' }, h('span', { html: icon('flame') }), `Série ×${s.lastOutcome.combo}`),
            h('span', { class: 'tiny dim' }, 'réponses consécutives à 9/10 ou plus'))
        : null,
      (s.lastOutcome && s.lastOutcome.masteryUp)
        ? h('div', { class: 'mastery-up pop-in' },
            h('span', { class: 'crown', html: icon('crown') }),
            h('div', null,
              h('div', { class: 'k' }, 'Nouveau passage maîtrisé'),
              h('div', { class: 'v' }, `${passage.ref} rejoint votre collection`)))
        : null,
      h('div', { class: 'metrics-row' },
        metrics.map((m) => h('div', { class: 'metric' },
          h('span', { class: 'ic ' + m.ic }, m.ic === 'ok' ? '✓' : m.ic === 'miss' ? '−' : '+'),
          h('span', null, h('b', null, String(m.value)), ' ', m.label)
        ))
      ),
      h('section', { class: 'expected-card', 'aria-label': 'Réponse attendue' },
        h('header', { class: 'expected-heading' },
          h('span', { class: 'ic', html: icon('book'), 'aria-hidden': 'true' }),
          h('div', null, h('div', { class: 'k' }, 'Réponse attendue'), h('div', { class: 'ref' }, expectedRef))),
        h('p', { class: score.game ? 'verse-text mots-correction' : 'verse-text' }, PV.quiz.highlightedPassage(passage)),
        PV.voice.readButton(expectedText),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => PV.bible.open(passage) }, icon('book'), 'Lire dans la Bible')
      ),
      h('div', { class: 'stage-floor', style: { marginTop: '6px' } },
        h('div', { class: 'podium' }),
        h('div', { class: 'bible-decor', html: bibleSvg() })
      ),
      h('div', { class: 'result-actions' },
        h('button', { class: 'btn-outline-gold', onclick: () => detailsModal() },
          h('span', { html: icon('list') }), 'Voir les détails'),
        h('button', { class: 'btn-continue', onclick: () => nextStep() },
          'Continuer', h('span', { html: icon('chevron') }))
      )
    );
    view.appendChild(arena);

    // Animation de la note (1 à 2 s) puis célébration si excellente
    const target = score.score;
    const startAt = performance.now();
    const ringEl = ringSvg.querySelector('.ring-fill');
    let countFrame;
    const anim = (now) => {
      if (!arena.isConnected) return;
      const p = Math.min(1, (now - startAt) / 850);
      const eased = 1 - Math.pow(1 - p, 3);
      const value = Math.round(target * eased * 10) / 10;
      PV.util.clear(circleNum).appendChild(document.createTextNode(String(value).replace('.', ',')));
      circleNum.appendChild(h('span', { class: 'of' }, '/10'));
      if (ringEl) ringEl.style.strokeDashoffset = String(RING_C * (1 - (target * eased) / 10));
      if (p < 1) countFrame = requestAnimationFrame(anim);
    };
    circleNum.addEventListener('click', () => { cancelAnimationFrame(countFrame); anim(startAt + 850); });
    PV.ui.typeText(arena.querySelector('.ribbon'));
    PV.ui.typeText(arena.querySelector('.mots-correction, .expected-card .verse-text'));
    if (!learning) {
      if (PV.ui.motionReduced()) anim(startAt + 850);
      else countFrame = requestAnimationFrame(anim);
    }
    const masteryUp = s.lastOutcome && s.lastOutcome.masteryUp;
    if ((!learning && score.score >= 9) || masteryUp) {
      PV.ui.gameSound('success');
      if (score.score === 10 || masteryUp) {
        setTimeout(() => { if (arena.isConnected && !PV.modal.stack.length) PV.ui.celebrate(); }, 680);
      }
    }
    PV.router.setGuard(null);
  }

  function detailsModal() {
    const { score, passage, type, turn } = play.lastResult;
    const levelLabel = PV.scoring.LEVEL_LABEL[PV.sessionEngine.questionLevel(play.session, turn)];
    let step = 1;
    const body = h('div');
    const entry = PV.modal.open({
      title: 'Détail de la note',
      period: `${passage.ref} · ${levelLabel}`,
      body,
      footer: [
        h('button', { class: 'btn btn-quiet', onclick: () => { if (step > 1) { step--; draw(); } else PV.modal.close(entry); } }, 'Retour'),
        h('button', { class: 'btn btn-primary', onclick: () => { if (step < 3) { step++; draw(); } else PV.modal.close(entry); } }, 'Continuer')
      ]
    });

    function draw() {
      PV.util.clear(body);
      const head = h('div', { class: 'row-between', style: { marginBottom: '10px' } },
        h('span', { class: 'tiny dim' }, `Étape ${step} / 3`),
        h('span', { class: 'badge plain' }, type === 'recitation' ? 'Récitation' : 'Référence')
      );
      body.appendChild(head);

      if (step === 1) {
        body.appendChild(h('div', { class: 'score-hero', style: { padding: '6px 0 10px' } },
          h('div', { class: 'score', style: { fontSize: '3.4rem' } }, String(score.score), h('span', { class: 'of' }, '/10')),
          h('div', { class: 'verdict' }, SCORE_LABEL(score.score))));
        body.appendChild(h('p', { class: 'explain' }, 'Critères appliqués :'));
        body.appendChild(h('div', { class: 'split-kpi' },
          PV.ui.statChip('Fidélité', `${score.fidelity}%`),
          PV.ui.statChip('Niveau', levelLabel)));
        body.appendChild(h('p', { class: 'formula' },
          type === 'recitation'
            ? 'Note = couverture et précision du texte, pénalités d’omission et de substitution selon le niveau.'
            : 'Note = livre 4 + chapitre 3 + verset initial 2 + verset final 1, avec les règles du niveau.'));
        if (score.uncertain) {
          body.appendChild(h('p', { class: 'explain', style: { marginTop: '10px', color: 'var(--warn)' } },
            'Transcription incertaine : les pénalités n’ont pas été appliquées automatiquement.'));
        }
      } else if (step === 2) {
        if (type === 'recitation') {
          body.appendChild(h('div', { class: 'split-kpi' },
            PV.ui.statChip('Corrects', String(score.counts.exact)),
            PV.ui.statChip('Oubliés', String(score.counts.omissions))));
          body.appendChild(h('div', { class: 'diff-line' },
            h('span', { class: 'k' }, 'Texte dit'), h('span', { class: 'v' }, score.transcript || 'Aucune réponse')));
          body.appendChild(h('div', { class: 'diff-line' },
            h('span', { class: 'k' }, 'Texte attendu'), h('span', { class: 'v' }, passage.excerpt || passage.text)));
          const diffEl = h('div', { class: 'verse-text', style: { fontSize: '0.9rem', marginTop: '10px' } });
          for (const op of (score.ops || []).slice(0, 140)) {
            if (op.op === 'equal') diffEl.appendChild(document.createTextNode(op.a + ' '));
            else if (op.op === 'del') diffEl.appendChild(h('del', null, op.a + ' '));
            else if (op.op === 'ins') diffEl.appendChild(h('ins', null, op.b + ' '));
            else { diffEl.appendChild(h('del', null, op.a + ' ')); diffEl.appendChild(h('ins', null, op.b + ' ')); }
          }
          body.appendChild(diffEl);
        } else {
          body.appendChild(h('div', { class: 'diff-line' }, h('span', { class: 'k' }, 'Réponse entendue'),
            h('span', { class: 'v' }, score.parsed.book
              ? `${score.parsed.book} ${score.parsed.chapter || '—'}${score.parsed.start ? ':' + score.parsed.start : ''}`
              : (score.transcript || 'Aucune réponse'))));
          body.appendChild(h('div', { class: 'diff-line' }, h('span', { class: 'k' }, 'Référence attendue'),
            h('span', { class: 'v' }, passage.ref)));
          body.appendChild(h('div', { class: 'diff-line' }, h('span', { class: 'k' }, 'Points par critère'),
            h('span', { class: 'v' }, `Livre ${score.points.book}/4 · Chapitre ${score.points.chapter}/3 · Verset ${score.points.start}/2 · Fin ${score.points.end}/1`)));
          if (score.noInvention) {
            body.appendChild(h('p', { class: 'explain', style: { marginTop: '8px' } },
              'Aucun livre reconnu : rien n’a été inventé ni complété.'));
          }
        }
      } else {
        const weak = PV.mastery.passageState(passage.id);
        body.appendChild(h('p', { class: 'explain' },
          score.score >= 9
            ? 'Excellente restitution. Retrouver la citation sans aide sur trois jours distincts, espacés d’au moins dix jours au total, permet de l’ancrer.'
            : score.score >= 7
              ? 'Bonne base. Relisez le passage à voix haute, puis retentez dans quelques jours pour consolider.'
              : 'Le passage n’est pas encore stable. Révisez-le en entraînement libre, puis réévaluez-le en défi.'));
        body.appendChild(h('div', { class: 'split-kpi' },
          PV.ui.statChip('Statut récitation', PV.mastery.STATUS[weak.recitation].label),
          PV.ui.statChip('Statut référence', PV.mastery.STATUS[weak.reference].label)));
        body.appendChild(h('button', {
          class: 'drill',
          onclick: () => { PV.modal.closeAll(); PV.router.go('/avancer/entrainement?ids=' + passage.id); }
        }, h('span', { html: icon('eye') }), h('span', { class: 'grow' }, 'Réviser ce passage sans note'), h('span', { class: 'chev', html: icon('chevron') })));
        body.appendChild(h('button', {
          class: 'drill',
          onclick: () => {
            const rec = play.lastResult.record;
            if (rec) { rec.contested = true; PV.store.save(); }
            toast('Transcription signalée. La note reste inchangée jusqu’à vérification.');
          }
        }, h('span', { html: icon('info') }), h('span', { class: 'grow' }, 'Contester la transcription'), h('span', { class: 'chev', html: icon('chevron') })));
      }
    }
    draw();
  }

  function nextStep() {
    const s = play.session;
    play.lastResult = null;
    if (s.learning) { leaveMatch(); return; }
    if (PV.sessionEngine.isTourEnd(s)) {
      PV.router.go('/defi/classement');
    } else {
      PV.router.go('/defi/studio');
    }
  }

  /* ---------- Classement de tour ---------- */
  function renderClassement() {
    if (play.session && play.session.parcours) {
      play.deadline = null;
      play.pauseAt = null;
      mountTimer();
    }
    if (!play.session) { PV.router.go('/defi'); return; }
    const view = document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');
    const s = play.session;

    if (s.state === 'finale') { renderFinale(view); return; }
    if (s.parcours) { renderParcoursResult(view); return; }

    const ranked = PV.sessionEngine.ranking(s);
    const lastTurn = s.turns[Math.max(0, s.cursor - 1)] || s.turns[0];
    const tourIndex = (lastTurn ? lastTurn.phaseIndex : 0) + 1;
    const tourTotal = s.phases.length;
    const lastTour = tourIndex >= tourTotal;
    const nextPhase = s.phases[tourIndex] || null;
    const me = ranked.findIndex((p) => p.id === (s.players[0] && s.players[0].id));
    const maxScore = Math.max(1, ...ranked.map((p) => p.score));
    const tie = lastTour && !s.expired && PV.sessionEngine.isTie(s) && !s.tiebreak;
    if (tie && ranked.length === 2) {
      renderDuel(view, ranked, 'Grande finale', 'La question décisive', (button) => {
        button.disabled = true;
        if (PV.sessionEngine.addTiebreak(s).length) PV.router.go('/defi/studio');
        else { button.disabled = false; PV.ui.toast('Aucune question de départage disponible à ce niveau.'); }
      });
      return;
    }

    const title = lastTour ? 'Fin de partie' : `Tour ${tourIndex} terminé`;

    const rows = ranked.map((p, i) => {
      const isMe = i === me;
      const ratio = clamp(p.score / maxScore, 0, 1);
      return h('div', { class: 'rank-row' + (isMe ? ' me' : '') + (i === 0 ? ' first' : '') },
        h('span', { class: 'rank-pos p' + (i + 1) }, String(i + 1)),
        playerAvatar(p,{size:34,crown:i===0 && ranked.length>1}),
        h('div', { style: { minWidth: '0' } },
          h('div', { class: 'nm' }, p.name),
          h('div', { class: 'bar-mini' }, h('i', { style: { width: Math.round(ratio * 100) + '%' } }))
        ),
        h('span', { class: 'rank-score' }, `${p.score} pts`)
      );
    });

    const arena = h('div', { class: 'arena rank-arena' },
      h('div', { class: 'beam left' }), h('div', { class: 'beam right' }),
      h('header', { class: 'arena-top', style: { justifyContent: 'center' } },
        lockup({ tagline: true })
      ),
      h('div', { class: 'rank-title' }, hexPlate(title, { big: true })),
      h('div', { class: 'rank-table' },
        h('div', { class: 'rank-head' },
          h('span', null, '#'),
          h('span', null, ''),
          h('span', null, 'Joueurs'),
          h('span', { style: { textAlign: 'right' } }, 'Score')),
        rows
      ),
      h('div', { class: 'rank-foot' },
        h('div', { class: 'cell' },
          h('span', { class: 'ic', html: icon('chart') }),
          h('div', null, h('div', { class: 'k' }, 'Ton rang'), h('div', { class: 'v gold' }, (me < 0 ? '—' : String(me + 1) + (me === 0 ? 'er' : 'e'))))
        ),
        h('div', { class: 'cell' },
          h('span', { class: 'ic', html: icon('target') }),
          h('div', null, h('div', { class: 'k' }, 'Prochain objectif'), h('div', { class: 'v' }, lastTour ? 'Fin de partie' : (nextPhase ? nextPhase.name : 'Tour suivant')))
        )
      ),
      tie
        ? h('button', { class: 'btn-lancer', onclick: () => {
          if (PV.sessionEngine.addTiebreak(s).length) PV.router.go('/defi/studio');
          else PV.ui.toast('Aucune question de départage disponible à ce niveau.');
        } },
            h('span', { html: icon('sparkle') }), 'QUESTION DÉCISIVE')
        : h('button', {
            class: 'btn-lancer',
            onclick: () => {
              if (lastTour) {
                if (ranked.length > 1) { s.state = 'finale'; renderClassement(); }
                else { PV.sessionEngine.finish(s); PV.router.go(s.simulated ? '/defi' : '/defi/rapport/' + s.recordId); }
              } else {
                PV.router.go('/defi/studio');
              }
            }
          }, lastTour ? (ranked.length > 1 ? 'RÉVÉLER LE CHAMPION' : 'VOIR LE RAPPORT') : 'TOUR SUIVANT',
          h('span', { html: icon('chevron') })),
      h('div', { class: 'stage-floor', style: { marginTop: '18px' } },
        h('div', { class: 'podium' }),
        h('div', { class: 'bible-decor', html: bibleSvg() })
      )
    );
    view.appendChild(arena);
  }

  /* ---------- Résultat de palier (parcours des tribus) ---------- */
  function renderParcoursResult(view) {
    const s = play.session;
    const score100 = Math.round(PV.util.sum(s.results, (r) => r.result.score) * 20) / 10;
    let result;
    if (s.simulated) {
      PV.router.go('/parcours');
      return;
    }
    if (!s.parcoursApplied) {
      const current = PV.store.tribesState(s.track);
      result = PV.tribes.applyGame(current, { score100 });
      PV.store.applyTribes(result, { sessionId: s.id, score100 }, s.track);
      PV.sessionEngine.finish(s);
      s.parcoursApplied = true;
      s.parcoursResult = result;
    } else {
      result = s.parcoursResult;
    }
    PV.router.setGuard(null);
    PV.journey.result(s,result,score100);
    if (!s.experienceFinished) {
      s.experienceFinished = true;
      PV.experience.cue('GAME_COMPLETED', { target:view.firstElementChild });
    }
  }

  function renderFinale(view) {
    const s = play.session;
    const champion = PV.sessionEngine.ranking(s)[0];
    PV.util.clear(view);
    view.classList.add('bleed');
    view.appendChild(h('div', { class: 'arena rank-arena' },
      h('div', { class: 'beam left' }), h('div', { class: 'beam right' }),
      h('header', { class: 'arena-top', style: { justifyContent: 'center' } }, lockup({ tagline: true })),
      h('div', { class: 'finale-crown', html: icon('crown') }),
      h('div', { class: 'tc', style: { marginTop: '14px' } },
        playerAvatar(champion,{size:72,glow:true}),
        h('div', { class: 'tiny', style: { letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--ivory-40)' } }, 'Champion'),
        h('h1', { class: 'stage-name gold-text', style: { marginTop: '6px' } }, (champion ? champion.name : '').toUpperCase()),
        h('p', { class: 'stage-sub' }, `${champion ? champion.score : 0} points · ${s.turns.length} questions`)
      ),
      h('div', { style: { marginTop: 'auto' } },
        h('button', {
          class: 'btn-lancer', style: { display: 'flex', margin: '0 auto' },
          onclick: () => { PV.sessionEngine.finish(s); PV.router.go(s.simulated ? '/defi' : '/defi/rapport/' + s.recordId); }
        }, 'VOIR LE RAPPORT'),
        h('button', {
          class: 'btn-outline-gold', style: { display: 'flex', margin: '10px auto 0', width: '100%', maxWidth: '260px' },
          onclick: () => { PV.sessionEngine.finish(s); leaveMatch(); }
        }, s.hub === 'parcours' ? 'Retour au Parcours' : 'Retour à Défi')
      )
    ));
    PV.ui.celebrate();
  }

  /* ---------- Rapport de partie ---------- */
  function renderRapport(ctx) {
    PV.app.renderHeader({});
    const view = document.getElementById('view');
    PV.util.clear(view);
    const rec = PV.store.sessions.find((x) => x.id === ctx.params.id);
    if (!rec) {
      view.appendChild(PV.ui.empty({ icon: 'info', title: 'Rapport introuvable', text: 'Cette session n’est plus disponible.', action: { label: 'Défi', onClick: () => PV.router.go('/defi') } }));
      return;
    }
    const totalScore = sum(rec.questions || [], (q) => q.score);
    const avg = rec.questions && rec.questions.length ? Math.round((totalScore / rec.questions.length) * 10) / 10 : 0;
    const questions = rec.questions || [];
    const rounds = [...new Set(questions.map(question=>question.round).filter(Boolean))];
    const errors = [...new Set(questions.filter(question=>question.score<10).map(question=>question.passageId))];
    const studyChanges=questions.filter(question=>question.studyChange);
    const studyReviews=questions.filter(question=>question.score<(question.type==='recitation'&&rec.track!=='motsref'?9:8));
    function showTestPassages(title,results) {
      PV.modal.open({title,body:results.length?PV.ui.appendPages(h('div',{class:'bible-list'}),results,question=>{
        const passage=PV.store.getPassage(question.passageId);
        const change=question.studyChange;
        return h('button',{type:'button',class:'bible-result',disabled:!passage,onclick:()=>PV.bibleHub.passageSheet(passage)},
          h('strong',null,passage?.ref||'Passage'),h('small',null,change?PV.study.STATES[change.after]:question.score+' / 10'));
      }):h('p',null,'Aucun passage dans ce bilan.')});
    }
    const ranked = (rec.players || []).slice().sort((a,b)=>b.score-a.score);
    const recentPlayers = matchPortraits?.id===rec.id ? matchPortraits.players
      : play.session?.recordId===rec.id ? play.session.players : [];
    const reportLevel = rec.hub === 'parcours' && Number.isInteger(rec.tribe)
      ? `${PV.tribes.TRIBES[rec.tribe]?.name ?? 'Parcours'} · Niveau ${rec.tribe + 1} / 12`
      : PV.scoring.LEVEL_LABEL[rec.level];

    const wrap = h('div', null,
      h('div', { class: 'row-between', style: { marginBottom: '10px' } },
        h('button', { class: 'btn btn-quiet', onclick: () => PV.router.go(rec.studyTest ? '/bible/passages' : rec.hub === 'parcours' ? '/parcours' : '/defi') },
          icon('arrowRight', 'flip'), rec.studyTest ? 'Mes passages' : rec.hub === 'parcours' ? 'Parcours' : 'Défi'),
        h('span', { class: 'tiny dim' }, PV.util.fmtDate(rec.at))
      ),
      rec.studyTest ? h('h1',null,'Rapport du test de maîtrise') : null,
      h('div', { class: 'panel gold-edge' },
        h('div', { class: 'kpi-label' }, 'Note moyenne'),
        h('div', { class: 'row-between', style: { alignItems: 'flex-end' } },
          h('div', { class: 'kpi-value' }, `${avg}`, h('span', { style: { fontSize: '1rem', color: 'var(--ivory-40)' } }, '/10')),
          h('span', { class: 'badge plain' }, `${(rec.questions || []).length} questions`)
        ),
        h('p', { class: 'tiny dim', style: { marginTop: '8px' } },
          `${PV.analytics.rangeFor('mois').tz} · ${fmtDuration(rec.durationMs || 0)} · ${reportLevel}`)
      ),
      rec.studyTest?h('div',{class:'panel bible-actions'},
        PV.bibleHub.action(studyChanges.length+' changements de palier',()=>showTestPassages('Changements de palier',studyChanges),'chart'),
        PV.bibleHub.action(studyReviews.length+' à reprendre',()=>showTestPassages('Passages à reprendre',studyReviews),'refresh')):null,
      ranked.length > 1 ? h('h1', null, 'Classement final') : null,
      ranked.length > 1
        ? h('div', { class: 'rank-list', style: { marginTop: '14px' } },
            ranked.map((p, i) =>
              h('div', { class: 'rank-item' + (i === 0 ? ' first' : '') },
                h('span', { class: 'pos' }, String(i + 1)),
                playerAvatar(recentPlayers.find(player=>player.id===p.id) || {...p,portrait:null},{size:32}),
                h('span', { class: 'nm' }, p.name),
                h('span', { class: 'sc' }, `${p.score} pts`))))
        : null,
      h('div', { class: 'section-label' }, 'Questions'),
      rounds.length > 1 ? h('div', { class:'panel' }, h('h3',null,'Détail des manches'),
        rounds.map(round=>{
          const selected=questions.filter(q=>q.round===round);
          const ids=[...new Set(selected.map(q=>q.playerId))];
          return h('details',{class:'settings-group'},h('summary',{class:'hub-action'},icon('chart'),h('strong',null,round),icon('chevron')),
            h('div',null,ids.map(id=>h('div',{class:'row-between'},
              h('span',null,ranked.find(p=>p.id===id)?.name || 'Joueur'),
              h('strong',null,sum(selected.filter(q=>q.playerId===id),q=>q.score)+' pts')))));
        })) : null,
      h('div', { class: 'list' },
        (rec.questions || []).map((q) => {
          const p = PV.store.getPassage(q.passageId);
          return h('div', { class: 'history-item' },
            h('div', { class: 'top' },
              h('span', { class: 'ref' }, p ? p.ref : q.passageId),
              h('span', { class: 'badge plain', style: { marginLeft: 'auto' } }, q.type === 'recitation' ? 'Récitation' : 'Référence'),
              h('span', { class: 'sc', style: { color: PV.ui.scoreColor(q.score), marginLeft: '8px' } }, `${q.score}/10`)
            ),
            q.round ? h('small',{class:'dim'},q.round) : null,
            p ? h('button', { type: 'button', class: 'btn btn-quiet btn-sm', onclick: () => PV.bibleHub.passageSheet(p) }, icon('book'), 'Fiche du passage') : null,
            q.detail?.game === 'mots' && (q.detail.faults || q.detail.orderPenalty)
              ? h('p',{class:'small dim'},'Ordre −'+q.detail.orderPenalty+' · faux mots −'+q.detail.faults*3) : null
          );
        })
      ),
      h('p', { class: 'tiny dim tc', style: { marginTop: '16px' } },
        'Les réponses et les notes figurent dans l’historique.'),
      errors.length ? h('button',{class:'btn btn-ghost btn-block',type:'button',
        onclick:()=>PV.router.go('/avancer/entrainement?ids='+errors.join(','))}, icon('refresh'),'Rejouer mes erreurs') : null
    );
    view.appendChild(wrap);
    if (finishedReport === rec.id) {
      finishedReport = null;
      PV.experience.cue('GAME_COMPLETED', { target:wrap });
    }
  }

  PV.play = { start, startLearningRecall, leaveMatch, submitTextResult, timerChip, timerChipText, pause: setPaused,
    armTimer,mountTimer,settings:studioSettings,activePlayerBadge,scoreChip,pauseForReading,pauseForQuestion,get session() { return play.session; },get deadline() { return play.deadline; },play };
  PV.screens = PV.screens || {};
  PV.screens.studio = renderStudio;
  PV.screens.concentration = renderConcentration;
  PV.screens.resultat = renderResultat;
  PV.screens.classement = renderClassement;
  PV.screens.rapport = renderRapport;
})(window.PV = window.PV || {});








