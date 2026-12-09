/* PRO VERSETS+ — engagements : assistant en quatre étapes et suivi */
(function (PV) {
  'use strict';
  const { h, icon, fmtDate, fmtDateShort, plural, query, addDays } = PV.util;
  const { toast, badge, empty } = PV.ui;

  const wizard = {
    step: 1,
    target: 10,
    custom: '',
    category: 'toutes',
    passageIds: [],
    days: 21,
    customEnd: null
  };

  function resetWizard() {
    Object.assign(wizard, { step: 1, target: 10, custom: '', category: 'toutes', passageIds: [], days: 21, customEnd: null });
  }

  function poolForWizard() {
    const all = PV.store.allPassages().slice().sort((a, b) => a.rank - b.rank);
    if (wizard.category === 'toutes') return all;
    return all.filter((p) => p.category === wizard.category);
  }

  function preselectionFor(target) {
    return poolForWizard().slice(0, target).map((p) => p.id);
  }

  function endDate() {
    if (wizard.days === 'custom' && wizard.customEnd) return new Date(wizard.customEnd + 'T23:59:59').getTime();
    return addDays(PV.util.startOfDay(Date.now()), wizard.days);
  }

  /* ---------- Assistant ---------- */
  function renderWizard(ctx) {
    if (followOpenEngagement()) return;
    PV.app.renderHeader({});
    const view = document.getElementById('view');
    PV.util.clear(view);
    const params = query();

    const addId = params.add;
    if (addId && wizard.passageIds.length === 0) {
      wizard.passageIds = [addId];
      wizard.step = 3;
      wizard.target = 1;
    }

    const wrap = h('div', null,
      h('div', { class: 'row-between', style: { marginBottom: '10px' } },
        h('button', { class: 'btn btn-quiet', onclick: backStep }, icon('arrowRight', 'flip'), 'Retour'),
        h('span', { class: 'tiny dim' }, `Étape ${wizard.step} / 4`)
      ),
      h('div', { class: 'steps-head' }, [1, 2, 3, 4].map((i) => h('span', { class: 'seg' + (i <= wizard.step ? ' on' : '') })))
    );

    wrap.appendChild(stepBody());
    view.appendChild(wrap);
  }

  function followOpenEngagement() {
    const engagement = PV.store.engagementToFollow();
    if (!engagement) return false;
    resetWizard();
    PV.router.go('/avancer/engagement/' + engagement.id, { replace: true });
    return true;
  }

  function backStep() {
    if (wizard.step > 1) { wizard.step--; renderWizard(); }
    else PV.router.back('/avancer');
  }

  function nextStep() {
    if (wizard.step === 1) {
      const n = wizard.target;
      if (!n || n < 1) { toast('Choisissez un objectif.'); return; }
      if (!wizard.passageIds.length) wizard.passageIds = preselectionFor(n);
      wizard.passageIds = wizard.passageIds.slice(0, n);
    }
    if (wizard.step === 4) { createEngagement(); return; }
    wizard.step++;
    renderWizard();
  }

  function stepBody() {
    if (wizard.step === 1) return stepQuantity();
    if (wizard.step === 2) return stepSelection();
    if (wizard.step === 3) return stepDates();
    return stepConfirm();
  }

  function stepQuantity() {
    const choices = [5, 10, 20, 30];
    const box = h('div', { class: 'wizard-step' },
      h('h1', { style: { fontSize: 'var(--fs-xl)', marginBottom: '6px' } }, 'Combien de passages ?'),
      h('p', { class: 'explain' }, 'Un objectif réaliste vaut mieux qu’un objectif ambitieux abandonné.'),
      h('div', { class: 'choice-grid', style: { gridTemplateColumns: 'repeat(4, 1fr)' } },
        choices.map((n) => h('button', {
          class: 'choice', type: 'button', 'aria-pressed': wizard.target === n && wizard.custom === '' ? 'true' : 'false',
          onclick: () => { wizard.target = n; wizard.custom = ''; wizard.passageIds = []; renderWizard(); }
        }, h('div', { class: 'n' }, String(n)), h('div', { class: 'k' }, 'passages')))
      )
    );

    const customInput = h('input', {
      class: 'input', type: 'number', min: '1', max: '200', inputmode: 'numeric',
      placeholder: 'Nombre personnalisé',
      value: wizard.custom,
      oninput: (e) => {
        wizard.custom = e.target.value;
        const v = parseInt(e.target.value, 10);
        if (v > 0) { wizard.target = Math.min(200, v); wizard.passageIds = []; }
      },
      onchange: () => renderWizard()
    });
    box.appendChild(h('label', { class: 'field' }, h('span', null, 'Ou un nombre personnalisé'), customInput));

    box.appendChild(h('button', {
      class: 'btn btn-primary btn-block', style: { marginTop: '20px' },
      onclick: nextStep
    }, 'Continuer', icon('arrowRight')));
    return box;
  }

  function stepSelection() {
    const pool = poolForWizard();
    const chosen = wizard.passageIds.length;
    const box = h('div', { class: 'wizard-step' },
      h('h1', { style: { fontSize: 'var(--fs-xl)', marginBottom: '6px' } }, 'Quels passages ?'),
      h('p', { class: 'explain' }, 'Choisissez une catégorie, puis ajustez la sélection si besoin.')
    );

    const chips = h('div', { class: 'chips', style: { marginTop: '12px' } },
      h('button', {
        class: 'chip', 'aria-pressed': wizard.category === 'toutes' ? 'true' : 'false',
        onclick: () => { wizard.category = 'toutes'; wizard.passageIds = preselectionFor(wizard.target); renderWizard(); }
      }, 'Toutes'),
      PV.CATEGORIES.map((c) => h('button', {
        class: 'chip', 'aria-pressed': wizard.category === c ? 'true' : 'false',
        onclick: () => { wizard.category = c; wizard.passageIds = preselectionFor(wizard.target); renderWizard(); }
      }, c))
    );
    box.appendChild(chips);

    box.appendChild(h('div', { class: 'row-between', style: { marginTop: '16px' } },
      h('span', { class: 'tiny dim' }, `${chosen} passage(s) sélectionné(s) sur ${wizard.target}`),
      h('button', {
        class: 'btn btn-quiet btn-sm',
        onclick: () => { wizard.passageIds = preselectionFor(wizard.target); renderWizard(); }
      }, 'Sélection auto')
    ));

    const list = h('div', { class: 'list', style: { marginTop: '4px', maxHeight: '260px', overflowY: 'auto' } });
    for (const p of pool.slice(0, 40)) {
      const checked = wizard.passageIds.includes(p.id);
      list.appendChild(h('label', { class: 'check-row' },
        h('input', {
          type: 'checkbox', checked: checked,
          onchange: (e) => {
            if (e.target.checked) {
              if (wizard.passageIds.length >= wizard.target) { toast(`Objectif de ${wizard.target} atteint.`); e.target.checked = false; return; }
              wizard.passageIds.push(p.id);
            } else {
              wizard.passageIds = wizard.passageIds.filter((id) => id !== p.id);
            }
            renderWizard();
          }
        }),
        h('span', { class: 'grow' }, h('span', { class: 'ref', style: { display: 'block', fontSize: 'var(--fs-sm)' } }, p.ref),
          h('span', { class: 'sub', style: { display: 'block' } }, p.category)),
        h('span', { class: 'tiny dim' }, p.difficulty === 1 ? 'Facile' : p.difficulty === 2 ? 'Moyen' : 'Pro')
      ));
    }
    box.appendChild(list);

    box.appendChild(h('button', {
      class: 'btn btn-primary btn-block', style: { marginTop: '16px' },
      disabled: wizard.passageIds.length === 0,
      onclick: nextStep
    }, `Continuer avec ${wizard.passageIds.length} passage(s)`, icon('arrowRight')));
    return box;
  }

  function stepDates() {
    const durations = [7, 14, 21, 30];
    const box = h('div', { class: 'wizard-step' },
      h('h1', { style: { fontSize: 'var(--fs-xl)', marginBottom: '6px' } }, 'Sur quelle durée ?'),
      h('p', { class: 'explain' }, 'La maîtrise demande des réussites espacées : prévoyez au moins trois semaines.'),
      h('div', { class: 'choice-grid', style: { gridTemplateColumns: 'repeat(4, 1fr)' } },
        durations.map((d) => h('button', {
          class: 'choice', type: 'button', 'aria-pressed': wizard.days === d ? 'true' : 'false',
          onclick: () => { wizard.days = d; wizard.customEnd = null; renderWizard(); }
        }, h('div', { class: 'n' }, String(d)), h('div', { class: 'k' }, 'jours')))
      ),
      h('label', { class: 'field' }, h('span', null, 'Ou une date de fin'),
        h('input', {
          class: 'input', type: 'date', value: wizard.customEnd || '',
          min: new Date().toISOString().slice(0, 10),
          onchange: (e) => { wizard.customEnd = e.target.value; wizard.days = 'custom'; renderWizard(); }
        })
      ),
      h('div', { class: 'formula' },
        h('strong', null, 'Récapitulatif : '),
        `${wizard.passageIds.length} passages · du ${fmtDate(Date.now())} au ${fmtDate(endDate())}`,
        h('br'),
        h('span', { class: 'dim' }, 'L’entraînement reste sans note ; l’évaluation notée se lance depuis Défi.')
      ),
      h('button', { class: 'btn btn-primary btn-block', style: { marginTop: '18px' }, onclick: nextStep }, 'Continuer', icon('arrowRight'))
    );
    return box;
  }

  function stepConfirm() {
    const ids = wizard.passageIds;
    const passages = ids.map((id) => PV.store.getPassage(id)).filter(Boolean);
    const box = h('div', { class: 'wizard-step' },
      h('h1', { style: { fontSize: 'var(--fs-xl)', marginBottom: '6px' } }, 'Confirmer l’engagement'),
      h('div', { class: 'panel flat', style: { marginTop: '12px', padding: '16px' } },
        h('div', { class: 'split-kpi', style: { marginTop: '0' } },
          PV.ui.statChip('Objectif', `${ids.length}`),
          PV.ui.statChip('Échéance', fmtDateShort(endDate()))
        ),
        h('p', { class: 'explain', style: { marginTop: '10px' } },
          `Du ${fmtDate(Date.now())} au ${fmtDate(endDate())} · ${PV.analytics.rangeFor('mois').tz}`)
      ),
      h('div', { class: 'section-label' }, 'Passages'),
      h('div', { class: 'list' }, passages.slice(0, 8).map((p) =>
        h('div', { class: 'row', style: { cursor: 'default' } },
          h('span', { class: 'grow' }, h('span', { class: 'ref', style: { display: 'block' } }, p.ref),
            h('span', { class: 'sub', style: { display: 'block' } }, p.category))
        )
      )),
      passages.length > 8 ? h('p', { class: 'tiny dim', style: { padding: '8px 4px' } }, `+ ${passages.length - 8} autres passages`) : null,
      h('button', { class: 'btn btn-primary btn-block', style: { marginTop: '18px' }, onclick: createEngagement }, icon('check'), 'Créer mon engagement'),
      h('p', { class: 'tiny dim tc', style: { marginTop: '8px' } }, 'Vous pourrez ajuster ou clôturer cet engagement à tout moment.')
    );
    return box;
  }

  function createEngagement() {
    if (followOpenEngagement()) return;
    const ids = wizard.passageIds.slice();
    if (!ids.length) { toast('Sélectionnez au moins un passage.'); return; }
    const eng = PV.store.addEngagement({
      target: ids.length,
      passageIds: ids,
      start: PV.util.startOfDay(Date.now()),
      end: endDate(),
      title: `Maîtriser ${ids.length} passages`
    });
    resetWizard();
    toast('Engagement créé.');
    PV.router.go('/avancer/engagement/' + eng.id);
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
        h('p', null, isPlan ? 'Mon parcours d’apprentissage' : 'Maîtriser ' + prog.target + ' passages en ' + prog.totalDays + ' jours')),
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
        !isPlan ? h('button', { class: 'btn btn-ghost', onclick: () => PV.router.go('/defi/modes?engagement=' + eng.id) }, icon('target'), 'Me tester') : null),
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
  PV.screens.engagement = { rapport, resetWizard, wizard };
})(window.PV = window.PV || {});

