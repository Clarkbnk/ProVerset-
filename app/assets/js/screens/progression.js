/* PRO VERSETS+ — Progression : trois blocs, courbes datées, analyse au clic */
(function (PV) {
  'use strict';
  const { h, icon, fmtDate, fmtDateShort, fmtDuration, plural, query, sum } = PV.util;
  const { badge, empty } = PV.ui;

  const viewState = { period: 'mois', custom: null };

  function periodSelector() {
    return h('div', { class: 'segmented', role: 'group', 'aria-label': 'Filtre temporel' },
      PV.analytics.PERIODS.map((p) => h('button', {
        type: 'button',
        'aria-pressed': viewState.period === p.id ? 'true' : 'false',
        onclick: () => {
          if (p.id === 'periode') { customRangeDialog(); return; }
          viewState.period = p.id;
          PV.router.render();
          document.querySelector('.segmented [aria-pressed="true"]')?.focus({ preventScroll: true });
        }
      }, p.label))
    );
  }

  function customRangeDialog() {
    const today = new Date().toISOString().slice(0, 10);
    const from = h('input', { class: 'input', type: 'date', value: viewState.custom ? viewState.custom.from : new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10), max: today });
    const to = h('input', { class: 'input', type: 'date', value: viewState.custom ? viewState.custom.to : today, max: today });
    const entry = PV.modal.open({
      title: 'Période personnalisée',
      period: `Fuseau : ${range().tz}`,
      body: h('div', null,
        h('label', { class: 'field' }, h('span', null, 'Date de début'), from),
        h('label', { class: 'field' }, h('span', null, 'Date de fin'), to),
        h('p', { class: 'explain', style: { marginTop: '12px' } },
          'Les filtres s’appliquent simultanément aux courbes, indicateurs et listes.')
      ),
      footer: [h('button', {
        class: 'btn btn-primary btn-block',
        onclick: () => {
          if (!from.value || !to.value) return;
          viewState.custom = { from: new Date(from.value + 'T00:00:00').getTime(), to: new Date(to.value + 'T00:00:00').getTime() };
          viewState.period = 'periode';
          PV.modal.close(entry);
          PV.router.render();
        }
      }, 'Appliquer')]
    });
  }

  function range() {
    return PV.analytics.rangeFor(viewState.period, viewState.custom);
  }

  function render() {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    const r = range();
    const kpi = PV.analytics.kpis(r);
    const series = PV.analytics.masterySeries(r);
    const due = PV.store.dueReviews();
    const objective = PV.store.state.prefs.objective || 40;
    const practicedReferences = new Set(PV.store.events.filter((event) => event.type === 'learning' &&
      event.activity === 'reference_guidee').map((event) => event.passageId)).size;
    const deltaMin = Math.round((kpi.activeMs - kpi.prevActiveMs) / 60000);

    const wrap = h('div', null);
    wrap.appendChild(PV.ui.rootChrome());
    const coachEl = PV.guide.coach({
      id: 'coach-progression',
      title: 'Des chiffres qui s’expliquent',
      text: 'Touchez « Détail », un point de courbe ou la durée : chaque valeur ouvre son calcul et ses composants.'
    });
    if (coachEl) wrap.appendChild(coachEl);

    wrap.appendChild(h('div', { class: 'welcome', style: { paddingBottom: '8px' } },
      h('div', { class: 'hello' }, 'Maîtrise réelle'),
      h('h1', null, 'Progression'),
      h('div', { class: 'sub' }, 'Acquis, régressions et temps actif — sur données datées.')
    ));
    wrap.appendChild(periodSelector());
    wrap.appendChild(h('p', { class: 'tiny dim', style: { margin: '8px 2px 0' } }, `${r.label} · ${r.tz}`));

    // Bloc 1 — maîtrise
    const b1 = h('section', { class: 'panel pv-block gold-edge' },
      h('div', { class: 'head' },
        h('span', { class: 'k' }, 'Citations ancrées'),
        h('button', { class: 'btn btn-quiet btn-sm more', onclick: () => acquisModal(r) }, 'Détail')
      ),
      h('div', { class: 'value-row' },
        PV.experience.trackedValue('progression-mastered-' + viewState.period, kpi.masteredNow, 'kpi-value'),
        h('small', { class: 'dim' }, '/ ' + objective),
        PV.ui.deltaEl(kpi.net, { suffix: ' nets' })
      )
    );

    // Bloc 1b — sceaux de mémoire (Protocole 02)
    const seals = PV.analytics.sealCounts();
    const b1b = h('section', { class: 'panel pv-block' },
      h('div', { class: 'head' },
        h('span', { class: 'k' }, 'Sceaux de mémoire'),
        h('span', { class: 'tiny dim more' }, `objectif ${objective} passages`)),
      h('div', { class: 'pv-seals' },
        h('div', { class: 'pv-seal' }, h('b', null, String(seals.retrouve)), h('span', null, 'Retrouvé')),
        h('div', { class: 'pv-seal' }, h('b', null, String(seals.retenu)), h('span', null, 'Retenu')),
        h('div', { class: 'pv-seal' }, h('b', null, String(seals.ancre)), h('span', null, 'Ancré'))),
      h('p', { class: 'tiny dim', style: { marginTop: '8px' } },
        'Trois rappels autonomes sur trois jours distincts, dont le premier et le dernier à dix jours d’écart.'));

    // Bloc 2 — courbe
    const chartWrap = h('div', { style: { marginTop: '8px' } });
    const chartEl = PV.store.evidences.length ? PV.ui.chart(series, { onPoint: (pt) => pointModal(pt, r) }) : null;
    const b2 = h('section', { class: 'panel pv-block' },
      h('div', { class: 'head' },
        h('span', { class: 'k' }, 'Évolution du stock'),
        PV.store.attempts.length ? h('span', { class: 'tiny dim more' }, `max ${Math.max(0, ...series.map((p) => p.value))}`) : null
      ),
      chartWrap,
      chartEl ? h('div', { class: 'legend' }, h('span', null, h('i', { class: 'ln' }), 'passages maîtrisés')) : null
    );
    if (chartEl) chartWrap.appendChild(chartEl);
    if (!chartEl) {
      chartWrap.appendChild(h('div', { class: 'empty', style: { padding: '18px 8px' } },
        h('div', { class: 'glyph', html: icon('chart') }),
        h('p', null, 'La courbe évolue quand vos rappels autonomes aboutissent à un ancrage.')
      ));
    }

    // Bloc 3 — activité
    const b3 = h('section', { class: 'panel pv-block' },
      h('div', { class: 'head' },
        h('span', { class: 'k' }, 'Activité'),
        h('span', { class: 'more' }, PV.ui.deltaEl(deltaMin, { suffix: ' min' }))
      ),
      h('div', { class: 'value-row' }, h('span', { class: 'kpi-value sm' }, fmtDuration(kpi.activeMs))),
      h('div', { class: 'foot' }, `${kpi.sessions} ${plural(kpi.sessions, 'séance', 'séances')} · ${kpi.attempts} évaluations · fidélité ${kpi.fidelity === null ? '—' : kpi.fidelity + '%'}`),
      h('button', { class: 'drill', onclick: () => activityModal(r) }, icon('clock'), h('span', { class: 'grow' }, 'Voir la répartition et les séances'), h('span', { class: 'chev', html: icon('chevron') }))
    );

    wrap.append(
      h('div', { class: 'pv-3', style: { marginTop: '14px' } }, b1, b2),
      h('div', { class: 'hub-secondary' },
        h('details', { class: 'settings-group' },
          h('summary', { class: 'hub-action' }, icon('chart'), h('strong', null, 'Activité et sceaux'), icon('chevron')),
          h('div', null, b3, b1b,
            h('section', { class:'panel pv-block' },
              h('div', { class:'head' }, h('span', { class:'k' }, 'Références retrouvées')),
              h('strong', null, String(practicedReferences)), h('p', { class:'tiny dim' }, 'En entraînement')))),
        h('button', { class: 'hub-action', type: 'button', onclick: () => PV.router.go('/parcours') },
          icon('crown'), h('strong', null, 'Parcours des tribus'), icon('chevron')),
        h('button', { class: 'hub-action', type: 'button', 'aria-haspopup': 'dialog', onclick: moreProgress },
          icon('list'), h('strong', null, 'Bilans et révisions'), icon('chevron')),
        due.length ? h('button', { class:'hub-action', onclick:() => PV.screens.seanceStart() },
          icon('refresh'), h('strong', null, due.length + (due.length === 1 ? ' révision à faire' : ' révisions à faire')), icon('chevron')) : null));

    function moreProgress() {
      const engagement = PV.store.engagementToFollow();
      const actions = [
        ['chart', 'Analyser', () => PV.router.go('/progression/analyser')],
        ['star', 'Ma collection', () => PV.router.go('/progression/collection')],
        ['refresh', 'Passages à renforcer', weakModal, kpi.weak + ' passages'],
        ['list', 'Rapports', rapportsModal]
      ];
      if (engagement) actions.push(['target', 'Mon engagement', () => PV.router.go('/avancer/engagement/' + engagement.id)]);
      PV.ui.actionSheet('Bilans et révisions', actions);
    }
    view.appendChild(wrap);
  }

  /* ---------- Modales analytiques ---------- */
  function acquisModal(r) {
    const kpi = PV.analytics.kpis(r);
    const bd = PV.analytics.netBreakdown(r);
    const mastered = PV.store.allPassages()
      .map((p) => ({ p, st: PV.mastery.passageState(p.id) }))
      .filter((x) => x.st.overall === 'maitrise');

    const body = h('div', null,
      h('div', { class: 'split-kpi', style: { marginTop: '2px' } },
        PV.ui.statChip('Acquis', String(kpi.gains)),
        PV.ui.statChip('Régressions', String(kpi.losses))),
      h('p', { class: 'formula' },
        h('strong', null, `Net ${kpi.net >= 0 ? '+' : ''}${kpi.net}`),
        ` = ${kpi.gains} nouveaux maîtrisés − ${kpi.losses} pertes de maîtrise.`,
        h('br'), h('span', { class: 'dim' }, `Période ${fmtDate(r.from)} → ${fmtDate(r.to)}.`)),
      h('div', { class: 'section-label' }, 'Nouveaux acquis'),
      bd.gains.length
        ? h('div', { class: 'list' }, bd.gains.slice(0, 8).map(({ event, passage }) =>
            PV.ui.passageRow(passage, { onClick: () => { PV.modal.closeAll(); PV.router.go('/avancer/passage/' + passage.id); } })))
        : h('p', { class: 'explain' }, 'Aucun nouveau passage maîtrisé sur cette période.'),
      h('div', { class: 'section-label' }, 'Régressions'),
      bd.losses.length
        ? h('div', { class: 'list' }, bd.losses.slice(0, 8).map(({ event, passage }) =>
            PV.ui.passageRow(passage, { onClick: () => { PV.modal.closeAll(); PV.router.go('/avancer/passage/' + passage.id); } })))
        : h('p', { class: 'explain' }, 'Aucune régression enregistrée.'),
      h('div', { class: 'section-label' }, `${mastered.length} passages actuellement maîtrisés`),
      h('p', { class: 'explain' }, 'La maîtrise exige trois réussites à 9/10 ou plus, sur plusieurs jours, dont une vérification après sept jours.')
    );
    PV.modal.open({
      title: 'Maîtrise et variation',
      period: `${fmtDate(r.from)} → ${fmtDate(r.to)}`,
      body,
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  function pointModal(pt, r) {
    const d = new Date(pt.at);
    const gains = PV.analytics.gainsIn({ from: PV.util.startOfDay(pt.at), to: PV.util.startOfDay(pt.at) + 86399999 });
    const losses = PV.analytics.lossesIn({ from: PV.util.startOfDay(pt.at), to: PV.util.startOfDay(pt.at) + 86399999 });
    PV.modal.open({
      title: `Stock au ${fmtDate(pt.at)}`,
      period: `Point de courbe · ${r.tz}`,
      body: h('div', null,
        h('div', { class: 'row-between' },
          h('div', null, h('div', { class: 'kpi-label' }, 'Passages maîtrisés'), h('div', { class: 'kpi-value sm' }, String(pt.value))),
          h('div', { class: 'tc' },
            h('div', { class: 'kpi-label' }, 'Journée'),
            h('div', { style: { color: 'var(--success)', fontWeight: '700' } }, `+${gains.length}`),
            h('div', { style: { color: 'var(--warn)', fontWeight: '700' } }, `−${losses.length}`))
        ),
        gains.length || losses.length
          ? h('div', { class: 'list', style: { marginTop: '14px' } },
              gains.map((e) => PV.store.getPassage(e.passageId)).filter(Boolean).map((p) =>
                PV.ui.passageRow(p, { onClick: () => { PV.modal.closeAll(); PV.router.go('/avancer/passage/' + p.id); } })))
          : h('p', { class: 'explain', style: { marginTop: '12px' } }, 'Aucun mouvement ce jour : la courbe conserve la dernière valeur connue.'),
        h('p', { class: 'formula' }, 'Chaque point repose sur des statuts datés, jamais sur une valeur simulée.')
      ),
      footer: [h('button', { class: 'btn btn-ghost btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  function activityModal(r) {
    const kpi = PV.analytics.kpis(r);
    const acts = PV.analytics.activitiesIn(r);
    const byKind = kpi.byKind;
    const max = Math.max(1, ...Object.values(byKind));
    const sessions = PV.store.sessions.filter((s) => s.at >= r.from && s.at <= r.to);

    PV.modal.open({
      title: 'Temps actif et séances',
      period: `${fmtDate(r.from)} → ${fmtDate(r.to)} · pauses exclues`,
      body: h('div', null,
        h('div', { class: 'row-between', style: { marginBottom: '6px' } },
          h('div', null, h('div', { class: 'kpi-label' }, 'Temps cumulé'), h('div', { class: 'kpi-value sm' }, fmtDuration(kpi.activeMs))),
          PV.ui.deltaEl(kpi.prevActiveMs ? Math.round((kpi.activeMs - kpi.prevActiveMs) / 60000) : 0, { suffix: ' min' })
        ),
        h('div', { class: 'bars' },
          PV.ui.barLine('Apprentissage', byKind.apprentissage || 0, max, fmtDuration(byKind.apprentissage || 0)),
          PV.ui.barLine('Entraînement', byKind.entrainement || 0, max, fmtDuration(byKind.entrainement || 0)),
          PV.ui.barLine('Défi', byKind.defi || 0, max, fmtDuration(byKind.defi || 0)),
          PV.ui.barLine('Évaluations', byKind.evaluation || 0, max, fmtDuration(byKind.evaluation || 0))
        ),
        h('div', { class: 'section-label' }, `${sessions.length} ${plural(sessions.length, 'séance', 'séances')}`),
        sessions.length
          ? h('div', { class: 'list' }, sessions.slice().reverse().slice(0, 8).map((s) =>
              h('button', { class: 'row', onclick: () => { PV.modal.closeAll(); PV.router.go('/defi/rapport/' + s.id); } },
                h('span', { class: 'grow' },
                  h('span', { class: 'title', style: { display: 'block' } }, `${s.mode === 'engagement' ? 'Évaluation d’engagement' : s.mode === 'solo' ? 'Défi solo' : 'Défi entre joueurs'}`),
                  h('span', { class: 'sub', style: { display: 'block' } }, `${fmtDate(s.at)} · ${(s.questions || []).length} questions · ${fmtDuration(s.durationMs || 0)}`)),
                h('span', { class: 'chev', html: icon('chevron') }))))
          : h('p', { class: 'explain' }, 'Aucune séance sur cette période.'),
        h('p', { class: 'formula' },
          'Les heures de jeu et d’apprentissage sont comptées séparément, sans double comptage : une séance est comptée une seule fois, dans son mode dominant.')
      ),
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  function weakModal() {
    const weak = PV.mastery.weakPassages();
    PV.modal.open({
      title: 'Passages à renforcer',
      period: 'Réévaluation recommandée',
      body: weak.length
        ? h('div', null,
            h('p', { class: 'explain' }, 'Ces passages ne sont pas oubliés : ils attendent une réévaluation pour confirmer ou corriger leur statut.'),
            h('div', { class: 'list', style: { marginTop: '10px' } },
              weak.map((w) => PV.ui.passageRow(w.passage, { onClick: () => { PV.modal.closeAll(); PV.router.go('/avancer/passage/' + w.passage.id); } }))))
        : h('p', { class: 'explain' }, 'Aucun passage à renforcer. Continuez les révisions espacées pour confirmer les acquis.'),
      footer: [
        h('button', { class: 'btn btn-ghost', onclick: () => { PV.modal.closeAll(); PV.router.go('/avancer/entrainement'); } }, 'S’entraîner'),
        h('button', { class: 'btn btn-primary', onclick: () => { PV.modal.closeAll(); PV.router.go('/defi/modes'); } }, 'Me tester')
      ]
    });
  }

  function rapportsModal() {
    const sessions = PV.store.sessions.slice().sort((a, b) => b.at - a.at);
    PV.modal.open({
      title: 'Rapports',
      period: 'Défis, évaluations et consultations',
      body: h('div', null,
        h('p', { class: 'explain' }, 'Les rapports distinguent les résultats des défis, les évaluations d’engagement et les simples consultations sans note.'),
        sessions.length
          ? h('div', { class: 'list', style: { marginTop: '10px' } }, sessions.slice(0, 10).map((s) =>
              h('button', { class: 'row', onclick: () => { PV.modal.closeAll(); PV.router.go('/defi/rapport/' + s.id); } },
                h('span', { class: 'grow' },
                  h('span', { class: 'title', style: { display: 'block' } }, s.mode === 'engagement' ? 'Évaluation d’engagement' : 'Défi'),
                  h('span', { class: 'sub', style: { display: 'block' } }, `${fmtDate(s.at)} · ${(s.questions || []).length} questions`)),
                h('span', { class: 'chev', html: icon('chevron') }))))
          : h('p', { class: 'explain', style: { marginTop: '10px' } }, 'Aucun rapport pour le moment.'),
        h('div', { class: 'drill', onClick: undefined, style: { cursor: 'default' } },
          icon('info'), h('span', { class: 'grow' }, 'Consultations sans note : aucun rapport noté n’est créé.'))
      ),
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  /* ---------- Analyser ---------- */
  function renderAnalyser() {
    PV.app.renderHeader({});
    const view = document.getElementById('view');
    PV.util.clear(view);
    const r = range();
    const kpi = PV.analytics.kpis(r);
    const bd = PV.analytics.breakdown(r);
    const prevKpi = PV.analytics.kpis({ from: r.prevFrom, to: r.prevTo });

    const efficiency = kpi.activeMs > 0 ? (kpi.gains / (kpi.activeMs / 3600000)) : null;
    const prevEff = prevKpi.activeMs > 0 ? (prevKpi.gains / (prevKpi.activeMs / 3600000)) : null;
    const fidelity = kpi.fidelity;
    const attempted = PV.store.attempts.filter((a) => a.at >= r.from && a.at <= r.to);

    const wrap = h('div', null,
      h('div', { class: 'row-between', style: { marginBottom: '10px' } },
        h('button', { class: 'btn btn-quiet', onclick: () => PV.router.go('/progression') }, icon('arrowRight', 'flip'), 'Progression'),
        h('span', { class: 'tiny dim' }, r.tz)
      ),
      h('h1', { style: { fontSize: 'var(--fs-xl)' } }, 'Analyser'),
      h('p', { class: 'explain', style: { marginTop: '4px' } }, `${r.label} — comparaison avec la période précédente de durée équivalente.`),
      periodSelector(),

      h('div', { class: 'pv-3', style: { marginTop: '14px' } },
        h('div', { class: 'panel pv-block' },
          h('div', { class: 'head' }, h('span', { class: 'k' }, 'Volume vs efficacité')),
          h('div', { class: 'split-kpi' },
            PV.ui.statChip('Acquis / h active', efficiency === null ? '—' : efficiency.toFixed(1)),
            PV.ui.statChip('Tentatives', String(kpi.attempts))),
          h('p', { class: 'foot' }, `Période précédente : ${prevKpi.gains} acquis pour ${fmtDuration(prevKpi.activeMs)}${prevEff !== null ? ` (${prevEff.toFixed(1)}/h)` : ''}.`)
        ),
        h('div', { class: 'panel pv-block' },
          h('div', { class: 'head' }, h('span', { class: 'k' }, 'Fiabilité de mémoire')),
          h('div', { class: 'value-row' },
            h('span', { class: 'kpi-value sm' }, fidelity === null ? '—' : `${fidelity}%`),
            h('span', { class: 'tiny dim' }, 'fidélité moyenne des récitations')),
          h('div', { class: 'bars', style: { marginTop: '8px' } },
            bd.byLevel.map((l) => PV.ui.barLine(l.label, l.count, Math.max(1, ...bd.byLevel.map((x) => x.count)), l.avg === null ? '—' : `${l.avg}/10`)))
        ),
        h('div', { class: 'panel pv-block' },
          h('div', { class: 'head' }, h('span', { class: 'k' }, 'Sources des notes')),
          h('div', { class: 'bars' },
            bd.bySource.map((s) => PV.ui.barLine(s.label === 'Défis solo et compétitions' ? 'Défis' : 'Engagements', s.count, Math.max(1, ...bd.bySource.map((x) => x.count))))),
          h('p', { class: 'foot' }, `${attempted.length} évaluations notées ; les consultations sans note sont exclues.`)
        )
      ),

      h('div', { class: 'section-label' }, 'Comparaison de périodes'),
      h('div', { class: 'panel flat', style: { padding: '16px' } },
        h('div', { class: 'split-kpi', style: { marginTop: '0' } },
          PV.ui.statChip('Net période', `${kpi.net >= 0 ? '+' : ''}${kpi.net}`),
          PV.ui.statChip('Net précédente', `${prevKpi.net >= 0 ? '+' : ''}${prevKpi.net}`)),
        h('p', { class: 'explain', style: { marginTop: '10px' } },
          kpi.net > prevKpi.net ? `Progression nette en hausse de ${kpi.net - prevKpi.net} passage(s) par rapport à la période précédente.`
            : kpi.net === prevKpi.net ? 'Progression nette stable par rapport à la période précédente.'
            : `Progression nette en baisse de ${prevKpi.net - kpi.net} passage(s) ; vérifiez les régressions ci-dessous.`),
        kpi.losses > 0 ? h('p', { class: 'tiny', style: { color: 'var(--warn)', marginTop: '6px' } },
          `${kpi.losses} régression(s) : une maîtrise peut reculer après réévaluation, elle n’est jamais déclarée oubliée sans test.`) : null
      ),

      h('div', { class: 'section-label' }, 'Analyses intelligentes'),
      h('div', { class: 'panel flat', style: { padding: '16px' } },
        h('p', { class: 'explain' },
          `${kpi.gains} nouveaux acquis, ${kpi.losses} régressions, net ${kpi.net >= 0 ? '+' : ''}${kpi.net} sur la période. `,
          kpi.attempts < 5 ? 'Données encore insuffisantes pour conclure une tendance : poursuivez les évaluations.' :
            fidelity !== null && fidelity < 70 ? 'La fidélité moyenne suggère de ralentir et de consolider avant d’augmenter le volume.' :
            'Le volume et la fidélité sont cohérents ; maintenez l’espacement des révisions.'),
        h('p', { class: 'tiny dim', style: { marginTop: '8px' } },
          'Aucune conclusion causale n’est tirée d’une baisse ponctuelle de score.')
      ),

      h('div', { class: 'action-row', style: { marginTop: '16px' } },
        h('button', { class: 'btn btn-ghost btn-block', onclick: () => { window.print(); } }, icon('download'), 'Exporter cette vue')
      )
    );
    view.appendChild(wrap);
  }

  PV.screens = PV.screens || {};
  PV.screens.progression = render;
  PV.screens.analyser = renderAnalyser;
  PV.screens.progressionState = viewState;
})(window.PV = window.PV || {});




