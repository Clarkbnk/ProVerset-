/* PRO VERSETS+ — Mon Parcours (spécification du 02/12/2026)
   Référence visuelle obligatoire : en-tête, carte de tribu, route des 12 tribus,
   trois cartes, bouton Continuer, navigation interne à l'espace Parcours.
   Les valeurs sont dynamiques ; les seuils viennent de la configuration officielle. */
(function (PV) {
  'use strict';
  const { h, icon, clamp, plural } = PV.util;
  const { toast } = PV.ui;

  const DAY = 86400000;

  function tribeAt(i) { return PV.tribes.TRIBES[clamp(i, 0, 11)]; }

  // Série vectorielle dorée (douze emblèmes SVG, fond transparent).
  function emblem(name, size, cls) {
    return h('span', { class: 'ph-emblem-img ' + (cls || ''), style: { width: (size || 30) + 'px', height: (size || 30) + 'px' } },
      h('img', { src: 'assets/img/parcours/emblem_' + name + '.svg', alt: '', loading: 'lazy' }));
  }
  function heroEmblem(name) {
    return h('span', { class: 'ph-hex-img' },
      h('img', { src: 'assets/img/parcours/emblem_' + name + '.svg', alt: '' }));
  }

  const track = 'motsref';

  /** Progression dans l'intervalle propre à la tribu (pas sur le total). */
  function progressOf(st, idx) {
    const t = tribeAt(idx);
    const span = Math.max(1, t.end - t.entry);
    return {
      pct: clamp(Math.round(((st.balance - t.entry) / span) * 100), 0, 100),
      missing: Math.max(0, t.end - st.balance),
      end: t.end,
      start: t.entry
    };
  }

  function render() {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    const st = PV.store.tribesState(track);
    const idx = PV.tribes.tribeForBalance(st.balance);
    const tribe = tribeAt(idx);
    const next = idx < 11 ? tribeAt(idx + 1) : null;
    const prog = progressOf(st, idx);

    const dock = h('div', { class:'journey-dock' },
      h('button', { class:'journey-play', type:'button', onclick:depart }, icon('play'), 'Continuer'));
    view.appendChild(h('div', { class: 'parcours-scene' },
      h('header', { class: 'journey-heading' },
        h('button', { class: 'journey-back', type: 'button', 'aria-label': 'Retour',
          onclick: () => PV.router.back('/defi') }, icon('chevron', 'flip')),
        h('img', { class:'pv-compact-logo', src:'assets/branding/logo.webp', alt:'Pro Versets+' }),
        h('h1', null, 'Parcours'),
        h('button', { class:'journey-back journey-settings', type:'button', 'aria-label':'Réglages du jeu',
          onclick:() => PV.play.settings('parcours') }, icon('settings'))),
      heroCard(st, tribe, idx, prog, next),
      h('div', { class: 'journey-map-area' },
        mapPanel(idx),
        h('div', { class: 'journey-side' },
          journeyCard('target', 'Ma prochaine étape',
            next ? 'Atteindre ' + prog.end + ' étoiles' : 'Dernière tribu', openJourneyStep),
          journeyCard('book', 'Mon activité', 'Mots & référence', activityOverview),
          journeyCard('trophy', 'Mes récompenses', 'Collection des douze tribus', rewardsModal))),
      h('div', { class: 'journey-start' },
        h('div', { class:'journey-extra' },
          h('button', { class: 'journey-guide-btn', type: 'button', onclick: starsHelpModal }, icon('info'), 'Comprendre mon parcours'),
          h('button', { class: 'journey-guide-btn', type: 'button', onclick: evolutionModal }, icon('chart'), 'Mon Évolution'))),
      dock));
    let last = Math.max(0, view.scrollTop);
    let showAgain;
    view.onscroll = () => {
      const next = Math.max(0,view.scrollTop);
      if (next === last) return;
      const ascending = next < last && next > 0 && !dock.contains(document.activeElement);
      dock.classList.toggle('is-tucked',ascending);
      last = next;
      clearTimeout(showAgain);
      if (ascending) showAgain = setTimeout(() => dock.classList.remove('is-tucked'),200);
    };
  }

  function depart(event) {
    const button=event.currentTarget;
    if (button.disabled) return;
    const page=button.closest('.parcours-scene');
    button.disabled=true;
    const launch=()=>{
      if(page.isConnected && !chooseGame()) {
        page.classList.remove('pv-departing');
        button.disabled=false;
      }
    };
    if (PV.ui.motionReduced()) launch();
    else {
      page.classList.add('pv-departing');
      setTimeout(launch,220);
    }
  }

  function openJourneyStep() {
    const idx = PV.tribes.tribeForBalance(PV.store.tribesState(track).balance);
    if (idx < PV.tribes.TRIBES.length - 1) nextStepModal();
    else tribeDetail(idx);
  }

  function heroCard(st, tribe, idx, prog, next) {
    const banner = idx === 0
      ? h('img', { class: 'journey-flag', alt: '', src: 'assets/img/parcours/banniere-ruben.webp' })
      : h('span', { class: 'journey-flag journey-flag-fallback' }, heroEmblem(tribe.emblem));
    return h('section', { class: 'journey-hero', 'aria-label': 'Tribu actuelle' },
      h('div', { class: 'journey-tribe' }, banner,
        h('div', { class: 'journey-title' },
          h('h2', null, 'Tribu de', h('strong', null, tribe.name)),
          h('div', { class: 'journey-tags' },
            h('button', { class: 'journey-level', type: 'button', onclick: () => tribeDetail(idx) }, 'Niveau ' + (idx + 1) + ' / 12'),
            h('span', { class: 'journey-rank' }, tribe.meaning)))),
      h('div', { class: 'journey-meter' },
        h('div', { class: 'row-between' },
          h('span', { class: 'journey-stars' }, icon('star'), st.balance + ' ' + plural(st.balance, 'étoile', 'étoiles')),
          h('strong', null, st.balance + ' / ' + prog.end)),
        h('div', { class: 'journey-bar', role: 'progressbar', 'aria-label': 'Progression dans la tribu',
          'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': prog.pct },
          h('i', { style: { width: prog.pct + '%' } })),
        h('p', null, next
          ? ['Encore ' + prog.missing + ' ' + plural(prog.missing, 'étoile', 'étoiles') + ' pour débloquer ', h('b', null, next.name)]
          : 'Dernière tribu du parcours')),
      h('div', { class: 'journey-track' }, icon('book'), 'Mots & référence'));
  }

  function openTribe(index) {
    tribeDetail(index);
  }

  function mapPanel(idx) {
    const tribes = PV.tribes.TRIBES;
    const first = clamp(idx - 2, 0, tribes.length - 7);
    const points = [39,23,27,41,53,62,72];
    const stops = tribes.slice(first, first + 7).map((tribe, row) => {
      const index = first + row;
      return h('button', { class: 'journey-stop', type: 'button',
        'aria-current': index === idx ? 'step' : null,
        'aria-label': (index + 1) + ' · ' + tribe.name,
        style: { '--step-x': points[row] + '%', '--step-y': (row * 12 + 7) + '%' },
        onclick: () => openTribe(index) },
        h('span', { class: 'journey-pin' }, h('b', null, String(index + 1))),
        h('span', { class: 'journey-stop-label' }, tribe.name));
    });
    return h('div', { class: 'ph-map journey-map', 'aria-label': 'Route des douze tribus' },
      h('div', { class: 'journey-path' }, stops),
      h('button', { class: 'journey-all', type: 'button', onclick: () =>
        PV.ui.actionSheet('Les douze tribus', tribes.map((tribe, index) => [
          'route', (index + 1) + ' · ' + tribe.name, () => openTribe(index),
          index === idx ? 'Tribu actuelle' : index > idx ? 'À débloquer' : ''
        ])) }, 'Toute la route', icon('chevron')));
  }

  function journeyCard(glyph, label, caption, run) {
    return h('button', { class: 'journey-card', type: 'button', 'aria-haspopup': 'dialog', onclick: run },
      h('span', { class: 'journey-card-icon' }, icon(glyph)),
      h('strong', null, label), h('span', { class: 'journey-card-arrow' }, icon('chevron')),
      h('small', null, caption));
  }

  function activityOverview() {
    PV.ui.actionSheet('Mon activité', [
      ['play', 'Historique des parties', () => activityModal('jeux')],
      ['calendar', 'Séances de cette tribu', () => activityModal('seances')],
      ['target', 'Évolution de la réussite', () => activityModal('reussite')]
    ]);
  }

  /* ---------- Données d'activité ---------- */
  function tribeSince(st, idx) {
    const hist = (st.history || []).filter((e) => e.tribeIndex === idx).sort((a, b) => a.at - b.at);
    return hist.length ? hist[hist.length - 1].at : Date.now() - 30 * DAY;
  }

  /* ---------- Modales ---------- */
  function tribeDetail(i) { PV.router.go('/parcours/tribu/' + (i+1)); }

  function lockedModal(i) { tribeDetail(i); }

  function nextStepModal() {
    const tk = track;
    const st = PV.store.tribesState(tk);
    const idx = PV.tribes.tribeForBalance(st.balance);
    const next = idx < 11 ? tribeAt(idx + 1) : null;
    if (!next) {
      PV.modal.open({
        title: 'Maîtrise',
        period: 'Parcours terminé',
        body: h('p', { class: 'explain' }, 'Vous avez atteint Juda. Continuez à jouer pour entretenir vos connaissances et améliorer vos records.'),
        footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
      });
      return;
    }
    const missing = Math.max(0, next.entry - st.balance);
    PV.modal.open({
      title: 'Comment débloquer cette tribu ?',
      period: 'Tribu de ' + next.name,
      body: h('div', { class: 'ph-sheet' },
        h('div', { class: 'ph-sheet-stats' },
          PV.ui.statChip('Seuil', String(next.entry)),
          PV.ui.statChip('Votre solde', String(st.balance)),
          PV.ui.statChip('Manque', String(missing))),
        h('p', { class: 'explain', style: { marginTop: '10px' } },
          'Les étoiles gagnées s’ajoutent à votre total dans cette voie.')),
      footer: [
        h('button', { class: 'btn btn-quiet', onclick: () => PV.modal.closeAll() }, 'Plus tard'),
        h('button', { class: 'btn btn-primary', onclick: () => { PV.modal.closeAll(); chooseGame(); } }, 'Continuer mon parcours')
      ]
    });
  }

  function activityModal(kind) {
    const tk = track;
    const st = PV.store.tribesState(tk);
    const idx = PV.tribes.tribeForBalance(st.balance);
    const since = tribeSince(st, idx);
    const sessions = PV.store.sessions.filter((s) => s.tribe === idx && s.track === tk);
    const activities = PV.store.activities.filter((a) => a.at >= since && ['apprentissage','entrainement'].includes(a.kind));
    const attempts = PV.store.attempts.filter((a) => a.tribe === idx && a.track === tk && !a.legacy);
    const title = kind === 'jeux' ? 'Historique des parties' : kind === 'seances' ? 'Séances de cette tribu' : 'Évolution de la réussite';
    const body = kind === 'jeux'
      ? (sessions.length ? h('div', { class: 'list' }, sessions.slice(-12).reverse().map((s) => h('div', { class: 'row', style: { cursor: 'default' } },
          h('span', { class: 'grow' }, h('span', { class: 'title', style: { display: 'block' } }, `${s.mode || 'Partie'} · Niveau ${idx + 1} / 12`),
            h('span', { class: 'sub', style: { display: 'block' } }, PV.util.fmtDate(s.at))),
          h('span', { class: 'badge plain' }, String(s.questions ? s.questions.length : 0) + ' q')))) : emptyState('Aucune partie sur cette tribu.'))
      : kind === 'seances'
        ? (activities.length ? h('div', { class: 'list' }, activities.slice(-12).reverse().map((a) => h('div', { class: 'row', style: { cursor: 'default' } },
            h('span', { class: 'grow' }, h('span', { class: 'title', style: { display: 'block' } }, a.kind || 'séance'),
              h('span', { class: 'sub', style: { display: 'block' } }, PV.util.fmtDate(a.at))),
            h('span', { class: 'badge plain' }, (a.durationMs ? Math.round(a.durationMs / 60000) : 0) + ' min')))) : emptyState('Aucune séance sur cette tribu.'))
        : h('div', null,
            h('div', { class: 'split-kpi' },
              PV.ui.statChip('Réponses évaluées', String(attempts.length)),
              PV.ui.statChip('Réussite', attempts.length ? Math.round(attempts.reduce((n, a) => n + a.score, 0) / (attempts.length * 10) * 100) + ' %' : '—')),
            h('p', { class: 'tiny dim', style: { marginTop: '8px' } }, 'Calcul sur les réponses évaluées, sans confondre avec les étoiles.'));
    PV.modal.open({
      title,
      period: 'Tribu de ' + tribeAt(idx).name,
      body,
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  function emptyState(text) {
    return h('p', { class: 'explain tc', style: { padding: '18px 0' } }, text);
  }

  function rewardsModal() { PV.router.go('/parcours/collection'); }

  function starsHelpModal() { PV.router.go('/parcours/guide'); }

  function discover(i) {
    const weights = PV.sessionEngine.matrixWeights(i);
    const kinds = ['mots', 'blocs'];
    const pool = PV.store.allPassages().filter((p) => weights?.[p.level - 1] > 0 &&
      kinds.some((kind) => PV.sessionEngine.isEligible(p, kind))).slice(0, 6);
    PV.modal.open({
      title: 'Versets de ce palier',
      period: `Niveau ${i + 1} / 12 · Tribu de ${tribeAt(i).name}`,
      body: h('div', { class: 'list' },
        pool.length ? pool.map((p) => h('button', {
          class: 'row', style: { padding: '10px 2px' },
          onclick: () => { PV.modal.closeAll(); PV.router.go('/avancer/passage/' + p.id); }
        },
          h('span', { class: 'grow' },
            h('span', { class: 'title', style: { display: 'block' } }, p.ref),
            h('span', { class: 'sub', style: { display: 'block' } }, p.book + ' · niveau ' + p.level)),
          h('span', { class: 'chev', html: icon('chevron') }))) : h('p', null, 'Aucun passage jouable à ce niveau pour cette voie.')),
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  function chooseGame() {
    return PV.gameSetup.startParcours();
  }

  function evolutionModal() { PV.router.go('/parcours/evolution'); }

  PV.screens = PV.screens || {};
  PV.screens.parcours = render;
  PV.parcoursModals = { tribeDetail, lockedModal, starsHelpModal, rewardsModal, evolutionModal, helpModal: starsHelpModal, chooseGame, activityOverview, discover };
})(window.PV = window.PV || {});

