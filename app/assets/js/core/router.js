/* PRO VERSETS+ — routage par hash, historique, garde de navigation */
(function (PV) {
  'use strict';

  let routes = [];
  let currentRoute = null;
  let currentPath = '/focus';
  let guard = null;
  let rendering = false;

  function define(list) { routes = list; }

  function compile(pattern) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:[a-zA-Z]+/g, (m) => {
      keys.push(m.slice(1));
      return '([^/]+)';
    }) + '$');
    return { re, keys, pattern };
  }

  function match(path) {
    const clean = path.split('?')[0];
    for (const r of routes) {
      const { re, keys } = compile(r.path);
      const m = clean.match(re);
      if (m) {
        const params = {};
        keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        return { route: r, params, path: clean };
      }
    }
    return null;
  }

  function parseHash() {
    const hash = location.hash.replace(/^#/, '') || '/focus';
    return hash.startsWith('/') ? hash : '/' + hash;
  }

  function go(path, opts) {
    const o = opts || {};
    if (guard && !guard(currentPath, path)) return false;
    if (o.replace) {
      location.replace('#' + path);
    } else {
      location.hash = path;
    }
    return true;
  }

  function back(fallback) {
    if (guard && !guard(currentPath, fallback || '/focus')) return;
    if (history.length > 1) history.back();
    else go(fallback || '/focus', { replace: true });
  }

  function render() {
    const path = parseHash();
    const found = match(path);
    const view = document.getElementById('view');
    if (view) {
      view.onscroll = null;
      view.scrollTop = 0;
    }
    PV.experience?.cancel();

    if (!found) {
      go('/focus', { replace: true });
      return;
    }
    currentPath = found.path;
    currentRoute = found.route;
    document.body.dataset.route = found.path;
    view.classList.remove('bleed');
    view.classList.toggle('sub-arena', !!found.route.sub);

    // Les écrans immersifs gèrent leur propre couche ; on nettoie les autres.
    PV.modal.closeAll();
    PV.bible?.close();
    PV.voice?.stopSpeaking();
    document.querySelectorAll('#layer .celebrate, #layer .toast, #layer .flash').forEach((element) => element.remove());
    const tf = document.getElementById('pv-timer-float');
    if (tf) tf.remove();

    // La coque est synchronisée avant le rendu : l'écran peut ensuite afficher son en-tête.
    if (PV.app && PV.app.syncShell) PV.app.syncShell(found.route);

    try {
      rendering = true;
      found.route.render({ params: found.params, path: found.path });
    } catch (err) {
      console.error('[PV] Erreur de rendu', err);
      PV.lastError = err;
      if (window.__PV_ERRS) window.__PV_ERRS.push(String(err && err.message || err));
      view.innerHTML = '';
      view.appendChild(PV.util.h('div', { class: 'empty' },
        PV.util.h('div', { class: 'glyph', html: PV.util.icon('info') }),
        PV.util.h('h3', null, 'Écran indisponible'),
        PV.util.h('p', null, 'Une erreur technique est survenue. Vos données locales restent intactes.'),
        PV.util.h('button', { class: 'btn btn-primary', onclick: () => go('/focus') }, 'Revenir à Focus')
      ));
    } finally {
      rendering = false;
    }
    view.classList.remove('view-enter');
    void view.offsetWidth;
    view.classList.add('view-enter');
    if (found.path === '/defi/studio' && PV.play?.session) {
      const session = PV.play.session;
      PV.experience?.cue('GAME_STARTED', { target:view.querySelector('.studio-v2 .sv-panel, .studio-hero .stage, .duel-arena.studio-hero') || view.querySelector('.arena-top') || view.firstElementChild,
        mode:session.hub === 'parcours' ? 'parcours' : 'defi', session });
    }
    if (['/avancer/mots','/avancer/reference','/avancer/seance'].includes(found.path)) {
      PV.experience?.cue('GAME_STARTED', { target:view.querySelector('.qexercise, .seance-card'), mode:'training' });
    }
  }

  function start() {
    window.addEventListener('hashchange', render);
    if (!location.hash || !match(parseHash())) history.replaceState(history.state, '', '#/focus');
    render();
  }

  PV.router = {
    define, start, go, back, render,
    setGuard(fn) { guard = fn; },
    get current() { return currentRoute; },
    get path() { return currentPath; },
    get isRendering() { return rendering; }
  };
})(window.PV = window.PV || {});

