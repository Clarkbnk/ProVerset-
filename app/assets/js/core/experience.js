(function (PV) {
  'use strict';
  const { h } = PV.util;
  let microphone = 0;
  let caption;
  let captionTimer;
  let lastCue = -Infinity;
  let lastLine = '';
  let reaction;
  let celebrated = false;
  const recentWords = [];
  const sessionStarts = new WeakSet();
  const latestValues = new Map();
  const profile = () => PV.store.state.prefs.experience || 'balanced';
  const animated = () => !PV.ui.motionReduced() && PV.store.state.prefs.gameMotion !== false && profile() !== 'discreet';
  const audible = () => !microphone && PV.store.state.prefs.quietGame !== true;

  function countTo(element, from, to, duration = 420, format = String) {
    if (!animated() || from === to) {
      element.textContent = format(to);
      return;
    }
    element.textContent = format(from);
    const started = performance.now();
    function step(now) {
      if (!element.isConnected) return;
      const fraction = Math.min(1, (now - started) / duration);
      element.textContent = format(Math.round(from + (to - from) * (1 - (1 - fraction) ** 2)));
      if (fraction < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function trackedValue(key, value, className, format = String) {
    const ownerKey = (PV.online?.account?.id || 'local') + ':' + key;
    const previous = latestValues.get(ownerKey) ?? value;
    latestValues.set(ownerKey, value);
    const number = h('span', { 'aria-hidden':'true' }, format(value));
    const element = h('span', { class: className, 'aria-label':format(value), role:'img' }, number);
    countTo(number, previous, value, undefined, format);
    return element;
  }

  function cancel() {
    reaction?.abort();
    clearTimeout(captionTimer);
    caption?.remove();
    caption = null;
    if (talking) PV.voice.stopSpeaking();
  }

  function answer(target, details, reveal) {
    cancel();
    const { score = 10, recovered, streak = 0, timeout = false, goalAchieved, practice } = details;
    const perfect = score === 10 && !practice;
    const success = score >= 8;
    const words = timeout ? ['Terminé'] : goalAchieved ? ['Objectif !', 'Atteint !'] : recovered ? ['Progrès !', 'Réussi !'] : perfect ? ['Parfait !', 'Impeccable !', 'Magistral !']
      : streak >= 3 ? ['Série !', 'Élan !', 'Encore !'] : success ? ['Exact !', 'Bravo !', 'Excellent !', 'Juste !', 'Correct !']
        : score >= 5 ? ['Presque !', 'Relis', 'Encore'] : ['Relis', 'Correction', 'Revois'];
    const fresh = words.filter(value => !recentWords.includes(value));
    const choices = fresh.length ? fresh : words.filter(value => value !== recentWords.at(-1));
    const showBravo = success && !celebrated && !timeout;
    const word = showBravo ? 'Bravo !' : choices.length ? choices[Math.floor(Math.random() * choices.length)] : words[0];

    const motion=animated();
    const prefs = PV.store.state.prefs;
    const showWord = prefs.gameCaptions !== false;
    if ((!motion&&!showWord&&!details.coachSpeak)||!target?.isConnected||document.hidden) { reveal(); return; }
    const controller = new AbortController();
    reaction = controller;
    if (showWord) {
      celebrated ||= showBravo;
      recentWords.push(word);
      if (recentWords.length > 3) recentWords.shift();
    }
    const effect = h('div', {class:'game-reaction '+(perfect?'is-perfect':success?'is-success':'is-review')+(motion?'':' is-static'),
      role:showWord?'status':null,'aria-hidden':showWord?null:'true'},
      motion?h('span',{class:'game-reaction-light'}):null,showWord?h('strong',null,word):null);
    const panel = target.querySelector('.qanswer:not([hidden]), .answer') || target.querySelector('.qbook');
    if (panel) {
      panel.classList.add('reaction-host');
      effect.classList.add('reaction-anchored');
      panel.append(effect);
    } else document.getElementById('layer').append(effect);
    const duration = perfect || goalAchieved || (success && streak>=3) ? 1600 : success ? 1300 : 650;
    effect.style.setProperty('--reaction-time', duration + 'ms');
    const track=motion&&effect.animate?.([{opacity:0},{opacity:1,offset:.1},{opacity:1,offset:.92},{opacity:0}],{duration,fill:'forwards'});
    const timer=track?null:setTimeout(settle,duration);
    let voiceDone=true;
    let visualDone=false;
    const abort = () => {
      clearTimeout(timer);track?.cancel?.();effect.remove();
      panel?.classList.remove('reaction-host');
      document.removeEventListener('visibilitychange', settle);
    };
    function settle() {
      if (reaction !== controller) return;
      visualDone=true;
      if(!voiceDone)return;
      reaction = null;
      abort();
      if (talking) PV.voice.stopSpeaking();
      if (target.isConnected) reveal();
    }
    document.addEventListener('visibilitychange', settle, {once:true});
    controller.signal.addEventListener('abort', () => { reaction = null; abort(); }, {once:true});
    if(track)track.finished.then(settle,()=>{});
    const voiceInterval = prefs.coachFrequency === 'rare' ? 22000 : prefs.coachFrequency === 'often' || profile() === 'immersive' ? 6500 : 12000;
    let voiced = false;
    if(details.coachSpeak){
      voiceDone=false;
      voiced=details.coachSpeak(word,()=>{
        voiceDone=true;
        if(visualDone)settle();
      });
    } else if (!details.visualOnly && !microphone && audible() && prefs.gameCoach && (perfect || performance.now() - lastCue >= voiceInterval)) {
      PV.ui.stopGameSound();
      voiced = talking = PV.voice.speak(word, { rate:1.15, volume:Number(prefs.coachVolume ?? .75), onFinish:()=>{ talking=false; } });
      if (voiced) lastCue = performance.now();
    }
    if (!voiced) PV.ui.gameSound(success ? 'success' : 'retry');
  }

  let talking = false;
  function microphoneOn() {
    microphone++;
    cancel();
    PV.voice.stopSpeaking();
    PV.ui.stopGameSound?.();
    let active = true;
    return () => { if (active) { active = false; microphone--; } };
  }

  function press(element) {
    if (!animated() || !element?.animate) return;
    element.animate([{ scale: '1' }, { scale: '.975', offset: .4 }, { scale: '1' }], { duration: 180, easing: 'ease-out' });
  }

  function closeLayer(entry) {
    if (!animated() || !entry.sheet.animate || !entry.sheet.classList.contains('in')) { entry.element.remove(); return; }
    entry.element.inert = true;
    entry.element.setAttribute('aria-hidden', 'true');
    entry.element.style.pointerEvents = 'none';
    entry.scrim.style.pointerEvents = 'none';
    entry.sheet.style.pointerEvents = 'none';
    const animation = entry.sheet.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 24px' }],
      { duration: 160, easing: 'ease-in', fill: 'forwards' });
    entry.scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
    animation.finished.then(() => entry.element.remove(), () => entry.element.remove());
  }

  function feedbackLine({ score, streak, recovered }) {
    if (recovered) return ['Tu as retrouvé un passage qui te résistait.', 'Belle progression sur ce passage.'];
    if (streak >= 3) return ['Belle série, continue à ton rythme.', 'Tes bonnes réponses s’enchaînent.'];
    if (score >= 9) return ['Bien joué !', 'Très belle réponse.', 'C’est bien retenu.'];
    return ['Relis la correction à ton rythme.', 'Chaque révision aide à mieux retenir.'];
  }

  function cue(event, details = {}) {
    if (event === 'QUESTION_STARTED') { cancel(); return; }
    const { target, mode, session } = details;
    let lines;
    if (event === 'GAME_STARTED') {
      if (session && sessionStarts.has(session)) return;
      if (session) { sessionStarts.add(session); celebrated = false; }
      if (session && animated()) {
        target?.closest('.arena')?.querySelectorAll('.beam').forEach((beam, index) => {
          const opacity = getComputedStyle(beam).opacity;
          beam.animate?.([{opacity:0, transform:'rotateY(-8deg)'}, {opacity, transform:'rotateY(0)'}],
            {duration:420, delay:index * 90, easing:'ease-out', fill:'backwards'});
        });
      }
      lines = [mode === 'parcours' ? 'En route !' : mode === 'training' ? 'Observe' : 'Prêt ?'];
      if (PV.store.state.prefs.gameMusic === true && audible()) PV.ui.gameSound('intro');
    } else if (event === 'ANSWER') {
      if (target && animated()) {
        target.classList.add(details.score >= 9 ? 'experience-correct' : 'experience-review');
        if (details.score >= 9) target.animate([{ scale: '.992' }, { scale: '1' }], { duration: 200 });
      }
      lines = details.goalAchieved ? ['Félicitations ! Ton objectif est atteint.'] : feedbackLine(details);
    } else if (event === 'TRIBE_UNLOCKED') {
      lines = ['Félicitations ! Tu as débloqué la tribu de ' + details.name + '.'];
    }
    else if (event === 'GAME_COMPLETED') { lines = ['Partie terminée. Découvre ton bilan.']; PV.ui.gameSound('outro'); }
    else if (event === 'TIMER_WARNING' && target?.isConnected) {
      if (animated()) target.classList.add('watch-glint');
      return;
    }
    if (!lines || microphone || profile() === 'discreet') return;
    const prefs = PV.store.state.prefs;
    const interval = prefs.coachFrequency === 'rare' ? 22000 : prefs.coachFrequency === 'often' || profile() === 'immersive' ? 6500 : 12000;
    if (!details.goalAchieved && !['TRIBE_UNLOCKED','GAME_COMPLETED'].includes(event) && performance.now() - lastCue < interval) return;
    if (event === 'ANSWER' && !details.goalAchieved && !details.recovered && details.streak < 3 && details.score < 9 && details.errors < 2) return;
    const line = lines.find(value => value !== lastLine);
    if (!line) return;
    cancel(); lastCue = performance.now(); lastLine = line;
    if (target?.isConnected && (prefs.gameCaptions !== false || (prefs.gameCoach && audible()))) {
      caption = h('p', { class: 'experience-caption', role: 'status' }, line);
      target.append(caption);
      captionTimer = setTimeout(() => { caption?.remove(); caption = null; }, 3600);
    }
    if (prefs.gameCoach === true && audible()) {
      PV.ui.stopGameSound();
      talking = PV.voice.speak(line, { volume: Number(prefs.coachVolume ?? .75),
        rate: prefs.gameVoice === 'dynamic' ? 1.15 : prefs.gameVoice === 'calm' ? .85 : 1,
        onFinish: () => { talking = false; } });
    }
  }

  function boot() {
    document.addEventListener('click', event => {
      const control = event.target.closest?.('button, summary, a[href], [role="button"]');
      if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;
      press(control);
      if (event.pointerType === 'touch' && PV.store.state.prefs.gameVibration === true && !PV.ui.motionReduced()) navigator.vibrate?.(8);
    }, { capture: true });
  }

  PV.experience = { boot, cue, answer, cancel, microphoneOn, animated, audible, closeLayer, countTo, trackedValue };
})(window.PV);
