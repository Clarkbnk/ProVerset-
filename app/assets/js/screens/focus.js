/* PRO VERSETS+ — Focus : accueil essentiel, trois blocs, action dominante */
(function (PV) {
  'use strict';
  const { h, icon, fmtDate, fmtDateShort, fmtRelative, plural, sum } = PV.util;
  const { badge, deltaEl, empty, toast } = PV.ui;

  const VERSE = {
    text: 'Que ce livre de la loi ne s’éloigne point de ta bouche ; médite-le jour et nuit, pour agir fidèlement selon tout ce qui y est écrit ; car c’est alors que tu auras du succès dans tes entreprises, c’est alors que tu réussiras.',
    ref: 'Josué 1:8',
    version: 'Louis Segond 1910'
  };

  function greeting() {
    const hr = new Date().getHours();
    if (hr < 6) return 'Bonne nuit';
    if (hr < 12) return 'Bonjour';
    if (hr < 18) return 'Bon après-midi';
    return 'Bonsoir';
  }

  function verseModal() {
    let reading = false;
    const listen = h('button', { class:'pv-opening-control pv-opening-listen', type:'button',
      'aria-pressed':'false', onclick:()=>{
        if (reading) { PV.voice.stopSpeaking(); return; }
        showReading(true);
        const started=PV.voice.speak('Josué, chapitre 1, verset 8. '+VERSE.text, {onFinish:error=>{
          showReading(false);
          if (error) toast('Cette voix est indisponible sur cet appareil.');
        }});
        if (!started) {
          showReading(false);
          toast('La lecture audio est indisponible sur cet appareil.');
        }
      } },h('span',{class:'sr-only'},'Écouter'));
    const next = h('button', { class:'pv-opening-control pv-opening-continue', type:'button', onclick:()=>{
      PV.modal.close(entry);
      const heading=document.querySelector('#view h1');
      if (heading) {
        heading.tabIndex=-1;
        heading.focus({preventScroll:true});
      }
    } },h('span',{class:'sr-only'},'Continuer'));
    const stage=h('div',{class:'pv-opening-stage'},
      h('div',{html:PV.openingArtwork()}),
      h('blockquote',{class:'sr-only'},h('p',null,VERSE.ref),h('p',null,VERSE.text),h('cite',null,VERSE.version)),
      listen,next);
    function showReading(active) {
      reading=active;
      listen.setAttribute('aria-pressed',String(active));
      stage.toggleAttribute('data-reading',active);
    }
    const entry = PV.modal.open({
      title: 'Verset d’ouverture',
      className: 'opening-verse-sheet',
      dismissible: false,
      focus: false,
      body: stage,
      onClose: () => PV.voice.stopSpeaking()
    });
  }

  /* ---------- Bloc 1 : maîtrise ---------- */
  const formatNet = value => value > 0 ? '+' + value : value < 0 ? '−' + Math.abs(value) : '0';

  function masteryCard(kpi, range) {
    const known=Object.values(PV.study.data().passages);
    const count=status=>known.filter(row=>row.status===status).length;
    const metric=(key,label,value,onclick,format)=>h('button',{type:'button',class:'aim',onclick},
      PV.experience.trackedValue(key,value,'v',format),h('span',{class:'k'},label));
    return h('section',{class:'panel mastery-card'},
      h('div', { class: 'card-head' },
        h('span', { class: 'lead-icon', html: icon('book') }),
        h('div', { class:'grow' }, h('h3', null, 'Versets ancrés'), h('p', null, 'Maîtrise des passages et références')),
        h('button',{type:'button',class:'icon-btn','aria-label':'Voir la progression des versets',onclick:()=>acquisModal(range)},icon('chevron'))
      ),
      h('div', { class: 'aims' },
        metric('focus-mastered','Maîtrisés',count('mastered'),()=>PV.bibleHub.showPassages('mastered')),
        metric('focus-gains','Nouveaux maîtrisés',kpi.gains,()=>acquisModal(range,true)),
        metric('focus-review','À renforcer',count('weak'),()=>PV.bibleHub.showPassages('weak')),
        metric('focus-net','Progression',kpi.net,()=>acquisModal(range),formatNet)
      )
    );
  }

  function acquisModal(range, gainsOnly=false) {
    const kpi = PV.analytics.kpis(range);
    const events=[...PV.analytics.gainsIn(range),...(gainsOnly?[]:PV.analytics.lossesIn(range))].sort((a,b)=>b.at-a.at);
    const list=h('div',{class:'bible-list'});
    PV.ui.appendPages(list,events,event=>{
      const passage=PV.store.getPassage(event.passageId);
      const text=event.type==='mastery_gain'?'Maîtrise gagnée':'Retour à renforcer';
      return h('button',{class:'bible-result',type:'button',disabled:!passage,onclick:()=>PV.bibleHub.passageSheet(passage)},
        h('strong',null,passage?.ref||'Passage'),h('small',null,text+' · '+fmtDate(event.at)),icon('chevron'));
    });
    const body=h('div',{class:'bible-list'},!gainsOnly?h('p',null,'Progression nette · '+formatNet(kpi.net)+' ('+kpi.gains+' gains, '+kpi.losses+' retours à renforcer)'):null,
      events.length?list:h('p',null,'Les passages concernés apparaîtront ici.'));

    PV.modal.open({
      title: gainsOnly?'Nouveaux maîtrisés':'Progression des versets',
      period: `${fmtDate(range.from)} → ${fmtDate(range.to)}`,
      body,
      footer: [h('button', {
        class: 'btn btn-primary btn-block',
        onclick: () => { PV.modal.closeAll(); PV.router.go('/progression'); }
      }, 'Analyser dans Progression')]
    });
  }

  /* ---------- Bloc 2 : engagement ---------- */
  function levelStrip() {
    const lv = PV.analytics.playerLevel();
    const remaining = Math.max(0, lv.target - lv.mastered);
    return h('div', { class: 'level-hero' },
      h('div', { class: 'lv-badge' }, String(lv.level)),
      h('div', { class: 'lv-body' },
        h('div', { class: 'lv-top' },
          h('span', { class: 'lv-name' }, `Niveau ${lv.level}`),
          h('span', { class: 'lv-next' }, remaining
            ? `${remaining} passage${remaining > 1 ? 's' : ''} avant le niveau ${lv.level + 1}`
            : 'niveau suivant atteint')),
        h('div', { class: 'lv-bar' }, h('i', { style: { width: lv.pct + '%' } }))
      ),
      h('button', {
        class: 'icon-btn', 'aria-label': 'Ma collection',
        onclick: () => PV.router.go('/progression/collection')
      }, h('span', { html: icon('star') }))
    );
  }

  function engagementCard(eng) {
    if (!eng) {
      return h('button', {
        class: 'panel tappable', type: 'button',
        style: { width: '100%', textAlign: 'left', border: '0', color: 'inherit', font: 'inherit' },
        onclick: () => PV.router.go('/avancer/engagement/nouveau')
      },
        h('div', { class: 'card-head' },
          h('span', { class: 'lead-icon', html: icon('target') }),
          h('h3', { class: 'grow' }, 'Mon engagement'),
          h('span', { class: 'chev dim', html: icon('chevron') })
        ),
        h('p', { class: 'explain' }, 'Aucun engagement en cours. Choisissez un objectif (5, 10, 20, 30 passages) et une échéance pour structurer votre mémorisation.'),
        h('div', { class: 'action-row', style: { marginTop: '14px' } },
          h('span', { class: 'btn btn-quiet btn-sm' }, icon('plus'), 'Créer mon engagement')
        )
      );
    }

    const prog = PV.analytics.engagementProgress(eng);
    return h('button', {
      class: 'panel tappable engagement-card', type: 'button',
      style: { width: '100%', textAlign: 'left', border: '0', color: 'inherit', font: 'inherit' },
      onclick: () => engagementModal(eng)
    },
      h('div', { class: 'ring-row' },
        PV.ui.ring(prog.pct, `${prog.mastered}`),
        h('div', { class: 'grow' },
          h('div', { class: 'row-between' },
            h('h3', { style: { fontSize: 'var(--fs-md)' } }, 'Mon engagement'),
            h('span', { class: 'ref', style: { fontSize: 'var(--fs-sm)' } }, `${prog.mastered} / ${prog.target}`)
          ),
          h('div', { class: 'explain', style: { marginTop: '3px' } },
            prog.remainingDays > 0
              ? `${prog.remainingDays} ${plural(prog.remainingDays, 'jour restant', 'jours restants')}`
              : (prog.late ? 'Échéance dépassée' : 'Dernier jour')
          ),
          h('div', { style: { marginTop: '9px' } }, h('div', { class: 'bar' }, h('span', { style: { width: prog.pct + '%' } })))
        )
      ),
      h('div', { class: 'row-between', style: { marginTop: '13px' } },
        h('span', { class: 'badge plain', style: { color: prog.late ? 'var(--warn)' : 'var(--ivory-60)' } },
          icon('calendar'), `Échéance ${fmtDateShort(eng.end)}`),
        h('span', { class: 'btn btn-quiet btn-sm' }, 'Continuer', icon('arrowRight'))
      )
    );
  }

  function engagementModal(eng) {
    const prog = PV.analytics.engagementProgress(eng);
    const passages = eng.passageIds.map((id) => PV.store.getPassage(id)).filter(Boolean);
    const weak = passages.filter((p) => ['a_renforcer', 'a_confirmer'].includes(PV.mastery.passageState(p.id).overall));

    PV.modal.open({
      title: 'Mon engagement',
      period: `${passages.length} passages · échéance ${fmtDate(eng.end)}`,
      body: h('div', null,
        h('div', { class: 'split-kpi' },
          PV.ui.statChip('Maîtrisés', `${prog.mastered} / ${prog.target}`),
          PV.ui.statChip('Reste', prog.remainingDays > 0 ? `${prog.remainingDays} j` : 'échéance')
        ),
        h('div', { class: 'bar', style: { marginTop: '14px' } }, h('span', { style: { width: prog.pct + '%' } })),
        weak.length ? h('p', { class: 'explain', style: { marginTop: '12px' } }, `${weak.length} ${plural(weak.length, 'passage à revoir', 'passages à revoir')} avant l’évaluation.`) : null,
        h('div', { class: 'section-label' }, 'Passages de l’engagement'),
        h('div', { class: 'list' }, passages.slice(0, 6).map((p) => PV.ui.passageRow(p, {
          onClick: () => { PV.modal.closeAll(); PV.router.go('/avancer/passage/' + p.id); }
        }))),
        passages.length > 6 ? h('button', {
          class: 'btn btn-quiet btn-block', style: { marginTop: '8px' },
          onclick: () => { PV.modal.closeAll(); PV.router.go('/avancer/engagement/' + eng.id); }
        }, `Voir les ${passages.length} passages`) : null,
        h('p', { class: 'explain', style: { marginTop: '14px' } },
          'L’entraînement de l’engagement reste sans note. L’évaluation notée se lance depuis Défi.')
      ),
      footer: [
        h('button', {
          class: 'btn btn-ghost',
          onclick: () => { PV.modal.closeAll(); PV.router.go('/defi/modes?engagement=' + eng.id); }
        }, 'Me tester'),
        h('button', {
          class: 'btn btn-primary',
          onclick: () => { PV.modal.closeAll(); PV.router.go('/avancer/engagement/' + eng.id); }
        }, 'Continuer')
      ]
    });
  }

  /* ---------- Bloc 3 : prochain pas + raccourcis ---------- */
  function nextStepCard(rec, engagement) {
    const progress = engagement && PV.analytics.engagementProgress(engagement);
    const label = progress ? 'Continuer' : rec.label;
    const go = () => {
      if (progress) { PV.router.go('/avancer/apprendre?engagement=' + engagement.id); return; }
      if (rec.kind === 'revoir') {
        const q = rec.passageIds && rec.passageIds.length ? `?ids=${rec.passageIds.join(',')}` : '';
        PV.router.go('/avancer/entrainement' + q);
      } else if (rec.kind === 'continuer') {
        const eng = PV.store.engagementToFollow();
        PV.router.go(eng ? '/avancer/apprendre?engagement=' + eng.id : '/avancer');
      } else if (rec.kind === 'jouer') {
        PV.router.go('/defi');
      } else {
        PV.router.go(rec.passageId ? '/avancer/apprendre?passage=' + rec.passageId : '/avancer/recherche');
      }
    };

    return h('section', { class: 'panel gold-edge focus-next-step' },
      h('div', { class: 'card-head' },
        h('span', { class: 'lead-icon', html: icon(rec.kind === 'revoir' ? 'refresh' : rec.kind === 'jouer' ? 'trophy' : 'sparkle') }),
        h('h2', { class: 'grow' }, 'Mon prochain pas')
      ),
      h('p', { class: 'explain' }, progress ? 'Mon engagement actuel' : rec.detail),
      progress ? h('div', { class:'focus-target-progress' }, h('strong', null, `${progress.mastered} / ${progress.target} passages maîtrisés`),
        h('progress', { max:progress.target, value:progress.mastered, 'aria-label':'Passages maîtrisés' })) : null,
      h('div', { class: 'action-row', style: { marginTop: '14px' } },
        h('button', { class: 'btn btn-primary', onclick: go }, label, icon('arrowRight'))
      )
    );
  }

  /* ---------- Écran ---------- */
  function render() {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);

    const range = PV.analytics.rangeFor('mois');
    const kpi = PV.analytics.kpis(range);
    const eng = PV.store.engagementToFollow();
    const rec = PV.mastery.recommendation();
    const name = PV.store.state.profile.name;

    const wrap = h('div', { class:'focus-home' });
    wrap.appendChild(h('header', { class:'focus-brand' },
      h('button', { class:'icon-btn', type:'button', 'aria-label':'Profil', onclick:PV.screens.transverse.profil }, PV.ui.avatar(name, { size:36 })),
      h('button',{type:'button',class:'bible-logo-entry','aria-label':'Ouvrir l’espace Bible',
        onclick:()=>PV.bibleHub.enter('/focus')},h('img', { class:'pv-brand-logo', src:'assets/branding/logo.webp', alt:'Pro Versets+' })),
      h('div', { class:'focus-brand-actions' },
        h('button', { class:'icon-btn', type:'button', 'aria-label':'Notifications', onclick:PV.screens.transverse.notifications }, icon('bell')),
        h('button', { class:'icon-btn', type:'button', 'aria-label':'Paramètres', onclick:()=>PV.router.go('/parametres') }, icon('settings')))));

    wrap.appendChild(h('div', { class: 'welcome' },
      h('h1', null, name === 'Invité' ? 'Bienvenue' : [greeting(), ' ', h('span',{class:'focus-user-name'},name)]),
      h('button', { type:'button', class:'focus-summary', onclick:()=>PV.router.go('/progression') },
        h('span', { class:'focus-summary-title' }, icon('chart'), h('strong',null,'Ma progression'), icon('chevron')),
        h('span', { class: 'focus-overview' },
          h('span', {class:'sub'}, h('span',null,h('strong',null,String(kpi.attempts)), ' ' + plural(kpi.attempts, 'évaluation', 'évaluations') + ' sur 30 jours')),
          h('span', {class:'sub'}, icon('calendar'), h('span',null,'Dernière activité',h('strong',null,lastActivityAt() ? fmtRelative(lastActivityAt()) : 'Aucune'))))),
      PV.store.isDemo()
        ? h('button', {
            class: 'chip', style: { marginTop: '8px', color: 'var(--gold-300)' },
            onclick: () => {
              PV.store.setPref('demo', false);
              PV.store.reset();
              toast('Données de démonstration effacées.');
              PV.router.render();
            }
          }, icon('info'), 'Données de démonstration — effacer')
        : null
    ));

    wrap.appendChild(nextStepCard(rec, eng));
    wrap.appendChild(PV.agendaView.shortcut('focus'));
    wrap.appendChild(h('button', { class: 'hub-action', type: 'button', onclick: () => PV.router.go('/parcours') },
      icon('crown'), h('strong', null, 'Parcours des douze tribus'), icon('chevron')));
    wrap.appendChild(masteryCard(kpi, range));
    wrap.appendChild(levelStrip());
    wrap.appendChild(engagementCard(eng));
    wrap.appendChild(h('button', { class: 'hub-action', type: 'button', onclick: () => PV.router.go('/connexion') },
      icon('gift'), h('strong', null, 'Partager et inviter'), icon('chevron')));
    if (!PV.store.state.prefs.diagnosticDone) {
      wrap.appendChild(h('button', { class: 'btn btn-quiet focus-diagnostic', onclick: () => PV.onboarding.start(false) }, 'Faire le point sur mes habitudes'));
    }
    if (rec.kind !== 'jouer') {
      wrap.appendChild(h('section', { class: 'panel focus-play' },
        h('span', { class: 'lead-icon', html: icon('trophy') }),
        h('h3', { class: 'grow' }, 'Prêt pour un défi ?'),
        h('button', { class: 'btn btn-ghost', onclick: () => PV.router.go('/defi') }, icon('play'), 'Jouer')
      ));
    }
    wrap.appendChild(h('button', { class: 'hub-action focus-bible-action', type: 'button', onclick: () => PV.bibleHub.enter('/focus') },
      icon('book'), h('strong', null, 'Lire la Bible'), icon('chevron')));
    view.appendChild(wrap);
  }

  function lastActivityAt() {
    const a = PV.store.attempts.concat(PV.store.activities);
    return a.length ? Math.max(...a.map((x) => x.at)) : null;
  }

  PV.screens = PV.screens || {};
  PV.screens.focus = render;
  PV.screens.openingVerse = verseModal;
  PV.screens.focusModals = { acquis: acquisModal, engagement: engagementModal, verse: verseModal };
})(window.PV = window.PV || {});



