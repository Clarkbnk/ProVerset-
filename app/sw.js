/* PRO VERSETS+ — service worker : application disponible hors connexion.
   Stratégie : précache de la coque applicative, puis cache-first pour les
   ressources locales et network-first pour la navigation (mise à jour douce). */

const VERSION = 'pv-v2.53.1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/tokens.css',
  './assets/css/base.css',
  './assets/css/components.css',
  './assets/css/screens.css',
  './assets/css/arena.css',
  './assets/css/ludic.css',
  './assets/css/parcours.css?v=2.43.0',
  './assets/css/question.css',
  './assets/css/reconstruction.css?v=2.52.0',
  './assets/css/premium-parcours.css?v=2.51.2',
  './assets/css/harmonie-3d.css',
  './assets/css/journey.css?v=2.43.0',
  './assets/css/online.css',
  './assets/css/experience.css?v=2.43.3',
  './assets/css/branding.css?v=2.51.0',
  './assets/branding/ouverture.jpg',
  './assets/js/opening.js?v=2.50.0',
  './assets/css/studio-realism.css',
  './assets/css/bible-hub.css?v=2.51.0',
  './assets/css/agenda.css?v=2.45.1',
  './assets/css/agenda-grid.css?v=2.46.0',
  './assets/css/agenda.svg',
  './assets/css/passage-sheet.css?v=2.44.3',
  './assets/css/vivant.css?v=2.51.2',
  './assets/css/studio-v2.css',
  './assets/css/quiz-v2.css?v=2.43.3',
  './assets/css/game-studios.css?v=2.43.3',
  './assets/css/kids.css?v=2.44.2',
  ...['studio','light','garden','shepherd','ark','dove','rainbow','tower','coat','bush','sling','lion','fish',
    'star','manger','bread','olive','ladder','cup','stones','well','rock','scepter','dog'].map(name=>'./assets/img/kids/'+name+'.webp'),
  './assets/img/livre/studio-grande-salle.webp',
  './assets/img/livre/studio-bibliotheque.webp',
  './assets/img/livre/menu-focus.webp',
  './assets/img/livre/menu-avancer.webp',
  './assets/img/livre/menu-parcours.webp',
  './assets/img/livre/menu-defi.webp',
  './assets/img/livre/menu-bible.svg',
  './assets/img/livre/parcours-nuit.webp',
  './assets/img/livre/parcours-parchemin.webp',
  './assets/img/livre/livre-or.svg',
  './assets/img/livre/vague-or.svg',
  './assets/img/relief/studio-floor.webp',
  './assets/img/relief/studio-book.webp',
  './assets/branding/logo.webp',
  './assets/branding/verset-ouverture.jpg',
  './assets/guides/c-est-quoi-pro-versets-plus.pdf',
  './assets/branding/insigne.webp',
  './assets/branding/jeu-32.png',
  './assets/branding/jeu-180.png',
  './assets/branding/jeu-192.png',
  './assets/branding/jeu-512.png',
  './assets/reader/index.html',
  './assets/reader/assets/index-Bs1ztAQX.js',
  './assets/reader/assets/index-DN4cjsgb.css',
  './assets/reader/bible/index.json',
  './assets/reader/bible/1.json',
  './assets/img/relief/etoile.svg',
  './assets/img/relief/coffre.svg',
  './assets/img/relief/tribu-eau.svg',
  './assets/img/relief/tribu-tour.svg',
  './assets/img/relief/tribu-tunique.svg',
  './assets/img/relief/tribu-loup.svg',
  './assets/img/relief/tribu-epee.svg',
  './assets/img/relief/tribu-olivier.svg',
  './assets/img/relief/tribu-biche.svg',
  './assets/img/relief/tribu-soleil.svg',
  './assets/img/relief/tribu-navire.svg',
  './assets/img/relief/tribu-serpent.svg',
  './assets/img/relief/tribu-gerbe.svg',
  './assets/img/relief/tribu-lion.svg',
  './assets/img/relief/podium.webp',
  './assets/img/relief/coupe.webp',
  './assets/img/relief/portrait-0.webp',
  './assets/img/relief/portrait-1.webp',
  './assets/img/relief/portrait-2.webp',
  './assets/img/relief/portrait-3.webp',
  './assets/img/parcours/route-lumiere.webp',
  './assets/img/parcours/route-aube.webp',
  './assets/img/parcours/banniere-ruben.webp',
  './assets/img/parcours/marque-parcours.webp',
  './assets/studio/embleme.html',
  './assets/img/references/arena.webp',
  './assets/img/references/etude.webp',
  './assets/img/livre/horizon.webp',
  './assets/img/livre/marque.webp',
  './assets/img/livre/livre.webp',
  './assets/img/livre/focus.webp',
  './assets/img/livre/avancer.webp',
  './assets/img/livre/parcours.webp',
  './assets/img/livre/defi.webp',
  './assets/img/livre/progression.webp',
  './assets/css/parcours-home.css',
  './assets/img/parcours/emblem-hero.png',
  './assets/img/parcours/castle.png',
  './assets/img/parcours/emblem_eau.svg',
  './assets/img/parcours/emblem_tour.svg',
  './assets/img/parcours/emblem_tunique.svg',
  './assets/img/parcours/emblem_loup.svg',
  './assets/img/parcours/emblem_epee.svg',
  './assets/img/parcours/emblem_olivier.svg',
  './assets/img/parcours/emblem_biche.svg',
  './assets/img/parcours/emblem_soleil.svg',
  './assets/img/parcours/emblem_navire.svg',
  './assets/img/parcours/emblem_serpent.svg',
  './assets/img/parcours/emblem_gerbe.svg',
  './assets/img/parcours/emblem_lion.svg',
  './assets/js/core/util.js',
  './assets/js/core/store.js',
  './assets/js/core/online.js?v=2.50.0',
  './assets/js/core/subscriptions.js?v=2.50.0',
  './assets/js/screens/subscriptions.js?v=2.52.0',
  './assets/css/subscription.css?v=2.48.0',
  './assets/js/core/experience.js?v=2.43.2',
  './assets/js/core/game-studio.js?v=2.48.0',
  './assets/js/core/game-coach.js?v=2.48.0',
  './assets/js/core/bible.js?v=2.48.0',
  './assets/js/core/bible-library.js',
  './assets/js/core/study.js?v=2.45.1',
  './assets/js/core/study-plans.js?v=2.51.2',
  './assets/js/core/agenda.js?v=2.45.1',
  './assets/js/core/ui.js?v=2.51.2',
  './assets/js/core/modal.js?v=2.44.5',
  './assets/js/core/router.js?v=2.43.2',
  './assets/js/core/guide.js?v=2.51.0',
  './assets/js/core/emblems.js',
  './assets/js/data/corpus.js',
  './assets/js/data/corpus700.js',
  './assets/js/engine/mastery.js?v=2.51.2',
  './assets/js/engine/tribes.js?v=2.43.0',
  './assets/js/engine/scoring.js',
  './assets/js/engine/analytics.js?v=2.51.2',
  './assets/js/engine/voice.js?v=2.43.3',
  './assets/js/engine/session.js?v=2.43.2',
  './assets/js/screens/opening-scene.js',
  './assets/js/screens/focus.js?v=2.52.0',
  './assets/js/screens/identity.js?v=2.50.0',
  './assets/css/identity.css?v=2.50.0',
  './assets/js/screens/social.js?v=2.52.0',
  './assets/js/screens/meditation.js?v=2.53.1',
  './assets/js/screens/meditation-view.js?v=2.53.1',
  './assets/css/meditation-host.css?v=2.53.1',
  './assets/css/meditation.css?v=2.53.1',
  './assets/brand/logo-emblem.svg',
  './assets/js/screens/bible-hub.js?v=2.53.1',
  './assets/js/screens/bible-search.js?v=2.48.0',
  './assets/js/screens/bible-programs.js?v=2.52.0',
  './assets/js/screens/agenda.js?v=2.52.0',
  './assets/js/screens/agenda-grid.js?v=2.48.0',
  './assets/js/screens/passage-sheet.js?v=2.53.0',
  './assets/js/screens/avancer.js?v=2.52.0',
  './assets/js/screens/training.js?v=2.52.0',
  './assets/js/screens/seance.js?v=2.48.0',
  './assets/js/screens/engagement.js?v=2.52.0',
  './assets/js/screens/defi.js?v=2.52.0',
  './assets/js/screens/play.js?v=2.52.0',
  './assets/js/data/versification.js',
  './assets/js/screens/quiz.js?v=2.51.2',
  './assets/js/screens/parcours.js?v=2.52.0',
  './assets/js/screens/journey.js?v=2.43.2',
  './assets/js/screens/onboarding.js',
  './assets/js/screens/progression.js?v=2.53.0',
  './assets/js/screens/collection.js',
  './assets/js/screens/admin.js',
  './assets/js/screens/transverse.js?v=2.52.0',
  './assets/js/core/vivant.js?v=2.44.2',
  './assets/js/data/kids-deck.js?v=2.44.2',
  './assets/js/engine/kids.js?v=2.44.2',
  './assets/js/screens/kids.js?v=2.48.0',
  './assets/js/app.js?v=2.51.0',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate' && !url.pathname.endsWith('.pdf')) {
    const page = url.pathname.endsWith('/assets/reader/index.html') ? './assets/reader/index.html' : './index.html';
    event.respondWith(
      fetch(req).catch(() => caches.match(page))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
      return res;
    }))
  );
});
















