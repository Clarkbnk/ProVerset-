/* PRO VERSETS+ — engagements : compatibilité des engagements existants */
(function (PV) {
  'use strict';
  const { h, icon, fmtDate, fmtDateShort, plural, query, addDays } = PV.util;
  const { toast, badge, empty } = PV.ui;

  function renderWizard() {
    PV.screens.avancer();
    PV.biblePrograms.edit(null,{kind:'memorize',target:10,afterSave:()=>PV.router.go('/avancer',{replace:true})});
  }

  /* ---------- Suivi d'un engagement ---------- */
  function renderDetail(ctx) {
    const eng = PV.store.engagementById(ctx.params.id);
    const isPlan = PV.router.path.endsWith('/plan');
    if (isPlan || !eng) PV.app.renderHeader({});
    else PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    if (!eng) {
      view.appendChild(empty({ icon: 'target', title: 'Engagement introuvable', text: 'Il a peut-être été clôturé.', action: { label: 'Retour', onClick: () => PV.router.go('/avancer') } }));
      return;
    }
    const prog = PV.analytics.engagementProgress(eng);
    const items = studyItems(eng);
    const learn = () => PV.router.go('/avancer/apprendre?engagement=' + eng.id);
    const expired = eng.end < PV.util.startOfDay(Date.now());
    const deadline = expired ? 'Échéance dépassée'
      : prog.remainingDays ? prog.remainingDays + ' ' + plural(prog.remainingDays, 'jour restant', 'jours restants') : 'Dernier jour';
    const expected = Math.floor(prog.target * prog.elapsedDays / prog.totalDays);
    const rhythm = prog.mastered >= prog.target ? 'Objectif atteint'
      : expired ? 'Engagement arrivé à échéance'
      : prog.mastered >= expected ? 'Tu es dans le rythme' : 'Reprendre l’apprentissage';
    const summary = isPlan ? h('section', { class: 'panel gold-edge study-summary' },
      PV.ui.ring(prog.pct, prog.pct + '%'),
      h('div', null, h('strong', null, prog.mastered + ' / ' + prog.target),
        h('div', null, 'Passages maîtrisés'), h('span', { class: 'study-deadline' }, icon('calendar'), deadline))
    ) : h('section', { class: 'study-summary goal-visual', 'aria-label': 'Progression de l’engagement' },
      h('div', { class: 'goal-meter', style: { '--goal-progress': prog.pct + '%' },
        role: 'progressbar', 'aria-label': 'Passages maîtrisés', 'aria-valuemin': 0,
        'aria-valuemax': prog.target, 'aria-valuenow': Math.min(prog.target, prog.mastered) },
        h('strong', null, String(prog.mastered), h('small', null, ' / ' + prog.target)),
        h('span', null, 'Passages maîtrisés'), icon('book')),
      h('div', { class: 'goal-side' },
        h('div', { class: 'goal-tile' }, icon('calendar'), h('span', null, deadline)),
        h('div', { class: 'goal-tile' }, icon('chart'), h('span', null, rhythm))));
    const stats = h('div', { class: 'study-stats' },
      ...[['check', 'Acquis'], ['refresh', 'En pratique'], ['clock', 'À renforcer']].map(([symbol, label]) =>
        h('div', { class: 'panel' }, h('span', { html: icon(symbol) }),
          h('strong', null, String(items.filter((item) => item.label === label).length)), h('small', null, label)))
    );
    const wrap = h('div', { class: 'study-page' + (isPlan ? '' : ' goal-page') },
      isPlan ? h('button', { class: 'btn btn-quiet', onclick: () => PV.router.go('/avancer/engagement/' + eng.id) },
        icon('arrowRight', 'flip'), 'Engagement') : h('div', { class: 'goal-header' },
        h('button', { class: 'orb-btn', 'aria-label': 'Retour à Avancer', onclick: () => PV.router.go('/avancer') }, icon('chevron', 'flip')),
        PV.ui.lockup({ small: true }),
        h('button', { class: 'orb-btn', 'aria-label': 'Options de l’engagement', 'aria-haspopup': 'dialog',
          onclick: () => engagementOptions(eng) }, '•••')),
      h('header', { class: isPlan ? 'study-banner study-banner-wide' : 'goal-title' },
        h('h1', null, icon(isPlan ? 'book' : 'target'), isPlan ? 'Mon parcours' : 'Mon engagement'),
        h('p', null, isPlan ? 'Mon parcours d’apprentissage' : 'Maîtriser ' + prog.target + ' passages en ' + prog.totalDays + ' ' + plural(prog.totalDays,'jour','jours'))),
      summary, stats,
      isPlan ? h('section', { class: 'panel study-list' },
        h('h2', null, 'Mes versets (' + items.length + ')'),
        ...items.map(({ passage, label, status }) =>
          h('button', { class: 'row study-row ' + status, onclick: () => PV.router.go('/avancer/apprendre?engagement=' + eng.id + '&passage=' + passage.id) },
            h('span', { class: 'grow' }, h('strong', null, passage.ref), h('small', null, passage.text)),
            h('span', { class: 'study-status' }, label), h('span', { html: icon('chevron') })))
      ) : null,
      h('div', { class: 'study-actions' },
        h('button', { class: 'btn btn-primary', onclick: learn }, icon('play'), isPlan ? 'Continuer mon apprentissage' : 'Continuer'),
        !isPlan ? h('button', { class: 'btn btn-ghost', onclick: () => PV.router.go('/defi/modes?engagement=' + eng.id) }, icon('target'), 'Évaluer cet engagement') : null),
      !isPlan ? h('button', { class: 'btn btn-quiet goal-verses', onclick: () => PV.router.go('/avancer/engagement/' + eng.id + '/plan') },
        icon('book'), 'Mes versets') : null
    );
    view.appendChild(wrap);
  }

  function engagementOptions(eng) {
    const actions = [
      ['book', 'Mes versets', () => PV.router.go('/avancer/engagement/' + eng.id + '/plan')],
      ['chart', 'Rapport', () => rapport(eng)]
    ];
    if (eng.status === 'actif') actions.push(['check', 'Clôturer', async () => {
      const ok = await PV.modal.confirm({ title: 'Clôturer l’engagement ?',
        text: 'Les tentatives et la maîtrise déjà acquises sont conservées.', confirmLabel: 'Clôturer' });
      if (ok) { PV.store.closeEngagement(eng.id); toast('Engagement clôturé.'); PV.router.go('/avancer'); }
    }]);
    PV.ui.actionSheet('Options de l’engagement', actions);
  }

  function studyItems(eng) {
    const due = new Set(PV.store.dueReviews().map((p) => p.id));
    return eng.passageIds.map((id) => PV.store.getPassage(id)).filter(Boolean).map((passage) => {
      if (PV.mastery.isMastered(passage.id)) return { passage, label: 'Acquis', status: 'acquired' };
      if (due.has(passage.id) || PV.store.attemptsFor(passage.id).length) {
        return { passage, label: 'À renforcer', status: 'review' };
      }
      const started = PV.store.activities.some((activity) => activity.passageId === passage.id);
      return { passage, label: started ? 'En pratique' : 'À découvrir', status: 'practice' };
    });
  }

  function renderLearn() {
    PV.app.renderHeader({});
    const view = document.getElementById('view');
    PV.util.clear(view);
    const params = query();
    const eng = PV.store.engagementById(params.engagement);
    const selected = PV.store.getPassage(params.passage);
    const items = eng ? studyItems(eng) : [];
    const passages = eng ? items.map((item) => item.passage) : selected ? [selected] : [];
    if (!passages.length) {
      view.appendChild(empty({ icon: 'book', title: 'Choisissez un passage', action: {
        label: 'Explorer', onClick: () => PV.router.go('/avancer/recherche')
      } }));
      return;
    }
    const requested = passages.findIndex((p) => p.id === params.passage);
    const nextStudy = items.findIndex((item) => item.status !== 'acquired');
    let index = requested >= 0 ? requested : Math.max(0, nextStudy);
    const surface = h('div', { class: 'study-page learning-screen' });
    view.appendChild(surface);
    const draw = (focusTarget) => {
      PV.util.clear(surface);
      const passage = passages[index];
      const progress = eng && PV.analytics.engagementProgress(eng);
      const move = (step, key) => {
        PV.voice.stopSpeaking();
        index = (index + step + passages.length) % passages.length;
        draw(key);
      };
      surface.append(
        h('button', { class: 'btn btn-quiet', onclick: () => {
          PV.voice.stopSpeaking();
          PV.router.back(eng ? '/avancer/engagement/' + eng.id : '/avancer');
        } }, icon('arrowRight', 'flip'), 'Retour'),
        h('header', { class: 'study-banner' }, h('h1', null, icon('book'), 'Apprendre')),
        progress ? h('button', { class: 'panel study-progress', onclick: () => {
          PV.voice.stopSpeaking();
          PV.router.go('/avancer/engagement/' + eng.id);
        } },
          h('span', null, icon('target'), 'Mon engagement'), h('strong', null, progress.mastered + ' / ' + progress.target),
          h('span', { class: 'bar' }, h('span', { style: { width: progress.pct + '%' } }))) : null,
        h('section', { class: 'study-verse', 'aria-live': 'polite' },
          h('h2', null, passage.ref),
          h('blockquote', null, PV.ui.passageText(passage)),
          h('small', null, !passage.translation || String(passage.translation).toLowerCase() === 'ls1910' ? 'Louis Segond 1910' : passage.translation),
          passages.length > 1 ? h('div', { class: 'study-paging' },
            h('button', { class: 'orb-btn', id: 'study-prev', 'aria-label': 'Verset précédent', onclick: () => move(-1, 'study-prev') }, '‹'),
            h('span', null, (index + 1) + ' / ' + passages.length),
            h('button', { class: 'orb-btn', id: 'study-next', 'aria-label': 'Verset suivant', onclick: () => move(1, 'study-next') }, '›')) : null),
        PV.ui.learningActions(h('button', { class:'btn btn-primary', onclick:() => {
          PV.voice.stopSpeaking();
          PV.screens.seanceStart([passage.id]);
        } }, icon('play'), 'M’entraîner'), [
          { label:'Écouter l’extrait', icon:'volume', run:() => PV.voice.speak(PV.ui.passageText(passage)) },
          { label:'Voir le passage source', icon:'book', run:() => PV.ui.sourceSheet(passage) },
          ...passage.modes?.dictee ? [{ label:'Vérifier sans aide', icon:'mic', run:() => PV.play.startLearningRecall(passage) }] : []
        ])
      );
      if (focusTarget) document.getElementById(focusTarget)?.focus();
    };
    draw();
  }

  function rapport(eng) {
    const prog = PV.analytics.engagementProgress(eng);
    const range = { from: eng.start, to: Math.min(Date.now(), eng.end), prevFrom: eng.start, prevTo: eng.start };
    const attempts = PV.store.attempts.filter((a) => eng.passageIds.includes(a.passageId) && a.source === 'engagement');
    const avg = attempts.length ? Math.round((PV.util.sum(attempts, (a) => a.score) / attempts.length) * 10) / 10 : null;
    const mastered = prog.mastered;

    PV.modal.open({
      title: 'Rapport d’engagement',
      period: `${fmtDate(eng.start)} → ${fmtDate(eng.end)}`,
      body: h('div', null,
        h('div', { class: 'split-kpi', style: { marginTop: '2px' } },
          PV.ui.statChip('Maîtrisés', `${mastered} / ${prog.target}`),
          PV.ui.statChip('Note moyenne', avg === null ? '—' : `${avg}/10`)
        ),
        h('p', { class: 'explain', style: { marginTop: '12px' } },
          `${attempts.length} ${plural(attempts.length, 'évaluation notée', 'évaluations notées')} depuis Défi sur les passages de cet engagement.`),
        h('div', { class: 'section-label' }, 'Passages restants'),
        h('div', { class: 'list' }, prog.untouched + prog.weak
          ? eng.passageIds
              .filter((id) => !PV.mastery.isMastered(id))
              .map((id) => PV.store.getPassage(id)).filter(Boolean)
              .slice(0, 10)
              .map((p) => PV.ui.passageRow(p, { onClick: () => { PV.modal.closeAll(); PV.router.go('/avancer/passage/' + p.id); } }))
          : [h('p', { class: 'explain' }, 'Tous les passages de l’engagement sont maîtrisés.')]),
        h('p', { class: 'formula' }, 'La maîtrise n’est acquise que par des évaluations notées espacées, jamais par l’entraînement libre.')
      ),
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  PV.screens = PV.screens || {};
  PV.screens.engagementWizard = renderWizard;
  PV.screens.engagementDetail = renderDetail;
  PV.screens.apprendre = renderLearn;
  PV.screens.engagement = { rapport };
})(window.PV = window.PV || {});

