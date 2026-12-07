/* PRO VERSETS+ — reconnaissance vocale (Web Speech API) + repli de démonstration */
(function (PV) {
  'use strict';

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  function available() {
    return !!SR && (window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
  }

  function reasonUnavailable() {
    if (!SR) return 'Ce navigateur ne fournit pas la reconnaissance vocale (utilisez Chrome ou Edge).';
    if (!(window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      return 'La reconnaissance vocale exige une page servie en HTTPS ou sur localhost.';
    }
    return 'Microphone indisponible.';
  }

  /**
   * Corrige les marqueurs d'auto-correction sans inventer de contenu :
   * « non, je corrige » ne conserve que ce qui est dit après.
   */
  function applyCorrections(text) {
    const raw = (text || '').trim();
    const marker = /(non[, ]*(je |j'?)?corrige[^a-zà-ÿ]*|je corrige[^a-zà-ÿ]*|pardon[^a-zà-ÿ]*)/gi;
    let result = raw;
    let lastIndex = -1;
    let m;
    while ((m = marker.exec(raw))) lastIndex = m.index + m[0].length;
    if (lastIndex > 0 && lastIndex < raw.length) result = raw.slice(lastIndex).trim();
    return result.replace(/\s+/g, ' ');
  }

  /**
   * Démarre une écoute.
   * @returns {{stop:Function, abort:Function, isDemo:boolean}}
   */
  function listen(opts) {
    const o = opts || {};
    if (!available()) return demoListen(o);

    let rec;
    try {
      rec = new SR();
    } catch (e) {
      return demoListen(o);
    }
    const releaseMic = PV.experience?.microphoneOn() || (() => {});
    rec.lang = o.lang || 'fr-FR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalText = '';
    let confidence = 0;
    let stopped = false;

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const t = res[0].transcript;
        if (res.isFinal) {
          finalText += ' ' + t;
          confidence = Math.max(confidence, res[0].confidence || 0);
        } else interim += t;
      }
      const combined = (finalText + ' ' + interim).replace(/\s+/g, ' ').trim();
      o.onTranscript && o.onTranscript(combined, { interim, confidence, final: false });
    };
    rec.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      o.onError && o.onError(event.error);
    };
    rec.onend = () => {
      releaseMic();
      if (stopped) return;
      stopped = true;
      o.onEnd && o.onEnd(finalText.trim(), confidence);
    };
    try { rec.start(); } catch (e) { releaseMic(); return demoListen(o); }

    return {
      isDemo: false,
      stop() {
        try { rec.stop(); } catch (e) {}
      },
      abort() {
        stopped = true;
        releaseMic();
        try { rec.abort(); } catch (e) {}
      },
      get text() { return finalText.trim(); },
      get confidence() { return confidence; }
    };
  }

  /**
   * Repli : pas de microphone disponible (navigateur non compatible, page non sécurisée,
   * permission refusée). La saisie est explicitement identifiée comme mode démonstration.
   */
  function demoListen(opts) {
    const o = opts || {};
    let text = '';
    let confidence = 0.4;
    let stopped = false;
    o.onFallback && o.onFallback(reasonUnavailable());
    return {
      isDemo: true,
      feed(value) {
        text = value;
        o.onTranscript && o.onTranscript(text, { interim: '', confidence, final: false });
      },
      finish(value) {
        if (value !== undefined) text = value;
        confidence = 0.62;
        stopped = true;
        o.onTranscript && o.onTranscript(text, { interim: '', confidence, final: true });
        o.onEnd && o.onEnd(text.trim(), confidence);
      },
      stop() {
        if (stopped) return;
        stopped = true;
        o.onEnd && o.onEnd(text.trim(), confidence);
      },
      abort() { stopped = true; },
      get text() { return text; },
      get confidence() { return confidence; }
    };
  }

  function voices() {
    const available = window.speechSynthesis?.getVoices() || [];
    const french = available.filter((voice) => /^fr(?:[-_]|$)/i.test(voice.lang));
    return french.length ? french : available;
  }

  let reading;
  function speak(text, options = {}) {
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance !== 'function' || !text) return false;
    try {
      stopSpeaking();
      const utterance = new SpeechSynthesisUtterance(text);
      const prefs = PV.store.state.prefs;
      const voice = voices().find((entry) => entry.voiceURI === prefs.readingVoice);
      utterance.lang = voice?.lang || 'fr-FR';
      utterance.rate = options.rate ?? ([0.8, 1, 1.15].includes(Number(prefs.readingRate)) ? Number(prefs.readingRate) : 1);
      if (Number.isFinite(options.volume)) utterance.volume = options.volume;
      if (voice) utterance.voice = voice;
      const complete = (error) => {
        if (reading?.utterance !== utterance) return;
        reading = null;
        options.onFinish?.(error);
      };
      utterance.onend = () => complete(false);
      utterance.onerror = () => complete(true);
      if(options.onStart)utterance.onstart=options.onStart;
      reading = { utterance, done: options.onFinish };
      synth.speak(utterance);
      return true;
    } catch {
      reading = null;
      return false;
    }
  }

  function stopSpeaking() {
    const last = reading;
    reading = null;
    window.speechSynthesis?.cancel();
    last?.done?.(false);
  }

  let spokenQuestion=null;
  function stopQuestion() {
    if(spokenQuestion)stopSpeaking();
  }

  function questionReadingEnabled(scope) {
    const prefs=PV.store.state.prefs;
    return (scope==='parcours' ? (prefs.gameReadParcours ?? prefs.gameReadQuestions) : prefs.gameReadQuestions)!==false;
  }

  function readQuestion(text,{manual=false,force=false,scope,onStart,onDone}={}) {
    if(!force&&(!manual||scope==='parcours')&&!questionReadingEnabled(scope)){onDone?.();return false;}
    stopQuestion();
    onStart?.();
    const task={};
    spokenQuestion=task;
    function complete(error) {
      if(spokenQuestion!==task)return;
      spokenQuestion=null;
      clearTimeout(task.timer);
      clearTimeout(task.startTimer);
      onDone?.();
      if(error&&manual)PV.ui.toast('La lecture de la question est indisponible sur cet appareil.');
    }
    task.startTimer=setTimeout(()=>{if(spokenQuestion===task)stopSpeaking();},2600);
    if(!speak(text,{onStart:()=>clearTimeout(task.startTimer),onFinish:complete})){complete(true);return false;}
    const words=text.trim().split(/\s+/).length;
    const watchdog=scope==='correction'?Math.max(25000,words*1800+5000):
      Math.min(28000,Math.max(5000,words*600+2500));
    if(spokenQuestion===task)task.timer=setTimeout(stopQuestion,watchdog);
    return true;
  }

  function referenceForSpeech(passage) {
    if(!passage?.book||!passage.chapter||!passage.start)return passage?.ref||'';
    return `${passage.book}, chapitre ${passage.chapter}, `+(passage.end>passage.start?
      `versets ${passage.start} à ${passage.end}`:`verset ${passage.start}`);
  }

  function correctionText(passage,type) {
    return type==='reference'?referenceForSpeech(passage):passage.excerpt||passage.text||'';
  }

  function readCorrection(passage,type,{manual=false,onDone}={}) {
    if(!manual&&PV.store.state.prefs.gameReadCorrections===false){onDone?.();return false;}
    return readQuestion(correctionText(passage,type),{manual,force:true,scope:'correction',onDone});
  }

  function readButton(text, label = 'Écouter') {
    let active = false;
    const { h, icon } = PV.util;
    const caption = h('span', null, label);
    const button = h('button', { type: 'button', class: 'btn btn-ghost btn-sm reading-button',
      onclick: () => {
        if (active) { stopSpeaking(); return; }
        active = true;
        caption.textContent = 'Arrêter la lecture';
        const ok = speak(text, { onFinish: (error) => {
          reset();
          if (error) PV.ui.toast('Cette voix est indisponible sur cet appareil.');
        } });
        if (!ok) {
          reset();
          PV.ui.toast('La lecture audio est indisponible sur cet appareil.');
        }
      } }, icon('volume'), caption);
    function reset() {
      active = false;
      caption.textContent = label;
    }
    return button;
  }

  PV.voice = {available,reasonUnavailable,listen,applyCorrections,speak,stopSpeaking,voices,readButton,readCorrection,busy:()=>!!reading,
    readQuestion,questionReadingEnabled,stopQuestion,referenceForSpeech};
})(window.PV = window.PV || {});
