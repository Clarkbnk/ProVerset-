/**
 * Script injecté dans la WebView avant le chargement de la page.
 * Il comble ce que la WebView ne fournit pas comme le navigateur, sans toucher au code de l'application web :
 * reconnaissance vocale (API Web Speech), synthèse vocale (Android), partage, presse-papiers,
 * bouton retour d'Android et copie de secours du localStorage.
 *
 * Le code est gardé sous forme de texte : Hermes compile l'application en bytecode, une fonction
 * sérialisée avec toString() ne contiendrait pas son source. Pas d'accent grave ni de « ${ » dedans.
 */
export type BridgeOptions = {
  platform: 'ios' | 'android';
  publicOrigin: string;
  /** Point d'accès du backend Pro Versets+ (utilisé par app/assets/js/core/online.js). */
  apiEndpoint: string;
  appVersion: string;
  /** Copie de secours du localStorage, restaurée seulement si celui de la WebView est vide. */
  storageBackup: Record<string, string> | null;
  /** Remplace speechSynthesis par la synthèse native (la WebView Android n'a pas de voix). */
  nativeSpeechSynthesis: boolean;
};

export function buildBridgeScript(options: BridgeOptions): string {
  const json = JSON.stringify(options);
  return BRIDGE_SOURCE.replace('__PV_OPTIONS__', () => json);
}

