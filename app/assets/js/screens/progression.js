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

  function listResults(title,entries,period) {
    PV.modal.open({title,period,body:PV.ui.passageList(entries)});
  }

  function evaluationList(r) {
    const rows=PV.analytics.attemptsIn(r).sort((a,b)=>b.at-a.at).map(a=>({
      passageId:a.passageId,
      note:fmtDate(a.at)+' · '+(a.type==='reference'?'Référence':'Passage')+' · '+a.score+' / '+(a.max||10)
    }));
    listResults('Évaluations',rows,r.label);
  }

  function drill(label,run,...children) {
    return h('button',{type:'button',class:'pv-stat-link','aria-haspopup':'dialog','aria-label':label,onclick:run},...children);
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
    const practicedReferences = [...new Set(PV.analytics.eventsIn(r).filter((event) => event.type === 'learning' &&
      event.activity === 'reference_guidee').map((event) => event.passageId))].map(passageId=>({passageId}));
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
      h('div', { class: 'sub' }, 'Passages maîtrisés et temps actif')
    ));
    const sections=[
      ['Apprentissage','book',()=>moreProgress()],
      ['Engagements','calendar',()=>PV.router.go('/bible/agenda?from=progression&vue=bilan')],
      ['Jeux','trophy',()=>PV.ui.actionSheet('Jeux',[
        ['chart','Évolution des étoiles',()=>PV.router.go('/parcours/evolution')],
        ['list','Historique des parties',()=>rapportsModal('games')]
      ])],
      ['Lecture','book',PV.bibleHub.showReading]
    ];
    wrap.appendChild(h('div',{class:'pv-report-links'},sections.map(([name,glyph,onclick])=>
      h('button',{class:'hub-action',type:'button',onclick},icon(glyph),h('strong',null,name)))));
    wrap.appendChild(h('button',{class:'btn btn-ghost pv-med-progress',type:'button',
      onclick:()=>PV.meditations.open('progress')},icon('heart'),'Mes engagements d’application'));
    wrap.appendChild(periodSelector());
    wrap.appendChild(h('p', { class: 'tiny dim', style: { margin: '8px 2px 0' } }, `${r.label} · ${r.tz}`));

    const seals = PV.analytics.sealEntries();
    const mastered=()=>listResults('Passages maîtrisés',seals.ancre);
    const sealButton=(label,entries)=>h('button',{class:'pv-seal',type:'button','aria-haspopup':'dialog',
      onclick:()=>listResults(label,entries)},h('b',null,String(entries.length)),h('span',null,label));
    // Bloc 1 — maîtrise
    const b1 = h('section', { class: 'panel pv-block gold-edge' },
      h('div', { class: 'head' },
        h('span', { class: 'k' }, 'Passages maîtrisés'),
        h('button', { class: 'btn btn-quiet btn-sm more', onclick: () => acquisModal(r) }, 'Détail')
      ),
      h('div', { class: 'value-row' },
        drill(kpi.masteredNow+' passages maîtrisés sur '+objective,mastered,
          PV.experience.trackedValue('progression-mastered-' + viewState.period, kpi.masteredNow, 'kpi-value'),
          h('small', { class: 'dim' }, '/ ' + objective)),
        drill('Évolution nette '+kpi.net,()=>acquisModal(r),PV.ui.deltaEl(kpi.net, { suffix:Math.abs(kpi.net)===1?' net':' nets' }))
      )
    );

    // Bloc 1b — sceaux de mémoire (Protocole 02)
    const b1b = h('section', { class: 'panel pv-block' },
      h('div', { class: 'head' },
        h('span', { class: 'k' }, 'Sceaux de mémoire'),
        h('span', { class: 'tiny dim more' }, `objectif ${objective} passages`)),
      h('div', { class: 'pv-seals' },
        sealButton('Retrouvé',seals.retrouve),sealButton('Retenu',seals.retenu),sealButton('Ancré',seals.ancre)),
      h('p', { class: 'tiny dim', style: { marginTop: '8px' } },
        'Retrouvé après un jour de rappel, retenu après deux jours distincts. Ancré correspond aux passages maîtrisés.'));

    // Bloc 2 — courbe
    const chartWrap = h('div', { style: { marginTop: '8px' } });
    const chartEl = series.length && (PV.store.evidences.length || series.some(pt=>pt.value||pt.gains||pt.losses))
      ? PV.ui.chart(series, { onPoint: (pt) => pointModal(pt, r) }) : null;
    const b2 = h('section', { class: 'panel pv-block' },
      h('div', { class: 'head' },
        h('span', { class: 'k' }, 'Évolution de la maîtrise'),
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
      h('div', { class: 'value-row' }, drill('Temps actif',()=>activityModal(r),h('span', { class: 'kpi-value sm' }, fmtDuration(kpi.activeMs)))),
      h('div', { class: 'foot' }, drill('Séances',()=>activityModal(r),kpi.sessions+' '+plural(kpi.sessions,'séance','séances')), ' · ',
        drill('Évaluations',()=>evaluationList(r),kpi.attempts+' '+plural(kpi.attempts,'évaluation','évaluations')),
        ' · fidélité '+(kpi.fidelity===null?'—':kpi.fidelity+'%')),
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
              drill('Références retrouvées',()=>listResults('Références retrouvées',practicedReferences,r.label),
                h('strong', null, String(practicedReferences.length))), h('p', { class:'tiny dim' }, 'En entraînement')))),
        due.length ? h('button', { class:'hub-action', onclick:() => PV.modal.open({title:'Révisions à faire',
          body:PV.ui.passageList(due.map(p=>({passageId:p.id}))),
          footer:PV.bibleHub.action('Commencer la séance',()=>{PV.modal.closeAll();PV.screens.seanceStart();},'play',true)}) },
          icon('refresh'), h('strong', null, due.length + (due.length === 1 ? ' révision à faire' : ' révisions à faire')), icon('chevron')) : null));

    function moreProgress() {
      const engagement = PV.biblePrograms.currentGoal();
      const reviews=PV.screens.reviewEntries();
      const actions = [
        ['chart', 'Analyser', () => PV.router.go('/progression/analyser')],
        ['star', 'Ma collection de versets', () => PV.router.go('/progression/collection')],
        ['refresh', 'Passages à revoir', ()=>PV.screens.reviewList(reviews), reviews.length+' '+plural(reviews.length,'passage','passages')],
        ['list', 'Tous les rapports', ()=>rapportsModal()],
        ...(PV.study.data().lastTraining?[['book','Dernier entraînement',PV.screens.trainingSummary]]:[])
      ];
      if (engagement) actions.push(['target', 'Mon engagement', () => PV.biblePrograms.goalDetail(engagement)]);
      PV.ui.actionSheet('Apprentissage', actions);
    }
    view.appendChild(wrap);
  }

  /* ---------- Modales analytiques ---------- */
  function movements(r) {
    const events = [...PV.analytics.gainsIn(r),...PV.analytics.lossesIn(r)].sort((a,b)=>b.at-a.at);
    return PV.ui.passageList(events.map(event=>({...event,note:fmtDate(event.at)+' · '+
      (event.type==='mastery_gain'?'Maîtrise gagnée':'Retour à renforcer')})),
      'Aucun changement de maîtrise sur cette période.');
  }

  function acquisModal(r) {
    const kpi = PV.analytics.kpis(r);
    PV.modal.open({
      title:'Évolution nette',period:r.label,
      body:h('div',{class:'bible-list'},
        h('p',{class:'formula'},kpi.gains+' '+plural(kpi.gains,'gain','gains')+' − '+kpi.losses+' '+
          plural(kpi.losses,'retour à renforcer','retours à renforcer')+' = '+(kpi.net>0?'+':'')+kpi.net),
        movements(r)),
      footer:PV.bibleHub.action('Voir les passages maîtrisés',()=>listResults('Passages maîtrisés',PV.mastery.masteredAt(Date.now())),'book')
    });
  }

  function pointModal(pt, r) {
    const from=PV.util.startOfDay(pt.at);
    const to=Math.min(r.to,PV.util.addDays(from,1)-1);
    const entries=PV.mastery.masteredAt(to);
    PV.modal.open({
      title:'Maîtrise au '+fmtDate(pt.at),period:r.tz,
      body:h('div',{class:'bible-list'},
        drill('Passages maîtrisés ce jour',()=>listResults('Maîtrisés au '+fmtDate(pt.at),entries),
          h('strong',null,entries.length+' '+plural(entries.length,'passage maîtrisé','passages maîtrisés')),icon('chevron')),
        movements({from,to}))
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
        reportRows(sessions),
        h('p', { class: 'formula' },
          'Les heures de jeu et d’apprentissage sont comptées séparément, sans double comptage : une séance est comptée une seule fois, dans son mode dominant.')
      ),
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  function reportRows(sessions){
    if(!sessions.length)return h('p',{class:'explain'},'Aucune partie ou évaluation pour cette sélection.');
    return PV.ui.appendPages(h('div',{class:'list'}),sessions.slice().sort((a,b)=>b.at-a.at),s=>
      h('button',{class:'row',onclick:()=>{PV.modal.closeAll();PV.router.go('/defi/rapport/'+s.id);}},
        h('span',{class:'grow'},h('strong',null,PV.analytics.sessionLabel(s)),
          h('span',{class:'sub',style:{display:'block'}},fmtDate(s.at)+' · '+(s.questions||[]).length+' questions · '+fmtDuration(s.durationMs||0))),
        icon('chevron')));
  }
  function rapportsModal(initial='all',tribe){
    const filter=h('select',{class:'input','aria-label':'Type de rapport'},
      Object.entries({all:'Tous les rapports',games:'Toutes les parties',defi:'Défi',parcours:'Parcours',test:'Test de maîtrise',engagement:'Évaluation d’engagement'})
        .map(([value,label])=>h('option',{value,selected:value===initial},label)));
    const list=h('div',null);
    function draw(){
      list.replaceChildren(reportRows(PV.store.sessions.filter(s=>{
        const type=PV.analytics.sessionKind(s);
        if(filter.value==='parcours'&&tribe!=null)return s.tribe===tribe;
        if(filter.value==='games')return ['parcours','defi'].includes(type);
        return filter.value==='all'||type===filter.value;
      })));
    }
    if(tribe!=null)filter.querySelector('[value=parcours]').textContent='Parcours · '+PV.tribes.TRIBES[tribe].name;
    filter.onchange=draw;draw();
    PV.modal.open({title:'Historique',body:h('div',{class:'bible-list'},filter,list)});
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
        h('span'), // retour : bouton rond de l’en-tête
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
  PV.screens.activityHistory=()=>{
    const rows=[...PV.store.activities,...PV.store.attempts].sort((a,b)=>b.at-a.at);
    PV.modal.open({title:'Dernières activités',body:rows.length?PV.ui.appendPages(h('div',{class:'bible-list'}),rows,row=>{
      const passage=PV.store.getPassage(row.passageId);
      const label=fmtDate(row.at)+' · '+(passage?.ref||PV.ui.activityLabel(row.kind));
      return passage?PV.bibleHub.action(label,()=>PV.bibleHub.passageSheet(passage),'book'):h('p',null,label);
    }):h('p',null,'Aucune activité enregistrée.')});
  };
  PV.screens.reports=rapportsModal;
  PV.screens.progression = render;
  PV.screens.evaluationList = evaluationList;
  PV.screens.analyser = renderAnalyser;
  PV.screens.progressionState = viewState;
})(window.PV = window.PV || {});




