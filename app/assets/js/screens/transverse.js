/* PRO VERSETS+ — écrans transverses : profil, notifications, paramètres, données de démonstration */
(function (PV) {
  'use strict';
  const { h, icon, fmtDate, fmtRelative, plural, rng, addDays, startOfDay } = PV.util;
  const { toast } = PV.ui;

  const APP_VERSION = '2.51.2';

  /* ---------- Profil ---------- */
  function profil() { PV.passes.open(); }
  function editProfile() {
    const st = PV.store.state;
    const level = Math.floor(PV.store.attempts.length / 20) + 1;
    const body = h('div', null,
      h('div', { class: 'row-center', style: { gap: '14px' } },
        h('span', { class: 'avatar-btn big' }, PV.app.initialOf(st.profile.name)),
        h('div', { class: 'grow' },
          h('div', { style: { fontWeight: '700', fontSize: 'var(--fs-md)' } }, st.profile.name),
          h('div', { class: 'tiny dim' }, `Niveau ${level} · ${st.attempts.length} évaluations · membre depuis ${fmtDate(st.profile.createdAt)}`))
      ),
      h('label', { class: 'field' }, h('span', null, 'Nom affiché'),
        h('input', {
          class: 'input', type: 'text', maxlength: '24', value: st.profile.name,
          onchange: (e) => {
            const v = e.target.value.trim() || 'Invité';
            PV.store.setProfile({ name: v });
            toast('Profil mis à jour.');
            PV.app.renderHeader({});
          }
        })
      ),
      h('div', { class: 'section-label' }, 'Repères'),
      h('div', { class: 'split-kpi' },
        PV.ui.statChip('Passages maîtrisés', String(PV.mastery.masteredCountAt(Date.now()))),
        PV.ui.statChip('Engagements', String(st.engagements.length))
      ),
      h('div', { class: 'section-label' }, 'Préférences'),
      h('button', { class: 'drill', onclick: () => { PV.modal.closeAll(); PV.router.go('/compte'); } },
        icon('user'), h('span', { class: 'grow' }, PV.online.account ? 'Mon compte · ' + PV.online.account.pseudo : 'Créer un compte ou se connecter')),
      h('button', { class: 'drill', onclick: () => { PV.modal.closeAll(); PV.router.go('/parametres'); } },
        icon('settings'), h('span', { class: 'grow' }, 'Paramètres, accessibilité et données'), h('span', { class: 'chev', html: icon('chevron') })),
      h('p', { class: 'tiny dim', style: { marginTop: '12px' } },
        'Le profil s’ouvre en modale : aucun cinquième onglet n’est ajouté à la navigation.')
    );

    PV.modal.open({
      title: 'Profil',
      period: 'Profil de jeu',
      body,
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  /* ---------- Notifications ---------- */
  function notifications() {
    const reviews = PV.screens.reviewEntries();
    const eng = PV.store.activeEngagement();
    const items = [];
    const reminder=PV.passes?.notice();
    if(reminder)items.push({icon:'bell',title:'Mon abonnement',text:reminder,action:()=>{PV.modal.closeAll();PV.passes.open(7)}});
    for (const task of PV.studyPlans.reminders()) {
      items.push({icon:'bell',title:task.title,text:'Activité programmée à traiter.',
        action:()=>{ PV.modal.closeAll(); PV.router.go('/bible/agenda?date='+PV.studyPlans.localDate(task.at)); }});
    }
    if (eng) {
      const p = PV.analytics.engagementProgress(eng);
      if (p.remainingDays <= 3) {
        items.push({ icon: 'calendar', title: 'Échéance proche', text: `Engagement : ${p.remainingDays} jour(s) restant(s), ${p.mastered}/${p.target} maîtrisés.`, action: () => { PV.modal.closeAll(); PV.router.go('/avancer/engagement/' + eng.id); } });
      }
    }
    if (reviews.length) {
      items.push({ icon:'refresh', title:reviews.length + (reviews.length===1?' passage à revoir':' passages à revoir'),
        text:'Voir les passages et préparer une séance.', action:()=>{PV.modal.closeAll();PV.screens.reviewList(reviews);} });
    }
    const losses = PV.store.events.filter((e) => e.type === 'mastery_loss').slice(-3).reverse();
    for (const l of losses) {
      const p = PV.store.getPassage(l.passageId);
      if (p) items.push({ icon: 'arrowDown', title: `Maîtrise en recul · ${p.ref}`, text: `Revenu dans À renforcer ${fmtRelative(l.at)}.`, action: () => { PV.modal.closeAll(); PV.bibleHub.passageSheet(p); } });
    }

    PV.modal.open({
      title: 'Notifications',
      period: items.length ? `${items.length} événement(s) réel(s)` : 'Aucune alerte',
      body: items.length
        ? h('div', { class: 'list' }, items.map((it) => h('button', { class: 'row', onclick: it.action },
            h('span', { class: 'lead-icon', style: { width: '32px', height: '32px' }, html: icon(it.icon) }),
            h('span', { class: 'grow' },
              h('span', { class: 'title', style: { display: 'block' } }, it.title),
              h('span', { class: 'sub', style: { display: 'block' } }, it.text)),
            h('span', { class: 'chev', html: icon('chevron') }))))
        : h('div', { class: 'empty', style: { padding: '20px 0' } },
            h('div', { class: 'glyph', html: icon('bell') }),
            h('h3', null, 'Rien à signaler'),
            h('p', null, 'Le badge n’apparaît que pour un événement réel.'))
      ,
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Fermer')]
    });
  }

  /* ---------- Paramètres ---------- */
  function readingSettings() {
    const select = h('select', { class: 'select' });
    const notice = h('p', { class: 'tiny dim' });
    function refreshVoices() {
      PV.util.clear(select);
      const list = PV.voice.voices();
      const wanted = PV.store.state.prefs.readingVoice;
      select.append(h('option', { value: '' }, 'Voix automatique'), ...list.map((voice) =>
        h('option', { value: voice.voiceURI }, voice.name + ' · ' + voice.lang)));
      select.value = list.some((voice) => voice.voiceURI === wanted) ? wanted : '';
      notice.textContent = list.length ? '' : 'Les voix installées sur cet appareil s’afficheront ici.';
    }
    select.addEventListener('change', () => PV.store.setPref('readingVoice', select.value));
    const rate = h('select', { class: 'select', onchange: (event) => PV.store.setPref('readingRate', Number(event.target.value)) },
      [[.8,'Douce'],[1,'Naturelle'],[1.15,'Plus rapide']].map(([value,name]) =>
        h('option', { value:String(value), selected:Number(PV.store.state.prefs.readingRate) === value }, name)));
    const synth = window.speechSynthesis;
    refreshVoices();
    synth?.addEventListener('voiceschanged', refreshVoices);
    const entry = PV.modal.open({
      title: 'Lecture vocale',
      body: h('div', { class: 'game-option-stack' },
        h('label', { class: 'field' }, h('span', null, 'Voix de lecture'), select), notice,
        h('label', { class: 'field' }, h('span', null, 'Vitesse de lecture'), rate),
        PV.voice.readButton('Que ce livre de la loi ne s’éloigne point de ta bouche. Médite-le jour et nuit.', 'Écouter un aperçu')),
      footer: h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.close(entry) }, 'Terminé'),
      onClose: () => {
        synth?.removeEventListener('voiceschanged', refreshVoices);
        PV.voice.stopSpeaking();
      }
    });
  }


  function parametres() {
    PV.app.renderHeader({});
    const view = document.getElementById('view');
    PV.util.clear(view);
    const prefs = PV.store.state.prefs;

    const wrap = h('div', null,
      h('div', { class: 'row-between', style: { marginBottom: '10px' } },
        h('span'), // retour : bouton rond de l’en-tête
        h('span', { class: 'tiny dim' }, `v${APP_VERSION}`)
      ),
      h('h1', { style: { fontSize: 'var(--fs-xl)' } }, 'Paramètres'),
      h('p', { class: 'explain', style: { marginTop: '4px' } }, 'Choisissez une rubrique pour ouvrir ses réglages.')
    );

    let settingsBody;
    function group(title, glyph) {
      settingsBody = h('div');
      wrap.appendChild(h('details', { class: 'settings-group' },
        h('summary', { class: 'hub-action' }, icon(glyph), h('strong', null, title), icon('chevron')),
        settingsBody));
    }
    wrap.appendChild(h('button', { class:'hub-action', type:'button', onclick:() => PV.play.settings() },
      icon('settings'), h('strong', null, 'Réglages du jeu'), icon('chevron')));

    wrap.appendChild(h('button', { class:'hub-action', type:'button', style:{marginTop:'9px'}, onclick:()=>PV.router.go('/progression') },
      icon('chart'), h('strong', null, 'Ma progression et mes statistiques'), icon('chevron')));

    // Microphone
    group('Microphone et reconnaissance', 'mic');
    settingsBody.appendChild(h('div', { class: 'panel flat', style: { padding: '14px' } },
      h('div', { class: 'row-between' },
        h('div', null,
          h('div', { class: 'small' }, PV.voice.available() ? 'Reconnaissance vocale disponible' : 'Reconnaissance vocale indisponible'),
          h('div', { class: 'tiny dim', style: { marginTop: '2px' } }, PV.voice.available() ? 'Français (fr-FR), transcription en direct.' : PV.voice.reasonUnavailable())),
        h('span', { class: 'badge plain', style: { color: PV.voice.available() ? 'var(--success)' : 'var(--warn)' } },
          PV.voice.available() ? 'Prêt' : 'Repli')
      ),
      h('button', {
        class: 'btn btn-ghost btn-block', style: { marginTop: '12px' },
        onclick: async () => {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach((t) => t.stop());
            toast('Microphone autorisé.');
          } catch (e) {
            toast('Permission refusée ou micro absent.');
          }
        }
      }, icon('mic'), 'Tester la permission')
    ));

    // Aides et guidage
    group('Aides et guidage', 'info');
    settingsBody.appendChild(h('div', { class: 'panel flat', style: { padding: '14px' } },
      h('div', { class: 'switch-row' },
        h('div', { class: 'grow' },
          h('div', { class: 'small' }, 'Chrono global du Parcours'),
          h('div', { class: 'tiny dim' }, 'Réglez le format et la durée dans les options de la partie.')),
        h('span', { class: 'small' }, 'Par partie')),
      h('div', { class: 'switch-row' },
        h('div', { class: 'grow' },
          h('div', { class: 'small' }, 'Aides à l’écran'),
          h('div', { class: 'tiny dim' }, 'Encarts d’explication affichés une fois par écran.')),
        h('button', {
          class: 'switch', role: 'switch', 'aria-checked': prefs.help !== false ? 'true' : 'false',
          'aria-label': 'Aides à l’écran',
          onclick: (e) => {
            const next = prefs.help === false;
            PV.store.setPref('help', next);
            e.currentTarget.setAttribute('aria-checked', next ? 'true' : 'false');
            toast(next ? 'Aides réactivées.' : 'Aides masquées.');
          }
        })),
      h('div', { class: 'action-row', style: { marginTop: '10px' } },
        h('button', {
          class: 'btn btn-ghost btn-sm',
          onclick: () => { PV.modal.closeAll(); PV.guide.start('bienvenue'); }
        }, icon('info'), 'Revoir la visite'),
        h('button', {
          class: 'btn btn-ghost btn-sm',
          onclick: () => { PV.modal.closeAll(); if (PV.onboarding) PV.onboarding.start(true); }
        }, icon('target'), 'Refaire le point'),
        h('button', {
          class: 'btn btn-ghost btn-sm',
          onclick: () => {
            PV.store.state.flags.guides = {};
            PV.store.save();
            toast('Aides réinitialisées : elles réapparaîtront.');
          }
        }, icon('refresh'), 'Réafficher les aides'))
    ));

    // Traduction
    group('Traduction biblique', 'book');
    settingsBody.appendChild(h('label', { class: 'field', style: { marginTop: '0' } },
      h('select', {
        class: 'select',
        onchange: (e) => PV.store.setPref('translation', e.target.value)
      },
        h('option', { value: 'ls1910', selected: prefs.translation === 'ls1910' }, 'Louis Segond 1910 (corpus actuel)')
      )
    ));

    // Données
    group('Données et confidentialité', 'lock');
    settingsBody.appendChild(h('div', { class: 'panel flat', style: { padding: '14px' } },
      h('div', { class: 'row-between' },
        h('span', { class: 'small' }, 'Stockage local'),
        h('span', { class: 'badge plain', style: { color: PV.store.storageOK ? 'var(--success)' : 'var(--warn)' } },
          PV.store.storageOK ? 'Actif' : 'Indisponible')),
      h('p', { class: 'tiny dim', style: { marginTop: '6px' } },
        `${PV.store.attempts.length} tentatives · ${PV.store.sessions.length} séances · ${PV.store.activities.length} mesures de temps. Aucune donnée n’est envoyée à un serveur.`),
      h('p', { class: 'tiny dim', style: { marginTop: '4px' } },
        'Les audios bruts ne sont pas conservés : seules les transcriptions et les notes sont historisées.'),
      h('div', { class: 'action-row', style: { marginTop: '12px' } },
        h('button', { class: 'btn btn-ghost btn-sm', onclick: exportData }, icon('download'), 'Exporter ma progression')
      ),
      prefs.demo ? h('button', { class: 'btn btn-ghost btn-sm btn-block', style: { marginTop: '8px' }, onclick: () => { PV.store.setPref('demo', false); PV.store.reset(); toast('Données de démonstration effacées.'); PV.router.go('/focus'); } }, 'Effacer les données de démonstration') : null
    ));

    settingsBody.appendChild(h('button', {
      class: 'btn btn-danger btn-block', style: { marginTop: '18px' },
      onclick: async () => {
        const ok = await PV.modal.confirm({
          title: 'Réinitialiser toutes les données ?',
          text: 'Tentatives, engagements, séances et maîtrise seront supprimés de cet appareil. Cette action est irréversible.',
          confirmLabel: 'Tout effacer',
          danger: true
        });
        if (ok) { PV.store.reset(); toast('Données effacées.'); PV.router.go('/focus'); }
      }
    }, icon('trash'), 'Réinitialiser mes données'));

    wrap.appendChild(h('p', { class: 'tiny dim tc', style: { marginTop: '14px' } },
      `PRO VERSETS+ v${APP_VERSION} · ${PV.store.allPassages().length} passages · Louis Segond 1910`));

    view.appendChild(wrap);
  }

  function exportData(archive) {
    try {
      const blob = new Blob([typeof archive === 'string' ? archive : PV.store.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: `pro-versets-plus-sauvegarde-${new Date().toISOString().slice(0, 10)}.json` });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Sauvegarde exportée.');
    } catch (e) { toast('Export impossible.'); }
  }

  function importData(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const ok = await PV.modal.confirm({
          title: 'Importer cette sauvegarde ?',
          text: 'Les données actuelles seront remplacées par celles du fichier.',
          confirmLabel: 'Importer'
        });
        if (!ok) return;
        PV.store.importJSON(reader.result);
        toast('Sauvegarde importée.');
        PV.router.go('/focus');
      } catch (e) {
        toast(e.message || 'Fichier invalide.');
      }
    };
    reader.readAsText(file);
  }

  /* ---------- Données de démonstration ---------- */
  function chargerDemo() {
    const passages = PV.store.allPassages().slice().sort((a, b) => a.rank - b.rank).slice(0, 60);
    if (!passages.length) { toast('Corpus indisponible.'); return; }
    const rand = rng(20261129);
    const now = Date.now();
    const attempts = [];
    const activities = [];
    const sessions = [];

    const patterns = [
      { id: 'mastered', share: 0.42 },
      { id: 'weak', share: 0.18 },
      { id: 'learning', share: 0.29 },
      { id: 'stale', share: 0.06 },
      { id: 'fresh', share: 0.05 }
    ];

    function pushAttempt(passageId, type, at, score) {
      attempts.push({
        id: 'att_demo_' + attempts.length,
        at,
        passageId,
        type,
        level: score >= 9 ? 'moyen' : 'facile',
        score,
        max: 10,
        fidelity: Math.min(100, score * 9 + Math.round(rand() * 8)),
        transcript: '',
        expected: '',
        source: rand() > 0.35 ? 'defi' : 'engagement',
        durationMs: 12000 + Math.round(rand() * 9000)
      });
    }

    let cursor = 0;
    for (const pat of patterns) {
      const count = Math.round(passages.length * pat.share);
      for (let i = 0; i < count && cursor < passages.length; i++, cursor++) {
        const p = passages[cursor];
        const a = p.id;
        if (pat.id === 'mastered') {
          pushAttempt(a, 'recitation', addDays(now, -72 + Math.round(rand() * 6)), 9 + Math.round(rand()));
          pushAttempt(a, 'recitation', addDays(now, -50 + Math.round(rand() * 6)), 9 + Math.round(rand()));
          pushAttempt(a, 'recitation', addDays(now, -34 + Math.round(rand() * 6)), 9 + Math.round(rand()));
          pushAttempt(a, 'reference', addDays(now, -30 + Math.round(rand() * 5)), 8 + Math.round(rand() * 2));
          if (rand() > 0.3) pushAttempt(a, 'recitation', addDays(now, -9 + Math.round(rand() * 5)), 9 + Math.round(rand()));
          if (rand() > 0.5) pushAttempt(a, 'reference', addDays(now, -20 + Math.round(rand() * 8)), 8 + Math.round(rand() * 2));
        } else if (pat.id === 'weak') {
          pushAttempt(a, 'recitation', addDays(now, -60 + Math.round(rand() * 5)), 9 + Math.round(rand()));
          pushAttempt(a, 'recitation', addDays(now, -46 + Math.round(rand() * 5)), 9 + Math.round(rand()));
          pushAttempt(a, 'recitation', addDays(now, -35 + Math.round(rand() * 4)), 9);
          pushAttempt(a, 'recitation', addDays(now, -4 + Math.round(rand() * 3)), 4 + Math.round(rand() * 3));
        } else if (pat.id === 'learning') {
          pushAttempt(a, 'recitation', addDays(now, -24 + Math.round(rand() * 10)), 6 + Math.round(rand() * 3));
          if (rand() > 0.4) pushAttempt(a, 'recitation', addDays(now, -12 + Math.round(rand() * 8)), 7 + Math.round(rand() * 3));
        } else if (pat.id === 'stale') {
          pushAttempt(a, 'recitation', addDays(now, -120 + Math.round(rand() * 5)), 9 + Math.round(rand()));
          pushAttempt(a, 'recitation', addDays(now, -104 + Math.round(rand() * 5)), 9 + Math.round(rand()));
          pushAttempt(a, 'recitation', addDays(now, -92 + Math.round(rand() * 4)), 9);
        } else {
          pushAttempt(a, 'recitation', addDays(now, -3 + Math.round(rand() * 2)), 5 + Math.round(rand() * 3));
        }
      }
    }

    attempts.sort((x, y) => x.at - y.at);

    // Activités et séances cohérentes avec les tentatives
    const byDay = new Map();
    for (const a of attempts) {
      const k = PV.util.dayKey(a.at);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(a);
    }
    let i = 0;
    for (const [k, list] of byDay) {
      const total = list.length;
      activities.push({
        id: 'act_demo_' + i++, at: list[0].at, ms: total * (120000 + Math.round(rand() * 90000)),
        kind: list[0].source === 'engagement' ? 'evaluation' : 'defi'
      });
      if (rand() > 0.55) {
        activities.push({ id: 'act_demo_' + i++, at: list[0].at - 3600000, ms: 300000 + Math.round(rand() * 600000), kind: 'entrainement' });
      }
      sessions.push({
        id: 'ses_demo_' + sessions.length,
        at: list[0].at,
        mode: list[0].source === 'engagement' ? 'engagement' : 'solo',
        level: 'moyen',
        engagementId: null,
        questions: list.map((a) => ({ passageId: a.passageId, type: a.type, score: a.score, playerId: 'p1' })),
        players: [{ name: PV.store.state.profile.name, score: list.reduce((s, a) => s + a.score, 0) }],
        durationMs: total * 180000
      });
    }

    const st = PV.store.state;
    st.attempts = attempts;
    st.activities = activities;
    st.sessions = sessions;
    st.events = PV.mastery.recomputeEvents(attempts);
    st.engagements = [
      {
        id: 'eng_demo_1',
        title: 'Maîtriser 10 passages',
        target: 10,
        passageIds: passages.slice(0, 10).map((p) => p.id),
        start: addDays(now, -18),
        end: addDays(now, 3),
        createdAt: addDays(now, -18),
        status: 'actif'
      },
      {
        id: 'eng_demo_2',
        title: 'Psaumes et promesses',
        target: 5,
        passageIds: passages.slice(10, 15).map((p) => p.id),
        start: addDays(now, -60),
        end: addDays(now, -30),
        createdAt: addDays(now, -60),
        status: 'termine'
      }
    ];
    st.prefs.demo = true;
    PV.store.save();
    PV.store.emit('demo');
    toast('Jeu de démonstration chargé (identifié comme tel).');
    PV.router.go('/focus');
    PV.router.render();
  }

  PV.screens = PV.screens || {};
  PV.screens.parametres = parametres;
  PV.screens.transverse = { profil, editProfile, notifications, chargerDemo, exportData, importData, APP_VERSION };
})(window.PV = window.PV || {});


