/* PRO VERSETS+ — amorçage, coque, navigation basse */
(function (PV) {
  'use strict';
  const { h, icon } = PV.util;

  const TABS = [
    { id: 'focus', label: 'Focus', path: '/focus', icon: 'home' },
    { id: 'avancer', label: 'Avancer', path: '/avancer', icon: 'book' },
    { id: 'parcours', label: 'Parcours', path: '/parcours', icon: 'crown' },
    { id: 'defi', label: 'Défi', path: '/defi', icon: 'trophy' },
    { id: 'bible', label: 'Bible', path: '/bible', icon: 'book', image: 'menu-bible.svg' }
  ];

  let currentTab = 'focus';
  let shellHidden = false;

  function applyPrefs() {
    const prefs = PV.store.state.prefs;
    document.documentElement.dataset.quality = prefs.quality;
    document.documentElement.dataset.motion = prefs.motion === 'reduced' || prefs.gameMotion === false ? 'reduced' : 'full';
    document.documentElement.dataset.experience = prefs.experience || 'balanced';
    document.documentElement.dataset.gameContrast = prefs.gameContrast === true ? 'strong' : 'normal';
    document.documentElement.style.setProperty('--fx', String(prefs.fx));
  }

  function buildTabbar() {
    const bar = document.getElementById('tabbar');
    PV.util.clear(bar);
    for (const t of TABS) {
      bar.appendChild(h('button', {
        class: 'tab' + (t.main ? ' main' : ''),
        type: 'button',
        'data-tab': t.id,
        'aria-label': t.label,
        onclick: () => t.id === 'bible' ? PV.bibleHub.enter(PV.router.path) : PV.router.go(t.path)
      }, h('span', { class: 'tab-ic', 'aria-hidden': 'true' },
        h('img', { src: 'assets/img/livre/' + (t.image || 'menu-' + t.id + '.webp'), alt: '' })), h('span', { class: 'tab-label' }, t.label)));
    }
  }

  function buildHeader() {
    const head = document.getElementById('appHeader');
    PV.util.clear(head);
  }

  function syncShell(route) {
    const header = document.getElementById('appHeader');
    const tabbar = document.getElementById('tabbar');
    const view = document.getElementById('view');
    const immersive = route && route.immersive;
    shellHidden = !!immersive;

    header.hidden = true;
    tabbar.hidden = !!immersive;
    view.classList.toggle('has-tabbar', !immersive);

    if (!immersive && route) {
      currentTab = route.tab || (route.path.split('/')[1] || 'focus');
      tabbar.querySelectorAll('.tab').forEach((el) => {
        if (el.dataset.tab === currentTab) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
      });
    }
  }

  function renderHeader(opts) {
    const head = document.getElementById('appHeader');
    PV.util.clear(head);
    head.hidden = false;
    const back = PV.ui.backButton(opts && opts.onBack);
    if (back) head.appendChild(back);
    head.appendChild(h('div', { class: 'brand' },
      h('img', { class:'pv-compact-logo', src:'assets/branding/logo.webp', alt:'Pro Versets+' })
    ));
    head.appendChild(h('div', { class: 'header-actions' },
      h('button', {
        class: 'icon-btn', 'aria-label': 'Notifications',
        onclick: () => PV.screens.transverse.notifications()
      }, h('span', { html: icon('bell') }), hasNotifications() ? h('span', { class: 'dot' }) : null),
      h('button', {
        class: 'avatar-btn', 'aria-label': 'Profil et paramètres',
        onclick: () => PV.screens.transverse.profil()
      }, initialOf(PV.store.state.profile.name))
    ));
  }

  function hideHeader() {
    const head = document.getElementById('appHeader');
    if (!head) return;
    PV.util.clear(head);
    head.hidden = true;
  }

  function initialOf(name) {
    const n = (name || 'I').trim();
    return n.slice(0, 1).toUpperCase();
  }

  function hasNotifications() {
    const weak = PV.mastery.weakPassages().length;
    const active = PV.store.activeEngagement();
    return weak > 0 || (active && PV.analytics.engagementProgress(active).remainingDays <= 3);
  }

  const ROUTES = [
    { path: '/focus', tab: 'focus', render: (c) => PV.screens.focus(c) },
    { path: '/avancer', tab: 'avancer', render: (c) => PV.screens.avancer(c) },
    { path: '/avancer/recherche', tab: 'avancer', sub: true, render: (c) => PV.screens.recherche(c) },
    { path: '/avancer/passage/:id', tab: 'avancer', sub: true, immersive: true, render: (c) => PV.screens.passage(c) },
    { path: '/avancer/entrainement', tab: 'avancer', sub: true, immersive: true, render: (c) => PV.screens.entrainement(c) },
    { path: '/avancer/mots', tab: 'avancer', immersive: true, render: () => PV.screens.wordsPractice() },
    { path: '/avancer/reference', tab: 'avancer', immersive: true, render: () => PV.screens.referencePractice() },
    { path: '/avancer/seance', tab: 'avancer', sub: true, immersive: true, render: (c) => PV.screens.seance(c) },
    { path: '/avancer/engagement/nouveau', tab: 'avancer', sub: true, render: (c) => PV.screens.engagementWizard(c) },
    { path: '/avancer/apprendre', tab: 'avancer', sub: true, immersive: true, render: (c) => PV.screens.apprendre(c) },
    { path: '/avancer/engagement/:id/plan', tab: 'avancer', sub: true, render: (c) => PV.screens.engagementDetail(c) },
    { path: '/avancer/engagement/:id', tab: 'avancer', sub: true, render: (c) => PV.screens.engagementDetail(c) },
    { path: '/defi', tab: 'defi', render: (c) => PV.screens.defi(c) },
    { path: '/defi/kids', tab: 'defi', immersive:true, render:() => PV.kids.home() },
    { path: '/defi/kids/parent', tab: 'defi', immersive:true, render:() => PV.kids.parent() },
    { path: '/defi/kids/jeu', tab: 'defi', immersive:true, render:() => PV.kids.game() },
    { path: '/defi/kids/salle/:id', tab: 'defi', immersive:true, render:({params}) => PV.kids.remote(params.id) },
    { path: '/defi/modes', tab: 'defi', immersive: true, render: (c) => PV.screens.modes(c) },
    { path: '/defi/quiz', tab: 'defi', immersive: true, render: (c) => PV.screens.quiz(c) },
    { path: '/parcours', tab: 'parcours', render: (c) => PV.screens.parcours(c) },
    { path: '/parcours/guide', tab: 'defi', immersive: true, render: () => PV.journey.guide() },
    { path: '/parcours/evolution', tab: 'defi', immersive: true, render: () => PV.journey.evolution() },
    { path: '/parcours/collection', tab: 'defi', immersive: true, render: () => PV.journey.collection() },
    { path: '/parcours/deblocage', tab: 'defi', immersive: true, render: () => PV.journey.unlock() },
    { path: '/parcours/retour', tab: 'defi', immersive: true, render: () => PV.journey.descent() },
    { path: '/parcours/tribu/:n', tab: 'defi', immersive: true, render: (c) => PV.journey.info(c) },
    { path: '/defi/studio', tab: 'defi', immersive: true, render: (c) => PV.screens.studio(c) },
    { path: '/defi/concentration', tab: 'defi', immersive: true, keepShell: true, render: (c) => PV.screens.concentration(c) },
    { path: '/defi/resultat', tab: 'defi', immersive: true, keepShell: true, render: (c) => PV.screens.resultat(c) },
    { path: '/defi/classement', tab: 'defi', immersive: true, render: (c) => PV.screens.classement(c) },
    { path: '/defi/rapport/:id', tab: 'defi', sub: true, render: (c) => PV.screens.rapport(c) },
    { path: '/progression', tab: 'focus', render: (c) => PV.screens.progression(c) },
    { path: '/progression/collection', tab: 'focus', sub: true, render: (c) => PV.screens.collection(c) },
    { path: '/progression/analyser', tab: 'focus', sub: true, render: (c) => PV.screens.analyser(c) },
    { path: '/bible', tab: 'bible', render: () => PV.bibleHub.render('home') },
    { path: '/bible/passages', tab: 'bible', immersive: true, render: () => PV.bibleHub.render('passages') },
    { path: '/bible/progression', tab: 'bible', immersive: true, render: () => PV.bibleHub.render('progress') },
    { path: '/bible/engagements', tab: 'bible', immersive: true, render: () => PV.util.query().vue==='objectifs' ? PV.bibleHub.render('commitments') : PV.agendaView.render() },
    { path: '/bible/agenda', tab: 'bible', immersive: true, render: () => PV.agendaView.render() },
    { path: '/connexion', tab: 'focus', immersive: true, render: () => PV.social.hub() },
    { path: '/accueil', immersive:true, render:()=>PV.identity.start() },
    { path: '/auth', immersive:true, render:()=>PV.identity.complete() },
    { path: '/cadeaux', immersive:true, render:()=>PV.identity.giftPage() },
    { path: '/mes-cadeaux', immersive:true, render:()=>PV.identity.giftPage('history') },
    { path: '/cadeau/:token', immersive:true, render:c=>PV.identity.delivery('cadeau',c.params.token) },
    { path: '/compte', tab: 'focus', immersive: true, render: () => PV.social.account() },
    { path: '/lien/:id', tab: 'focus', immersive: true, render: (c) => PV.social.invite(c) },
    { path: '/activation/:token', tab: 'focus', immersive: true, render: (c) => PV.identity.delivery('activation',c.params.token) },
    { path: '/pass/:token', tab: 'focus', immersive: true, render: (c) => PV.identity.delivery('pass',c.params.token) },
    { path: '/parametres', tab: 'focus', sub: true, render: (c) => PV.screens.parametres(c) },
    { path: '/admin', tab: 'focus', sub: true, render: (c) => PV.screens.admin(c) }
  ];

  function keepMobileShellStable() {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const mobile = matchMedia('(max-width: 719px), (hover: none) and (pointer: coarse)');
    const root = document.documentElement;
    let baseline = 0;
    let width = 0;
    let pending = 0;

    function update() {
      pending = 0;
      if (!mobile.matches || Math.abs(viewport.scale - 1) > .02) {
        reset();
        return;
      }
      if (width !== window.innerWidth) {
        width = window.innerWidth;
        baseline = window.innerHeight;
      }
      const active = document.activeElement;
      const editing = active?.isContentEditable || active?.matches('textarea, input:not([type]), input:is([type="text"],[type="search"],[type="email"],[type="password"],[type="tel"],[type="url"],[type="number"])');
      if (!editing && !root.hasAttribute('data-keyboard-open')) baseline = window.innerHeight;
      if ((editing || root.hasAttribute('data-keyboard-open')) && baseline - viewport.height > 100) {
        root.setAttribute('data-keyboard-open', '');
        root.style.setProperty('--mobile-app-height', Math.floor(viewport.height) + 'px');
        root.style.setProperty('--mobile-app-top', Math.max(0, Math.round(viewport.offsetTop)) + 'px');
        const scrollArea = editing && active.closest('.sheet-body, .view');
        if (scrollArea) {
          const fieldBottom = active.getBoundingClientRect().bottom;
          const visibleBottom = scrollArea.getBoundingClientRect().bottom;
          if (fieldBottom > visibleBottom - 12) scrollArea.scrollTop += fieldBottom - visibleBottom + 12;
        }
      } else {
        reset();
      }
    }

    function reset() {
      root.removeAttribute('data-keyboard-open');
      root.style.removeProperty('--mobile-app-height');
      root.style.removeProperty('--mobile-app-top');
    }

    function schedule() {
      if (!pending) pending = requestAnimationFrame(update);
    }

    viewport.addEventListener('resize', schedule);
    viewport.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);
    schedule();
  }

  function boot() {
    keepMobileShellStable();
    window.__PV_ERRS = [];
    window.addEventListener('error', (e) => window.__PV_ERRS.push(String(e.message || e.error)));
    PV.store.load();
    // Corpus administrateur prioritaire s'il existe sur cet appareil.
    let corpus = window.PV_CORPUS_V05 || [];
    try {
      const raw = localStorage.getItem('pv.corpus.v1');
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && Array.isArray(saved.passages) && saved.passages.length) corpus = saved.passages;
      }
    } catch (e) { /* corpus livré */ }
    PV.store.setCorpus(corpus);
    PV.study.seed();
    applyPrefs();
    buildTabbar();
    buildHeader();
    PV.router.define(ROUTES);
    PV.identity.prepare();
    PV.router.start();
    PV.store.subscribe(() => applyPrefs());
    PV.online.boot();
    PV.experience.boot();

    if (!/^#\/(lien\/|pass\/|activation\/|cadeau|mes-cadeaux|auth|accueil|compte|bible(?:[/?]|$))/.test(location.hash)) PV.screens.openingVerse();
    const splash = document.getElementById('pv-splash');
    if (splash) {
      splash.classList.add('pv-ready');
      if (window.PVOpening?.finish) window.PVOpening.finish(PV.ui.motionReduced());
      else splash.remove();
    }

    // Démonstration explicite : #/focus?demo=1 charge un jeu de données identifié comme tel.
    const q = PV.util.query();
    // Simulation vocale pour la revue visuelle (?sim=1) : aucune capture micro, texte joué mot à mot.
    PV.sim = q.sim === '1';
    if (q.demo === '1' && !PV.store.attempts.length) {
      setTimeout(() => PV.screens.transverse.chargerDemo(), 60);
    }

    // Application installable et disponible hors connexion (hors file://).
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    // La visite et le diagnostic sont proposés à la demande.
  }

  PV.app = { boot, syncShell, renderHeader, hideHeader, applyPrefs, TABS, initialOf };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.PV = window.PV || {});


