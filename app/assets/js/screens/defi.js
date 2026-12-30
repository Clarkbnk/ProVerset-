/* PRO VERSETS+ — Défi : arène, choix du mode, réglages de partie */
(function (PV) {
  'use strict';
  const { h, icon, fmtDate, fmtRelative, plural, query } = PV.util;
  const { toast } = PV.ui;

  const challengeDefaults = {
    gameMode: 'text', format: 'classique', timerMs: 180000, level: 'facile',
    questionsPerPlayer: 5, rounds: 3
  };
  const journeyDefaults = { format: 'chrono', timerMs: 140000 };
  const challengePreferences = 'gameChallenge';
  const journeyPreferences = 'gameParcours';

  function preferences(key) {
    return {
      ...(key === journeyPreferences ? journeyDefaults : challengeDefaults),
      ...PV.store.state.prefs[key]
    };
  }

  function savePreference(key, field, value) {
    PV.store.setPref(key, { ...PV.store.state.prefs[key], [field]: value });
  }

  function startChallenge(mode = 'solo', options = {}) {
    return start({ ...preferences(challengePreferences), mode,
      challengers:options.challengers, passageIds:options.passageIds, engagementId:options.engagementId }, options.replace);
  }

  function startParcours(replace = false) {
    return start({ ...preferences(journeyPreferences), mode: 'solo', parcours: true,
      gameMode: 'text' }, replace);
  }

  function render() {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);

    const eng = PV.store.activeEngagement();
    const last = PV.store.sessions.filter(s => PV.analytics.sessionKind(s) === 'defi')
      .sort((a, b) => b.at - a.at)[0];

    const wrap = h('div', { class:'hub-card-stack' });
    wrap.appendChild(PV.ui.rootChrome());
    wrap.appendChild(h('header', { class: 'study-banner challenge-banner' },
      h('h1', null, icon('trophy'), 'Défi'),
      h('button', { class:'orb-btn pv-hub-game-settings', type:'button', 'aria-label':'Réglages du jeu',
        onclick:() => PV.play.settings('defi') }, icon('settings')),
      h('p', null, 'Prêt à relever le défi ?')
    ));
    wrap.appendChild(h('section', { class: 'arena-card challenge-entry' },
      h('span', { class: 'crown', html: icon('crown') }),
      h('h2', null, 'Entrer dans l’arène'),
      h('p', null, 'Joue, défie-toi et mesure ta maîtrise.'),
      h('button', { class: 'btn btn-primary', type:'button', onclick: () => startChallenge() }, icon('play'), 'Jouer en solo'),
      h('div', { class: 'challenge-modes challenge-modes-in-card' },
        h('button', { class: 'btn btn-ghost', type:'button', onclick: () => friends(), 'aria-haspopup':'dialog' }, icon('users'), 'Entre amis'),
        h('button', { class: 'btn btn-ghost', type:'button', onclick: () => PV.social.create('challenge'), 'aria-haspopup':'dialog' },
          icon('route'), 'À distance'))
    ));

    wrap.appendChild(PV.kids.entry());

    if (eng) {
      const prog = PV.analytics.engagementProgress(eng);
      wrap.appendChild(h('button', {
        class: 'panel tappable', type: 'button',
        style: { width: '100%', textAlign: 'left', border: '0', color: 'inherit', font: 'inherit' },
        onclick: () => PV.router.go('/defi/modes?engagement=' + eng.id)
      },
        h('div', { class: 'card-head' },
          h('span', { class: 'lead-icon', html: icon('target') }),
          h('h3', { class: 'grow' }, 'Évaluer mon engagement'),
          h('span', { class: 'chev dim', html: icon('chevron') })
        ),
        h('div', { class: 'row-between' },
          h('span', { class: 'explain' }, `${prog.mastered}/${prog.target} maîtrisés · test noté sur ces passages`),
          h('span', { class: 'btn btn-ghost btn-sm' }, 'Me tester')
        )
      ));
    }

    if (last) {
      const best = last.players && last.players.length ? last.players.slice().sort((a, b) => b.score - a.score)[0] : null;
      wrap.appendChild(h('button', {
        class: 'panel tappable flat', type: 'button',
        style: { width: '100%', textAlign: 'left', border: '0', color: 'inherit', font: 'inherit' },
        onclick: () => PV.router.go('/defi/rapport/' + last.id)
      },
        h('div', { class: 'row-between' },
          h('div', null,
            h('div', { class: 'tiny dim' }, 'Dernier défi'),
            h('div', { style: { fontWeight: '650', marginTop: '2px' } },
              best ? `${best.name} · ${best.score} pts` : 'Série terminée'),
            h('div', { class: 'tiny dim', style: { marginTop: '2px' } }, `${PV.analytics.sessionLabel(last)} · ${fmtRelative(last.at)} · ${(last.questions || []).length} questions`)
          ),
          h('span', { class: 'chev dim', html: icon('chevron') })
        )
      ));
    }

    wrap.appendChild(h('div', { class: 'stack-2' },
      h('button', { class: 'row', style: { padding: '11px 2px' }, onclick: conseil },
        h('span', { class: 'lead-icon', style: { width: '30px', height: '30px' }, html: icon('sparkle') }),
        h('span', { class: 'grow' },
          h('span', { class: 'title', style: { display: 'block' } }, 'Conseil du jour'),
          h('span', { class: 'sub', style: { display: 'block' } }, 'Une suggestion liée à vos passages à renforcer')),
        h('span', { class: 'chev', html: icon('chevron') })
      ),
      h('button', { class: 'row', style: { padding: '11px 2px' }, onclick: () => PV.router.go('/parcours') },
        h('span', { class: 'lead-icon', style: { width: '30px', height: '30px' }, html: icon('crown') }),
        h('span', { class: 'grow' },
          h('span', { class: 'title', style: { display: 'block' } }, 'Parcours des douze tribus'),
          h('span', { class: 'sub', style: { display: 'block' } }, `${PV.store.tribesState('motsref').balance} étoiles · ${PV.tribes.TRIBES[PV.store.tribesState('motsref').tribeIndex].name}`)),
        h('span', { class: 'chev', html: icon('chevron') })
      )
    ));

    view.appendChild(wrap);
  }

  function conseil() {
    const weak = PV.mastery.weakPassages();
    const target = weak[0];
    const text = weak.length
      ? `Vous avez ${weak.length} ${plural(weak.length, 'passage à renforcer', 'passages à renforcer')}. Commencez par ${target.passage.ref} : une réévaluation notée suffit à confirmer ou à corriger le statut.`
      : 'Aucun passage à renforcer. Choisissez un niveau Pro pour éprouver votre exactitude sur des passages déjà maîtrisés.';
    PV.modal.open({
      title: 'Conseil du jour',
      period: 'Suggestion secondaire, sans caractère obligatoire',
      body: h('div', null,
        h('p', { class: 'explain' }, text),
        weak.length ? h('button', {
          class: 'drill', style: { marginTop: '14px' },
          onclick: () => {
            PV.modal.closeAll();
            PV.router.go('/avancer/entrainement?ids=' + weak.slice(0, 3).map((w) => w.passage.id).join(','));
          }
        }, icon('eye'), h('span', { class: 'grow' }, 'S’entraîner sans note sur ces passages'), h('span', { class: 'chev', html: icon('chevron') })) : null
      ),
      footer: [h('button', { class: 'btn btn-primary btn-block', onclick: () => PV.modal.closeAll() }, 'Compris')]
    });
  }

  /* ---------- Choix du mode + réglages ---------- */
  function journeyConfig() {
    const track = 'motsref';
    const tribe = PV.tribes.tribeForBalance(PV.store.tribesState(track).balance);
    return { track, tribe, level: PV.tribes.tierGroup(tribe) };
  }

  function readPortrait(file) {
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(file);
      const image=new Image();
      image.onload=()=>{
        try {
          const side=Math.min(image.naturalWidth,image.naturalHeight);
          const canvas=document.createElement('canvas');
          canvas.width=canvas.height=320;
          const ctx=canvas.getContext('2d');
          ctx.fillStyle='#152944';
          ctx.fillRect(0,0,320,320);
          ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,320,320);
          resolve(canvas.toDataURL('image/jpeg',.85));
        } catch (error) { reject(error); }
        finally { URL.revokeObjectURL(url); }
      };
      image.onerror=()=>{ URL.revokeObjectURL(url); reject(Error('Image illisible')); };
      image.src=url;
    });
  }

  function editChallenger(player, position, onCommit) {
    const draft={...player};
    const preview=h('div',{class:'pv-challenger-preview'});
    const display=h('p',{class:'game-option-hint',role:'status'});
    const name=h('input',{class:'input',type:'text',maxlength:18,value:draft.name,required:true});
    function commit(value) {
      PV.modal.close(entry);
      onCommit(value);
    }
    const save=h('button',{class:'btn btn-primary btn-block',type:'button',onclick:()=>{
      const trimmed=name.value.trim();
      if (trimmed) commit({...draft,name:trimmed});
      else name.focus();
    }},'Enregistrer');
    const picture=(portrait,photo)=>{
      draft.portrait=portrait;
      draft.photo=photo;
      preview.replaceChildren(PV.ui.avatar(name.value.trim() || draft.name,{size:66,portrait,photo}));
    };
    const file=h('input',{type:'file',accept:'image/*',class:'sr-only',tabindex:'-1',
      'aria-label':'Photo du challenger',onchange:async()=>{
        if (!file.files[0] || save.disabled) return;
        save.disabled=true;
        display.textContent='Préparation de la photo…';
        try {
          picture(null,await readPortrait(file.files[0]));
          display.textContent='Photo prête.';
        } catch {
          display.textContent='Cette photo n’a pas pu être ouverte. Essayez une autre image.';
        } finally {
          save.disabled=false;
          file.value='';
        }
      }});
    name.addEventListener('input',()=>picture(draft.portrait,draft.photo));
    name.addEventListener('keydown',event=>{
      if (event.key==='Enter' && !event.isComposing) { event.preventDefault(); save.click(); }
    });
    const portraits=[0,1,2,3].map(id=>h('button',{
      class:'btn btn-ghost',type:'button','aria-label':'Choisir le portrait '+(id+1),onclick:()=>{
        picture(id,null);
        display.textContent='Portrait '+(id+1)+' sélectionné.';
      }
    },PV.ui.avatar(String(id+1),{size:40,portrait:id})));
    const auto=options=>{
      picture(options[position % options.length],null);
      display.textContent='Portrait choisi automatiquement.';
    };
    const entry=PV.modal.open({title:'Fiche du challenger',backdropDismiss:false,focus:false,
      body:h('div',{class:'game-option-stack pv-challenger-editor'},preview,
        h('label',{class:'field'},'Nom du challenger',name),
        h('button',{class:'btn btn-ghost',type:'button',onclick:()=>file.click()},'Choisir une photo du téléphone'),file,
        h('fieldset',{class:'game-option-group'},h('legend',null,'Portraits de l’application'),h('div',{class:'pv-portrait-options'},portraits)),
        h('fieldset',{class:'game-option-group'},h('legend',null,'Choix automatique'),
          h('div',{class:'pv-challenger-actions'},
            h('button',{class:'btn btn-ghost',type:'button',onclick:()=>auto([1,3])},'Féminin'),
            h('button',{class:'btn btn-ghost',type:'button',onclick:()=>auto([0,2])},'Masculin'))),
        display,
        h('div',{class:'pv-challenger-actions'},
          h('button',{class:'btn btn-quiet',type:'button',onclick:()=>{picture(null,null);display.textContent='Initiales sélectionnées.';}},'Utiliser les initiales'),
          h('button',{class:'btn btn-quiet',type:'button',onclick:()=>commit(null)},'Retirer le joueur'))),
      footer:save});
    picture(draft.portrait,draft.photo);
  }

  function friends(replace = false) {
    const players=[];
    const list=h('ol',{class:'pv-challenger-list','aria-label':'Challengers inscrits'});
    const status=h('p',{class:'game-option-hint',role:'status'});
    const input=h('input',{class:'input',type:'text',autocomplete:'off',maxlength:18,enterkeyhint:'next',
      'aria-label':'Nom du challenger',placeholder:'Nom du challenger'});
    const form=h('form',{class:'pv-challenger-input'},input,
      h('button',{class:'btn btn-ghost',type:'submit'},'Ajouter'));
    const launch=h('button',{class:'btn btn-primary btn-block',type:'button',disabled:true,onclick:()=>{
      if (launch.disabled) return;
      if (input.value.trim() && players.length<4) add(false);
      if (players.length<2) return;
      launch.disabled=true;
      if (!startChallenge('amis',{challengers:players,replace})) launch.disabled=false;
    }},icon('play'),'Lancer le défi');
    function renderList() {
      PV.util.clear(list);
      players.forEach((player,index)=>{
        const portrait=player.photo || Number.isInteger(player.portrait)
          ? PV.ui.avatar(player.name,{size:40,portrait:player.portrait,photo:player.photo})
          : h('span',{class:'pv-challenger-empty','aria-hidden':'true'},icon('user'));
        list.append(h('li',null,h('button',{class:'pv-challenger-row',type:'button',
          'aria-label':'Fiche de '+player.name,'aria-haspopup':'dialog',onclick:()=>{
            editChallenger(player,index,next=>{
              if(next)players[index]=next;
              else players.splice(index,1);
              renderList();
              const target=list.children[Math.min(index,list.children.length-1)]?.firstElementChild || input;
              target.focus({preventScroll:true});
            });
          }},portrait,h('strong',null,player.name),icon('chevron'))));
      });
      launch.disabled=players.length<2;
      form.hidden=players.length===4;
      status.textContent=players.length===4?'4 challengers · places complètes':players.length+' / 4 challengers · 2 minimum';
    }
    function add(refocus) {
      const name=input.value.trim();
      if (!name || players.length>=4) return;
      players.push({name,portrait:null,photo:null});
      input.value='';
      renderList();
      if(refocus)(form.hidden ? launch : input).focus();
    }
    form.addEventListener('submit',event=>{event.preventDefault();add(true);});
    renderList();
    PV.modal.open({title:'Défi entre amis',className:'pv-friends-sheet',backdropDismiss:false,initialFocus:input,
      body:h('div',{class:'game-option-stack'},h('p',{class:'explain'},'Ajoutez les joueurs sur cet appareil. Entrée ajoute le nom saisi.'),
        form,status,list),footer:launch});
  }

  function renderModes() {
    const view = document.getElementById('view');
    PV.util.clear(view);
    const params = query();
    const eng = params.engagement && PV.store.engagementById(params.engagement);
    const passage = params.passage && PV.store.getPassage(params.passage);
    if (params.parcours === '1' && startParcours(true)) return;
    if (eng && startChallenge('engagement', { engagementId: eng.id, passageIds: eng.passageIds, replace: true })) return;
    if (passage && startChallenge('solo', { passageIds: [passage.id], replace: true })) return;
    if (params.mode === 'solo' && startChallenge('solo', {replace:true})) return;
    if (params.mode === 'amis') {
      render();
      friends(true);
      return;
    }
    if (PV.modal.stack.length) render();
    else PV.router.go('/defi',{replace:true});
  }

  function choices(label, options, selected, onSelect, style = '') {
    const buttons = options.map(([value, title, glyph, note]) => h('button', {
      type: 'button', class: 'game-choice', 'aria-pressed': String(value === selected),
      onclick: (event) => {
        buttons.forEach((button) => button.setAttribute('aria-pressed', String(button === event.currentTarget)));
        onSelect(value);
      }
    }, glyph ? h('span', { class: 'game-choice-icon', html: icon(glyph) }) : null,
      h('strong', null, title), note ? h('small', null, note) : null));
    return h('fieldset', { class: 'game-option-group ' + style },
      h('legend', null, label), h('div', { class: 'game-choice-grid' }, buttons));
  }

  function settingsSection(key, mode) {
    const parcours = key === journeyPreferences;
    const settings = preferences(key);
    const set = (field, value) => {
      settings[field] = value;
      savePreference(key, field, value);
    };
    const format = [['classique', 'Classique'], ['chrono', 'Contre-la-montre']];
    const durations = [[140000, '2 min 20'], [180000, '3 min'], [300000, '5 min']];
    const duration = choices('Temps pour la partie', durations, settings.timerMs, (value) => set('timerMs', value));
    duration.hidden = settings.format !== 'chrono';
    const formatOptions = choices('Format', format, settings.format, (value) => {
      set('format', value);
      duration.hidden = value !== 'chrono';
    });

    if (parcours) return h('div', { class:'game-option-stack' },
      h('p', { class:'game-option-hint' }, 'Solo · Mots & référence · difficulté définie par la tribu'),
      formatOptions, duration);

    const levels = ['facile', 'moyen', 'maitrise', 'pro'].map((level) => [level, PV.scoring.LEVEL_LABEL[level]]);
    const rounds = choices('Manches à deux joueurs', [[1,'1 manche'],[2,'2 manches'],[3,'3 manches']],
      settings.rounds, (value) => set('rounds', value));
    return h('div', { class:'game-option-stack' },
      choices('Type de jeu', [['text','Mots & référence','book'],['voice','Dictée vocale','mic']],
        settings.gameMode, (value) => set('gameMode', value)),
      choices('Difficulté', levels, settings.level, (value) => set('level', value)),
      formatOptions, duration,
      mode==='amis'?null:choices('Longueur en solo', [[5,'5 questions'],[8,'8 questions'],[10,'10 questions']],
        settings.questionsPerPlayer, (value) => set('questionsPerPlayer', value)),
      mode==='solo'?null:rounds);
  }

  function gameSettings(active, mode, session, trainingContext) {
    if(active==='remote')return h('p',{class:'game-option-hint'},'À distance · 5 questions · chrono partagé');
    if(active==='training'){
      const source=query();
      const exercise=trainingContext?.exercise||(session?.studyTest?'Test de maîtrise':PV.router.path==='/avancer/mots'?'Mots du passage':
        PV.router.path==='/avancer/reference'?'Retrouver la référence':'Entraînement biblique');
      const count=trainingContext?.count??(session?.learning?.passageIds || (source.ids||source.passage||'').split(',')).filter(Boolean).length;
      return h('div',{class:'game-option-stack'},h('h3',null,exercise),
        h('p',{class:'game-option-hint'},count?count+' passage'+(count===1?' sélectionné':'s sélectionnés'):
          session?.studyTest?'Vérifier tes connaissances sur les passages à renforcer.':'Travailler les passages de la séance.'));
    }
    return settingsSection(active==='parcours'?journeyPreferences:challengePreferences,mode);
  }


  function start(setup, replace = false) {
    const names = setup.mode === 'solo' || setup.mode === 'engagement'
      ? [PV.store.state.profile.name === 'Invité' ? 'Vous' : PV.store.state.profile.name]
      : setup.challengers.map((player)=>player.name);
    const journey = setup.parcours ? journeyConfig() : null;
    if (journey?.tribe >= 10) {
      PV.modal.open({ title: 'Palier indisponible',
        body: h('p', { class: 'explain' }, 'Ce palier attend davantage de questions validées.') });
      return false;
    }
    const session = PV.sessionEngine.build({
      mode: setup.mode,
      gameMode: setup.gameMode,
      level: journey?.level || setup.level,
      parcours: !!journey,
      track: journey?.track,
      tribe: journey?.tribe,
      playerNames: names,
      questionsPerPlayer: journey ? 5 : setup.questionsPerPlayer,
      rounds: setup.rounds,
      passageIds: setup.passageIds,
      engagementId: setup.engagementId,
      format: setup.format,
      hub: journey ? 'parcours' : 'defi',
      timerMs: setup.format === 'chrono' ? setup.timerMs : null,
      seed: Date.now()
    });

    if (!session.turns.length) {
      PV.modal.open({ title: 'Partie indisponible avec ces réglages',
        body: h('p', { class: 'explain' }, session.insufficient
          ? (journey ? 'Il manque des questions pour cette tribu.'
            : 'Il manque des questions à cette difficulté. Essayez un autre niveau ou un format plus court.')
          : 'Aucun passage disponible pour ces choix.') });
      return false;
    }
    if (setup.challengers) {
      session.players.forEach((player,index)=>{
        player.portrait=setup.challengers[index].portrait;
        player.photo=setup.challengers[index].photo;
      });
    }
    return PV.play.start(session, { immediate: !!journey, replace });
  }

  PV.screens = PV.screens || {};
  PV.screens.defi = render;
  PV.screens.modes = renderModes;
  PV.gameSetup = { settings:gameSettings, startParcours };
})(window.PV = window.PV || {});