const BRIDGE_SOURCE = String.raw`(function (options) {
  'use strict';
  var w = window;
  if (w.__pvNative) return;

  function post(message) {
    if (w.ReactNativeWebView) w.ReactNativeWebView.postMessage(JSON.stringify(message));
  }
  var pending = new Map();
  var sequence = 0;
  function call(type, payload) {
    return new Promise(function (resolve, reject) {
      var id = ++sequence;
      pending.set(id, { resolve: resolve, reject: reject });
      post({ type: type, id: id, payload: payload });
    });
  }
  function define(target, name, value) {
    try { Object.defineProperty(target, name, { value: value, configurable: true, writable: true }); } catch (e) {}
  }
  function fire(target, type, props) {
    var event = new Event(type);
    if (props) Object.assign(event, props);
    var handler = target['on' + type];
    if (typeof handler === 'function') {
      try { handler.call(target, event); } catch (error) { setTimeout(function () { throw error; }); }
    }
    target.dispatchEvent(event);
  }

  var listeners = new Map();
  w.__pvNative = {
    resolve: function (id, ok, value) {
      var entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (ok) entry.resolve(value);
      else {
        var error = new Error((value && value.message) || 'Action annulée.');
        error.name = (value && value.name) || 'AbortError';
        entry.reject(error);
      }
    },
    emit: function (channel, data) {
      var listener = listeners.get(channel);
      if (listener) listener(data);
    },
    back: handleBack
  };
  w.PV_NATIVE = { platform: options.platform, publicOrigin: options.publicOrigin, apiEndpoint: options.apiEndpoint, version: options.appVersion };

  /* ---------- localStorage : restauration et copie de secours ---------- */
  try {
    var backup = options.storageBackup;
    if (backup && localStorage.length === 0) {
      Object.keys(backup).forEach(function (key) { localStorage.setItem(key, backup[key]); });
    }
  } catch (e) {}
  var storageTimer = null;
  function snapshot() {
    storageTimer = null;
    try {
      var data = {};
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key !== null) data[key] = localStorage.getItem(key) || '';
      }
      post({ type: 'storage', payload: data });
    } catch (e) {}
  }
  function scheduleSnapshot() {
    if (storageTimer) clearTimeout(storageTimer);
    storageTimer = setTimeout(snapshot, 800);
  }
  function flushSnapshot() {
    if (storageTimer) { clearTimeout(storageTimer); snapshot(); }
  }
  ['setItem', 'removeItem', 'clear'].forEach(function (method) {
    var original = Storage.prototype[method];
    Storage.prototype[method] = function () {
      var result = original.apply(this, arguments);
      try { if (this === localStorage) scheduleSnapshot(); } catch (e) {}
      return result;
    };
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushSnapshot();
  });
  w.addEventListener('pagehide', flushSnapshot);

  /* ---------- Partage et presse-papiers ---------- */
  define(navigator, 'share', function (data) {
    data = data || {};
    return call('share', { title: data.title, text: data.text, url: data.url });
  });
  define(navigator, 'canShare', function () { return true; });
  define(navigator, 'clipboard', {
    writeText: function (text) { return call('clipboard:write', String(text == null ? '' : text)); },
    readText: function () { return call('clipboard:read'); }
  });

  /* ---------- Reconnaissance vocale (API Web Speech) ---------- */
  var activeRecognition = null;

  class NativeSpeechRecognition extends EventTarget {
    constructor() {
      super();
      this.lang = '';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.grammars = null;
      var self = this;
      ['start', 'end', 'error', 'result', 'nomatch', 'audiostart', 'audioend',
        'speechstart', 'speechend', 'soundstart', 'soundend'].forEach(function (type) { self['on' + type] = null; });
      this._results = [];
    }
    start() {
      if (activeRecognition && activeRecognition !== this) activeRecognition.abort();
      activeRecognition = this;
      this._results = [];
      post({ type: 'sr:start', payload: {
        lang: this.lang || document.documentElement.lang || 'fr-FR',
        continuous: !!this.continuous,
        interimResults: !!this.interimResults,
        maxAlternatives: this.maxAlternatives || 1
      } });
    }
    stop() { if (activeRecognition === this) post({ type: 'sr:stop' }); }
    abort() { if (activeRecognition === this) post({ type: 'sr:abort' }); }
    _receive(kind, data) {
      if (kind === 'result') {
        var alternatives = (data.results || []).map(function (r) {
          return { transcript: r.transcript || '', confidence: r.confidence == null ? 0 : r.confidence };
        });
        var result = Object.assign(alternatives.slice(), { isFinal: !!data.isFinal });
        result.item = function (i) { return result[i]; };
        // Comme dans Chrome : un résultat provisoire est remplacé, un résultat final s'ajoute.
        var last = this._results[this._results.length - 1];
        var index = last && !last.isFinal ? this._results.length - 1 : this._results.length;
        this._results[index] = result;
        var results = this._results.slice();
        results.item = function (i) { return results[i]; };
        fire(this, 'result', { resultIndex: index, results: results });
      } else if (kind === 'error') {
        fire(this, 'error', { error: data.error || 'aborted', message: data.message || '' });
      } else if (kind === 'end') {
        if (activeRecognition === this) activeRecognition = null;
        fire(this, 'end');
      } else {
        fire(this, kind);
      }
    }
  }
  listeners.set('sr', function (message) {
    if (activeRecognition) activeRecognition._receive(message.kind, message.data || {});
  });
  define(w, 'SpeechRecognition', NativeSpeechRecognition);
  define(w, 'webkitSpeechRecognition', NativeSpeechRecognition);

  /* ---------- Synthèse vocale (Android) ---------- */
  if (options.nativeSpeechSynthesis) {
    var voices = [];
    var queue = [];
    var current = null;
    var utteranceId = 0;
    var synthEvents = new EventTarget();

    class NativeUtterance extends EventTarget {
      constructor(text) {
        super();
        this.text = text == null ? '' : String(text);
        this.lang = '';
        this.voice = null;
        this.rate = 1;
        this.pitch = 1;
        this.volume = 1;
        var self = this;
        ['start', 'end', 'error', 'pause', 'resume', 'boundary', 'mark'].forEach(function (type) { self['on' + type] = null; });
        this._id = ++utteranceId;
      }
    }
    var utteranceFire = function (utterance, type, props) {
      fire(utterance, type, Object.assign({ utterance: utterance, charIndex: 0, elapsedTime: 0, name: '' }, props || {}));
    };

    var next = function () {
      current = queue.shift() || null;
      if (!current) return;
      post({ type: 'tts:speak', payload: {
        id: current._id,
        text: current.text,
        language: (current.voice && current.voice.lang) || current.lang || 'fr-FR',
        voice: current.voice ? current.voice.voiceURI : undefined,
        rate: current.rate,
        pitch: current.pitch,
        volume: current.volume
      } });
    };

    var synth = {
      paused: false,
      onvoiceschanged: null,
      getVoices: function () { return voices.slice(); },
      speak: function (utterance) {
        queue.push(utterance);
        if (!current) next();
      },
      cancel: function () {
        var dropped = queue;
        queue = [];
        dropped.forEach(function (u) { utteranceFire(u, 'error', { error: 'canceled' }); });
        if (current) post({ type: 'tts:stop' });
      },
      pause: function () {},
      resume: function () {},
      addEventListener: function (type, fn, opts) { synthEvents.addEventListener(type, fn, opts); },
      removeEventListener: function (type, fn, opts) { synthEvents.removeEventListener(type, fn, opts); },
      dispatchEvent: function (event) { return synthEvents.dispatchEvent(event); }
    };
    Object.defineProperty(synth, 'speaking', { get: function () { return !!current; } });
    Object.defineProperty(synth, 'pending', { get: function () { return queue.length > 0; } });

    listeners.set('tts', function (message) {
      if (!current || current._id !== message.id) return;
      if (message.kind === 'start') { utteranceFire(current, 'start'); return; }
      var finished = current;
      current = null;
      if (message.kind === 'end') utteranceFire(finished, 'end');
      else utteranceFire(finished, 'error', { error: message.kind === 'stopped' ? 'interrupted' : 'synthesis-failed' });
      next();
    });
    listeners.set('tts:voices', function (list) {
      voices = (list || []).map(function (v) {
        return { voiceURI: v.identifier, name: v.name, lang: String(v.language || '').replace('_', '-'), localService: true, default: false };
      });
      var event = new Event('voiceschanged');
      if (typeof synth.onvoiceschanged === 'function') synth.onvoiceschanged(event);
      synthEvents.dispatchEvent(event);
    });

    define(w, 'speechSynthesis', synth);
    define(w, 'SpeechSynthesisUtterance', NativeUtterance);
    post({ type: 'tts:voices' });
  }

  /* ---------- Bouton retour d'Android ---------- */
  function handleBack() {
    var PV = w.PV || {};
    if (PV.modal && PV.modal.stack && PV.modal.stack.length) {
      // Même effet que la touche Échap : ferme la feuille du dessus si elle peut l'être.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      return;
    }
    var dialog = document.querySelector('dialog[open]');
    if (dialog) {
      if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
      return;
    }
    var hash = location.hash || '#/focus';
    if (!/^#\/focus(?:[?/]|$)/.test(hash)) {
      if (PV.router && PV.router.back) PV.router.back('/focus');
      else history.back();
      return;
    }
    post({ type: 'exit' });
  }
})(__PV_OPTIONS__);
true;`;
