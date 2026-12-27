(function (PV) {
  'use strict';
  const { h, icon } = PV.util;
  const { api } = PV.online;
  const offerNames = { classique: 'Classique', premium: 'Premium' };
  const kindNames = { group: 'Groupe de suivi', challenge: 'Défi à distance', gift: 'Pass cadeau', quote: 'Citation biblique' };
  const titles = { group: 'Créer un groupe de suivi', challenge: 'Programmer un défi', gift: 'Offrir un pass', quote: 'Partager la citation' };
  const dateTime = value => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  const linkFor = id => PV.util.publicOrigin() + '/#/lien/' + id;
  const discoveryPDF = 'assets/guides/c-est-quoi-pro-versets-plus.pdf';
  const button = (label, onclick, primary = false) => h('button', { type: 'button', class: 'btn ' + (primary ? 'btn-primary' : 'btn-ghost'), onclick }, label);
  const field = (title, input) => h('label', { class: 'field' }, title, input);
  // App Store : aucun achat ni lien de paiement externe dans l’application iOS (règle 3.1.1).
  const isIOS = () => window.PV_NATIVE?.platform === 'ios';
  // Suppression de compte et signalements : servis par le backend auto-hébergé de l’application mobile.
  const moderationReady = () => Boolean(window.PV_NATIVE?.apiEndpoint);
  const reportReasons = [['inapproprie', 'Contenu choquant ou inapproprié'], ['harcelement', 'Harcèlement ou propos haineux'],
    ['spam', 'Spam ou arnaque'], ['autre', 'Autre raison']];
  const reportTargets = { title: 'Le titre', message: 'Le message', thanks: 'Le remerciement', goal: 'L’objectif' };
  const decisions = { rejete: 'Rejeté', retire: 'Contenu retiré', banni: 'Auteur exclu' };

  function reportButton(id, targets) {
    if (!moderationReady() || !id || !targets.length) return null;
    return h('button', { type: 'button', class: 'btn btn-quiet btn-sm pv-report', onclick: () => reportContent(id, targets) }, 'Signaler');
  }

  function reportContent(id, targets) {
    const target = h('select', { class: 'select' }, targets.map(value => h('option', { value }, reportTargets[value])));
    const reason = h('select', { class: 'select' }, reportReasons.map(([value, label]) => h('option', { value }, label)));
    const details = h('textarea', { class: 'input', maxLength: 500, rows: 3, placeholder: 'Précisez si besoin (facultatif)' });
    const form = h('form', { class: 'pv-online-form' },
      h('p', null, 'Le signalement est anonyme pour l’auteur. Notre équipe l’examine sous 24 heures : un contenu contraire aux règles est retiré et son auteur peut être exclu.'),
      targets.length > 1 ? field('Ce qui pose problème', target) : null,
      field('Motif', reason), field('Détails', details),
      h('button', { type: 'submit', class: 'btn btn-primary' }, 'Envoyer le signalement'));
    const entry = PV.modal.open({ title: 'Signaler ce contenu', body: form });
    form.addEventListener('submit', action(form,
      () => api('report', { id, target: targets.length > 1 ? target.value : targets[0], reason: reason.value, details: details.value }),
      () => { PV.modal.close(entry); PV.ui.toast('Merci. Le signalement a été envoyé.'); }));
  }

  function deleteAccount(done) {
    const password = h('input', { class: 'input', type: 'password', autocomplete: 'current-password', required: true, maxLength: 72 });
    const form = h('form', { class: 'pv-online-form' },
      h('p', null, 'Cette suppression est définitive. Votre compte et toutes ses données en ligne sont effacés : pseudo, défis, groupes, cartes et invitations, remerciements, réponses, activité, notes de lecture, profils Kids et pass en cours.'),
      h('p', { class: 'small dim' }, 'La progression enregistrée sur ce téléphone reste disponible sans compte.'),
      field('Mot de passe pour confirmer', password),
      h('button', { type: 'submit', class: 'btn btn-danger' }, 'Supprimer définitivement mon compte'));
    const entry = PV.modal.open({ title: 'Supprimer mon compte', body: form });
    form.addEventListener('submit', action(form, () => PV.online.deleteAccount(password.value), () => {
      PV.modal.close(entry); PV.ui.toast('Votre compte a été supprimé.'); done();
    }));
  }

  function moderation() {
    const body = h('div', { class: 'pv-online-form' }, h('p', { role: 'status' }, 'Chargement…'));
    PV.modal.open({ title: 'Signalements à traiter', body });
    const load = async () => {
      const { reports } = await api('reports_list');
      if (!body.isConnected) return;
      PV.util.clear(body);
      if (!reports.length) return body.append(h('p', { class: 'dim' }, 'Aucun signalement en attente.'));
      for (const item of reports) {
        const panel = h('section', { class: 'panel pv-online-form' },
          h('p', { class: 'small dim' }, dateTime(item.at) + ' · ' + (item.count > 1 ? item.count + ' signalements' : '1 signalement')
            + ' · par ' + (item.reporter || 'un visiteur')),
          h('h3', null, (reportTargets[item.target] || 'Contenu') + ' de ' + (item.pseudo || 'compte supprimé')),
          h('blockquote', { class: 'pv-invitation-message' }, item.excerpt || '(vide)'),
          h('p', null, 'Motif · ' + (reportReasons.find(([value]) => value === item.reason)?.[1] || item.reason)),
          item.details ? h('p', { class: 'small' }, item.details) : null,
          item.link ? button('Voir le lien', () => PV.router.go('/lien/' + item.link)) : null);
        const decide = decision => action(panel, async () => {
          if (decision === 'banni' && !await PV.modal.confirm({ title: 'Exclure ' + (item.pseudo || 'cet auteur') + ' ?',
            text: 'Son compte et toutes ses données seront supprimés.', confirmLabel: 'Exclure' })) return;
          await api('report_resolve', { id: item.id, decision });
          PV.ui.toast(decisions[decision]);
          await load();
        });
        panel.append(h('div', { class: 'pv-online-actions' }, button('Rejeter', decide('rejete')),
          button('Retirer le contenu', decide('retire'), true),
          item.account ? h('button', { type: 'button', class: 'btn btn-danger', onclick: decide('banni') }, 'Retirer et exclure l’auteur') : null));
        body.append(panel);
      }
    };
    load().catch(error => { body.textContent = error.message; });
  }

  function discoverApplication(compact = false) {
    return h('a', { class:'btn btn-ghost pv-discover-app', href:discoveryPDF, target:'_blank', rel:'noopener',
      'aria-label':compact?'Découvrir l’application · Guide PDF':undefined },
      icon('book'), compact ? 'Guide · PDF' : h('span',null,'Découvrir l’application',h('small',null,'Guide illustré · PDF')));
  }

  function challengeRules() {
    const rules = [
      ['Réservez votre place', 'Ouvrez l’invitation et acceptez-la avant l’heure de départ. Connectez-vous ou créez un compte avec un pseudo et un mot de passe. Le nombre de places est limité.'],
      ['Jouez ensemble, en direct', 'Revenez dans la salle d’attente avant le départ. À l’heure prévue, les mêmes questions apparaissent pour tous. Chaque tour compte cinq questions.'],
      ['Répondez en 30 secondes', 'Choisissez une proposition par question. Une fois validé, le choix est définitif. Une bonne réponse vaut 10 points.'],
      ['Suivez chaque tour', 'La correction s’ouvre quand le temps commun est écoulé. Le bilan affiche les points du tour et le cumul avant le départ automatique du tour suivant.']
    ];
    PV.modal.open({ title:'Règles du Défi à distance', placement:'bottom',
      body:h('div',{class:'pv-invite-rules'},
        h('ol',null,rules.map(([title,text])=>h('li',null,h('strong',null,title),h('p',null,text)))),
        discoverApplication()) });
  }

  function challengeResources(compact = false) {
    return h('div',{class:'pv-online-actions pv-invite-resources'},
      h('button',{type:'button',class:'btn btn-ghost','aria-haspopup':'dialog','aria-label':'Voir les règles du jeu',onclick:challengeRules},
        icon('list'),compact?'Règles du jeu':'Voir les règles du jeu'),
      discoverApplication(compact));
  }
  function localDateInput(value) {
    const at = new Date(value);
    return new Date(at.getTime() - at.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  function challengeHost(link) {
    const message=link.message || '';
    if (/^ProV\+ · \d{8}-[A-Z0-9]{7}(?: · |$)/.test(link.title)) {
      const [first,...rest]=message.split('\n');
      const organizer=first.startsWith('Organisé par ') ? first.slice(13).trim() : '';
      if (organizer) return { organizer, message:rest.join('\n') };
    }
    return { organizer:link.owner, message };
  }

  function programChallenge() {
    const defaultStart=localDateInput(Date.now()+20*60000);
    const [day,hour]=defaultStart.split('T');
    const suffix=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(7,'0');
    const date=h('input',{class:'input',type:'date',required:true,value:day,min:localDateInput(Date.now()).slice(0,10)});
    const time=h('input',{class:'input',type:'time',required:true,value:hour});
    const code=h('output',{class:'pv-challenge-code','aria-label':'Nom du défi'});
    const capacity=h('input',{class:'input',type:'number',min:1,max:20,step:1,value:4,required:true,inputmode:'numeric'});
    const rounds=h('select',{class:'select',disabled:true},[1,2,3].map(n=>h('option',{value:n,selected:n===2},n+(n===1?' tour':' tours'))));
    const format=h('p',{class:'game-option-hint'},'Vérification du format disponible…');
    const organizer=h('input',{class:'input',type:'text',required:true,maxlength:30,value:PV.online.account.pseudo});
    const subtitle=h('input',{class:'input',type:'text',maxlength:64,placeholder:'Ex. Défi du samedi'});
    const note=h('textarea',{class:'input',maxlength:190,rows:2});
    const title=()=>date.value ? 'ProV+ · '+date.value.replaceAll('-','')+'-'+suffix : '';
    const refreshCode=()=>{code.textContent=title() || 'Sélectionnez une date';};
    date.addEventListener('input',refreshCode);
    refreshCode();
    const form=h('form',{id:'pv-program-challenge',class:'pv-online-form'},
      field('Nombre de challengers',capacity),
      field('Format en direct · Nombre de tours',rounds),
      h('fieldset',{class:'game-option-group'},h('legend',null,'Date et heure du lancement'),
        h('div',{class:'pv-challenge-schedule'},field('Date du lancement',date),field('Heure du lancement',time)),
        h('p',{class:'game-option-hint'},'Heure locale de cet appareil')),
      h('details',{class:'game-more'},
        h('summary',{class:'game-advanced'},
          h('span',{class:'game-advanced-plus','aria-hidden':'true'}),h('strong',null,'Personnaliser l’invitation')),
        h('div',{class:'pv-online-form'},h('div',{class:'pv-invite-id'},h('span',null,'Nom du défi · automatique'),code),
          field('Organisé par',organizer),field('Sous-nom (facultatif)',subtitle),field('Message d’invitation (facultatif)',note))),
      format);
    const submit=h('button',{type:'submit',form:form.id,class:'btn btn-primary btn-block',disabled:true},'Créer la carte');
    const entry=PV.modal.open({title:'Programmer un défi',className:'pv-challenge-program pv-premium-form',focus:false,
      body:form,footer:submit});
    let multiRound=false;
    const updateFormat=()=>{format.textContent=Number(rounds.value)*5+' questions en direct · 30 secondes par question';};
    rounds.addEventListener('change',updateFormat);
    api('me').then(identity=>{
      multiRound=identity.challengeRounds>=3;
      rounds.value=multiRound?'2':'1';
      rounds.disabled=!multiRound;
      submit.disabled=false;
      updateFormat();
    }).catch(error=>{format.textContent=error.message;});
    organizer.addEventListener('invalid',()=>{ organizer.closest('details').open=true; });
    form.addEventListener('submit',action(form,()=>{
      const begins=new Date(date.value+'T'+time.value);
      if (!Number.isFinite(begins.getTime()) || begins.getTime()<Date.now()+10000) throw Error('Choisissez une date et une heure de départ futures.');
      const label=organizer.value.trim();
      if (!label) throw Error('Indiquez le nom à afficher sur l’invitation.');
      // Les invitations déjà en circulation restent lisibles par les anciennes versions.
      const message=['Organisé par '+label,note.value.trim()].filter(Boolean).join('\n');
      return api('create',{kind:'challenge',title:[title(),subtitle.value.trim()].filter(Boolean).join(' · '),
        capacity:Number(capacity.value),start:begins.toISOString(),message,...(multiRound?{rounds:Number(rounds.value)}:{})});
    },({id})=>{PV.modal.close(entry);PV.router.go('/lien/'+id);}));
  }

  function layout(title, back = '/focus') {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    const root = h('main', { class: 'pv-online' }, h('header', { class: 'row-between' },
      button('Retour', () => PV.router.go(back)), h('span', { class: 'tiny gold-text' }, 'ProVersets+')), h('h1', null, title));
    const content = h('div', { class: 'pv-online-content' });
    root.append(content); view.append(root);
    return content;
  }

  function action(parent, worker, success) {
    return async event => {
      event?.preventDefault();
      if (parent.dataset.busy === 'true') return;
      const notice = parent.querySelector('.pv-online-message') || h('p', { class: 'pv-online-message', role: 'status' });
      if (!notice.isConnected) parent.append(notice);
      parent.dataset.busy = 'true'; notice.textContent = 'En cours…';
      try { const result = await worker(); notice.textContent = ''; await success?.(result); }
      catch (error) { notice.textContent = error.message; }
      finally { delete parent.dataset.busy; }
    };
  }

  function showAuth(root, finish, formMode = 'signin') {
    if(!isIOS())return PV.identity.login(root,finish,{embed:true,cancel:()=>root.closest('.sheet')?PV.modal.close():PV.router.go('/focus')});
    PV.util.clear(root);
    const signup = formMode === 'signup';
    const recover = formMode === 'recover';
    const pseudo = h('input', { class: 'input', name: 'username', autocomplete: 'username', required: true, minLength: 3, maxLength: 24 });
    const password = h('input', { class: 'input', type: 'password', name: 'password', autocomplete: signup || recover ? 'new-password' : 'current-password', required: true, minLength: 10, maxLength: 72 });
    const code = recover ? h('input', { class: 'input', name: 'recovery', autocomplete: 'off', required: true, maxLength: 40 }) : null;
    const form = h('form', { class: 'panel pv-online-form' }, h('h2', null, signup ? 'Créer mon compte' : recover ? 'Récupérer mon compte' : 'Se connecter'),
      field('Pseudo', pseudo), code ? field('Code de récupération', code) : null,
      field(recover ? 'Nouveau mot de passe' : 'Mot de passe', password),
      signup || recover ? h('small', { class: 'dim' }, 'Au moins 10 caractères.') : null,
      h('button', { type: 'submit', class: 'btn btn-primary' }, signup ? 'Créer mon compte' : 'Continuer'));
    form.addEventListener('submit', action(form, () => PV.online.authenticate(formMode, { pseudo: pseudo.value, password: password.value, recovery: code?.value }), recovery => {
      password.value = '';
      PV.online.flushActivity();
      if (!recovery) return finish();
      PV.util.clear(root);
      root.append(h('section', { class: 'panel pv-online-form' }, h('h2', null, 'Code de récupération'),
        h('p', null, 'Conservez ce code. Il permet de changer votre mot de passe.'), h('code', { class: 'pv-recovery' }, recovery),
        button('Copier le code', () => copy(recovery, 'Code copié.')), button('Continuer', finish, true)));
    }));
    root.append(form, h('div', { class: 'pv-online-actions' },
      button(signup || recover ? 'Se connecter' : 'Créer un compte', () => showAuth(root, finish, signup || recover ? 'signin' : 'signup')),
      !recover ? button('Mot de passe oublié', () => showAuth(root, finish, 'recover')) : null));
  }

  async function copy(value, success) {
    try { await navigator.clipboard.writeText(value); PV.ui.toast(success); }
    catch { PV.ui.toast('Sélectionnez le lien pour le copier.'); }
  }

  function account() {
    if(!isIOS()&&!PV.online.account)return PV.identity.login(document.getElementById('view'),account);
    const root = layout('Mon compte', '/connexion');
    const show = () => {
      if (!PV.online.account) return showAuth(root, show);
      PV.util.clear(root);
      const identity = PV.online.account;
      const hasPass = Date.parse(identity.classiqueUntil) > Date.now() || PV.online.premium();
      root.append(h('section', { class: 'panel pv-online-form' }, h('h2', null, identity.pseudo),
        Date.parse(identity.classiqueUntil) > Date.now() ? h('p', null, 'Pass Classique · jusqu’au ' + dateTime(identity.classiqueUntil)) : null,
        Date.parse(identity.premiumUntil) > Date.now() ? h('p', null, (PV.passes.state().tier ? (PV.passes.state().tier===2?'Pass Pro+':'Pass Pro') : 'Pass Premium')+' · jusqu’au ' + dateTime(identity.premiumUntil)) : null,
        hasPass ? button('Voir mon bilan', personal, true) : null,
        hasPass ? button('Continuer mon parcours guidé', () => PV.screens.roadmapStart()) : null,
        PV.online.premium() ? button('Mes parcours thématiques', () => PV.screens.chooseLearningCollection()) : null,
        isIOS() ? null : button('Mon abonnement', () => PV.passes.open(1)),
        isIOS() ? null : button('Offrir un abonnement',()=>PV.router.go('/cadeaux')),
        isIOS() ? null : button('Mes cadeaux',()=>PV.router.go('/mes-cadeaux')),
        ...(!isIOS()?['Google','Apple'].map(provider=>button('Associer '+provider,()=>PV.identity.connect(provider.toLowerCase(),true).catch(e=>PV.ui.toast(e.message)))):[]),
        button('Se déconnecter', action(root, PV.online.signout, account)), button('Accueil', () => PV.router.go('/focus')),
        moderationReady() ? h('button', { type: 'button', class: 'btn btn-quiet pv-delete-account', onclick: () => deleteAccount(show) },
          icon('trash'), 'Supprimer mon compte') : null));
      api('access_manager').then(async result=>{
        if(!root.isConnected || PV.online.account?.id!==identity.id || !result.canIssue) return;
        if(!isIOS()) root.firstElementChild.append(button('Vérifier un règlement',issueAccess,true));
        if(!moderationReady()) return;
        const { reports } = await api('reports_list');
        if(root.isConnected) root.firstElementChild.append(button('Signalements à traiter' + (reports.length ? ' (' + reports.length + ')' : ''), moderation, reports.length > 0));
      }).catch(()=>{});
    };
    show();
  }

  function personal() {
    const body = h('div', { class: 'pv-online-form' }, h('p', { role: 'status' }, 'Chargement…'));
    PV.modal.open({ title: 'Mon bilan ProVersets+', body });
    api('personal').then(result => {
      PV.util.clear(body);
      body.append(h('h3', null, result.days === 1 ? 'Dernières 24 heures' : '30 derniers jours'),
        h('p', null, `${result.sessions} séance(s) · ${result.practiced} passage(s) travaillé(s) · ${result.mastered} maîtrisé(s) · ${result.chapters} chapitre(s) lu(s)`));
      if (result.daily?.length) body.append(h('details', { class: 'pv-member' }, h('summary', null, 'Détail par jour'),
        result.daily.map(row => h('p', null, row.day.split('-').reverse().join('/') + ' · ' + row.practiced + ' passage(s) travaillé(s)'))));
    }).catch(error => { body.textContent = error.message; });
  }

  function hub() {
    const root = layout('Partager et inviter');
    const show = async () => {
      PV.util.clear(root);
      const account = PV.online.account;
      if (!account) return showAuth(root, show);
      root.append(h('section', { class: 'panel pv-online-form' }, h('h2', null, account.pseudo),
        button('Offrir un pass', () => create('gift'), true), button('Programmer un défi à distance', () => create('challenge')),
        button('Créer un groupe de suivi', () => create('group')), button('Mon compte', () => PV.router.go('/compte'))));
      const list = h('section', { class: 'panel pv-online-form' }, h('h2', null, 'Mes partages et invitations'), h('p', { role: 'status' }, 'Chargement…'));
      root.append(list);
      try {
        const { items } = await api('list');
        if (!list.isConnected) return;
        PV.util.clear(list); list.append(h('h2', null, 'Mes partages et invitations'));
        if (!items.length) list.append(h('p', { class: 'dim' }, 'Vos invitations et pass apparaîtront ici.'));
        for (const item of items) {
          list.append(h('button', { class: 'row pv-online-row', type: 'button', onclick: () => PV.router.go('/lien/' + item.id) },
            h('span', { class: 'grow' }, h('strong', null, item.title), h('small', null, kindNames[item.kind] + (item.kind === 'gift' ? item.total ? ' · Activé' : ' · À recevoir' : ''))), icon('chevron')));
          if (item.thanks) list.append(h('p', { class: 'small' }, 'Remerciement · ' + item.thanks, ' ', reportButton(item.id, ['thanks'])));
        }
      } catch (error) { list.lastChild.textContent = error.message; }
    };
    show();
  }

  function create(kind, quote) {
    if(kind==='gift'&&!isIOS())return PV.router.go('/cadeaux');
    if (!PV.online.account) {
      const root = h('div', { class: 'pv-online' });
      const entry = PV.modal.open({ title: 'Mon compte ProVersets+', body: root });
      showAuth(root, () => { PV.modal.close(entry); create(kind, quote); });
      return;
    }
    if ((kind==='challenge'||kind==='group') && !PV.passes.allow(kind==='group'?2:1))return;
    if (kind === 'challenge') { programChallenge(); return; }
    const title = h('input', { class: 'input', required: true, maxLength: 100, value: quote?.reference || '', readonly:!!quote?.reference });
    const message = h('textarea', { class: 'input', maxLength: 240, rows: 2 });
    const cap = h('input', { class: 'input', type: 'number', min: 1, max: 60, value: 12, required: true });
    const excerpt = quote ? h('textarea', { class: 'input', required: true, maxLength: 500, rows: 4, value: quote.text.replace(/\s+/g, ' ').trim().slice(0, 500) }) : null;
    const offer = h('select', { class: 'select' }, h('option', { value: 'classique' }, 'Classique · 24 h · offert'),
      h('option', { value: 'premium' }, 'Premium · 30 jours · offert'));
    const form = h('form', { class: 'pv-online-form' },
      kind === 'gift' ? field('Pass gratuit', offer) : field(kind === 'quote' ? 'Référence' : 'Nom', title),
      kind === 'gift' ? h('p', { class: 'small dim' }, 'Classique · parcours guidé et bilan de séance. Premium · parcours thématiques, bilans et synchronisation des annotations.') : null,
      kind === 'group' ? field('Nombre de places', cap) : null,
      excerpt ? field('Extrait à partager', excerpt) : null, field('Message facultatif', message),
      h('button', { type: 'submit', class: 'btn btn-primary' }, 'Créer la carte'));
    const entry = PV.modal.open({ title: titles[kind], body: form });
    form.addEventListener('submit', action(form, () => api('create', {
      kind, title: kind === 'gift' ? 'Pass ' + offerNames[offer.value] : title.value,
      capacity: Number(cap.value),
      offer: offer.value, message: message.value, text: excerpt?.value,
      book: quote?.book, chapter: quote?.chapter, verse: quote?.verse
    }), async ({ id }) => {
      PV.modal.close(entry);
      PV.router.go('/lien/' + id);
    }));
  }

  function prepareQuote(data) { create('quote', data); }

  function discovery() {
    const body=h('div',{class:'pv-online-form'},
      h('p',null,'Lis la Bible Louis Segond 1910, reprends au dernier verset, programme tes lectures et retrouve tes passages à méditer ou mémoriser.'),
      h('a',{class:'btn btn-ghost',href:'assets/guides/c-est-quoi-pro-versets-plus.pdf',target:'_blank',rel:'noopener noreferrer'},'Découvrir toute l’application'),
      isIOS() ? null : button('Découvrir les pass',()=>PV.passes.open(2,1),true));
    PV.modal.open({title:'Découvrir Pro Versets+',className:'bible-sheet',body});
  }


  function issueAccess(){
    const input=h('input',{class:'input',required:true,autocomplete:'off',placeholder:'Numéro de commande'});
    const box=h('div',{class:'pv-online-form'},field('Commande reçue sur WhatsApp',input));
    const entry=PV.modal.open({title:'Vérifier un règlement',body:box});
    box.append(button('Vérifier la commande',action(box,async()=>{const id=input.value.trim();return {...await api('pass_lookup',{id}),id}},data=>{
      const {id}=data;
      const confirm=h('div',{class:'pv-online-form'},h('h3',null,'@'+data.pseudo+' · '+(data.tier===2?'Pro+':'Pro')),
        h('p',null,'Montant à vérifier en dollars US'),h('strong',null,dollars(data.cost)),
        h('small',null,id),h('p',null,data.approved?'Le nouveau lien remplacera le lien précédent.':'Confirme uniquement après réception du montant intégral.'));
      confirm.append(button(data.approved?'Remplacer le lien privé':'Je confirme avoir reçu le paiement',action(confirm,()=>api('pass_confirm',{id}),result=>{
        const link=PV.util.publicOrigin()+location.pathname+'#/activation/'+result.token;
        PV.modal.replaceBody(entry,h('div',{class:'pv-online-form'},h('p',null,'À transmettre uniquement à @'+data.pseudo),
          h('textarea',{class:'input',readonly:true,rows:4,value:link}),button('Copier le lien privé',()=>copy(link,'Lien copié.'),true)),'Lien individuel');
      }),true));
      PV.modal.replaceBody(entry,confirm,'Règlement de @'+data.pseudo);
    }),true));
  }

  const dollars=n=>(n/100).toLocaleString('fr-FR',{style:'currency',currency:'USD'});
  function activation(ctx){
    const token=ctx.params.token.toLowerCase(),root=layout('Mon pass Pro Versets+','/focus');
    const show=async()=>{
      PV.util.clear(root);
      if(!/^[a-f0-9]{64}$/.test(token)){root.textContent='Lien invalide.';return}
      if(!PV.online.account)return showAuth(root,show);
      const panel=h('section',{class:'panel pv-online-form'},h('p',null,'Vérification du lien…'));
      root.append(panel);
      try{
        const data=await api('pass_preview',{token});
        PV.util.clear(panel);
        panel.append(h('h2',null,'Pass '+(data.tier===2?'Pro+':'Pro')+' · @'+PV.online.account.pseudo),
          h('p',null,'Fin de validité le '+dateTime(data.until)));
        if(data.activated){
          await PV.passes.refresh();
          panel.append(h('strong',null,Date.parse(data.until)>Date.now()?'Pass activé ✓':'Ce pass a expiré.'),
            button('Mon profil',()=>{PV.router.go('/focus',{replace:true});setTimeout(()=>PV.passes.open(),100)},true));
        }else{
          if(!isIOS())panel.append(h('p',null,'Paiement confirmé · '+dollars(data.cost)));
          panel.append(button('Activer mon pass',action(panel,async()=>{
            await api('pass_redeem',{token});
            await PV.online.refresh().catch(()=>{});
          },show),true));
        }
      }catch(error){panel.textContent=error.message;panel.append(button('Réessayer',show),button('Changer de compte',()=>PV.router.go('/compte')))}
    };
    show();
  }

  function access(ctx) {
    const root=layout('Mon accès Pro Versets+','/focus');
    const token=ctx.params.token.toLowerCase();
    root.append(h('p',{role:'status'},'Chargement du lien…'));
    if(!/^[a-f0-9]{64}$/.test(token)) {root.textContent='Lien d’accès invalide.';return;}
    const show=async()=>{
      try {
        const pass=await api('access_preview',{token});
        if(!root.isConnected)return;
        PV.util.clear(root);
        const panel=h('section',{class:'panel pv-online-form'},h('h2',null,'Pass '+offerNames[pass.tier]+' · 18 mois'));
        root.append(panel);
        const activate=action(panel,()=>api('access_redeem',{token}),async result=>{
          await PV.online.refresh().catch(()=>{});
          if(panel.isConnected) PV.util.clear(panel).append(h('h2',null,'Accès activé'),
            h('p',{role:'status'},'Ton accès expire le '+dateTime(result.until)+'.'),button('Ouvrir mon compte',()=>PV.router.go('/compte'),true));
        });
        if(pass.activated) panel.append(h('p',null,pass.until?'Accès activé jusqu’au '+dateTime(pass.until)+'.':'Ce lien a déjà été utilisé.'));
        else panel.append(h('p',null,'Connecte-toi avec le pseudo prévu par le gestionnaire pour activer l’accès.'),
          button('Activer mon accès',()=>{
            if(PV.online.account){activate();return;}
            const host=h('div',{class:'pv-online'});
            const auth=PV.modal.open({title:'Mon compte Pro Versets+',body:host});
            showAuth(host,()=>{PV.modal.close(auth);activate();});
          },true));
      } catch(error){if(root.isConnected)root.textContent=error.message;}
    };
    show();
  }

  function card(link) {
    const url = linkFor(link.id);
    const host = link.kind === 'challenge' ? challengeHost(link) : null;
    const brief = link.kind === 'quote' ? link.data.text : host ? dateTime(link.start) + ' · ' + link.capacity + ' places · Organisé par ' + host.organizer
      : link.kind === 'gift' ? (link.data.offer === 'premium' ? (isIOS() ? '30 jours de Premium' : '30 jours · valeur de référence 5 000 F CFA')
        : (isIOS() ? '24 h de Classique' : '24 h · valeur de référence 200 F CFA')) + ' · Offert'
      : link.capacity + ' places · Invité par ' + link.owner;
    const size = h('select', { class: 'select', 'aria-label': 'Format de la carte' },
      h('option', { value: 'square' }, 'Carré'), h('option', { value: 'portrait' }, 'Vertical 9:16'));
    const preview = h('canvas', { class: 'pv-card-preview', role: 'img', 'aria-label': link.title });
    const paint = () => {
      const portrait = size.value === 'portrait';
      preview.width = 1080; preview.height = portrait ? 1920 : 1080;
      const height = preview.height;
      const ctx = preview.getContext('2d');
      const background = ctx.createRadialGradient(540, height * .32, 8, 540, height * .57, height * .72);
      background.addColorStop(0, '#114a8c'); background.addColorStop(.64, '#08244d'); background.addColorStop(1, '#030b1f');
      ctx.fillStyle = background; ctx.fillRect(0, 0, 1080, height);
      const gold = ctx.createLinearGradient(70, 0, 1040, height);
      gold.addColorStop(0, '#855019'); gold.addColorStop(.22, '#ffe5a0'); gold.addColorStop(.47, '#c08629'); gold.addColorStop(.75, '#fff4c0'); gold.addColorStop(1, '#b68028');
      ctx.strokeStyle = gold; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.roundRect(48, 48, 984, height - 96, 42); ctx.stroke();
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffe6a3'; ctx.font = 'bold 48px Georgia'; ctx.fillText('PRO VERSETS+', 540, 155);
      ctx.font = 'bold 33px sans-serif'; ctx.fillText(kindNames[link.kind].toUpperCase(), 540, height * .245);
      const wrap = (value, y, font, line, maxLines) => {
        ctx.font = font;
        const lines = [], words = value.split(/\s+/);
        for (const word of words) {
          const existing = lines.at(-1);
          if (existing && ctx.measureText(existing + ' ' + word).width <= 820) lines[lines.length - 1] += ' ' + word;
          else lines.push(word);
        }
        lines.slice(0, maxLines).forEach((text, index) => ctx.fillText(text + (index === maxLines - 1 && lines.length > maxLines ? '…' : ''), 540, y + index * line, 820));
      };
      ctx.fillStyle = gold; wrap(link.title, height * .347, 'bold 74px Georgia', 84, 2);
      ctx.fillStyle = '#fff7e8'; wrap(brief, height * .545, '42px Georgia', 54, portrait ? 8 : 5);
      ctx.fillStyle = '#ffd675'; ctx.font = 'bold 30px sans-serif';
      const hint = link.kind === 'challenge' ? 'RÈGLES ET INSCRIPTION DANS LE LIEN'
        : link.kind === 'gift' ? 'CADEAU À ACTIVER · PRO VERSETS+' : 'OUVRIR LE LIEN POUR CONTINUER';
      ctx.fillText(hint, 540, height - 136);
    };
    const caption = host
      ? [link.title,brief,host.message,'Lisez les règles et réservez votre place ici :',url].filter(Boolean).join('\n')
      : `${link.title}\n${brief}\n${url}`;
    const download = () => new Promise(resolve => preview.toBlob(resolve, 'image/png'));
    const send = async () => {
      try {
        const blob = await download();
        const share = { title: link.title, text: caption };
        const file = blob && new File([blob], 'carte-proversets.png', { type: 'image/png' });
        if (file && navigator.canShare?.({ files: [file] })) share.files = [file];
        if (navigator.share) await navigator.share(share);
        else await copy(url, 'Lien copié.');
      } catch (error) { if (error.name !== 'AbortError') PV.ui.toast('Copiez le lien pour partager la carte.'); }
    };
    size.addEventListener('change', paint); paint();
    PV.modal.open({ title: 'Carte ProVersets+', body: h('div', { class: 'pv-online-form' }, size, preview,
      h('input', { class: 'input', readOnly: true, value: url, 'aria-label': 'Lien à transmettre', onfocus: event => event.target.select() }),
      h('a', { class: 'btn btn-ghost', href: 'https://wa.me/?text=' + encodeURIComponent(caption), target: '_blank', rel: 'noopener noreferrer' }, 'WhatsApp'),
      button('Télécharger la carte', async () => {
        const blob = await download(); if (!blob) return;
        const temp = URL.createObjectURL(blob);
        const anchor = h('a', { href: temp, download: 'carte-proversets.png' }); anchor.click(); setTimeout(() => URL.revokeObjectURL(temp), 1000);
      }), button('Copier le lien', () => copy(url, 'Lien copié.'))), footer: button('Partager', send, true) });
  }

  function invite(ctx) {
    const id = ctx.params.id;
    const root = layout('Votre invitation', '/connexion');
    async function show() {
      PV.util.clear(root); root.append(h('p', { role: 'status' }, 'Chargement…'));
      try {
        const link = await api('preview', { id });
        if (!root.isConnected) return;
        root.previousElementSibling.textContent = kindNames[link.kind];
        if (link.kind === 'challenge' && !(link.mine && PV.util.query().gestion === '1')) {
          playLive(root,link);
          return;
        }
        PV.util.clear(root);
        const host=link.kind==='challenge'?challengeHost(link):null;
        const details = h('section', { class: 'panel gold-edge pv-online-form' }, h('h2', null, link.title),
          h('p', null, host?'Organisé par '+host.organizer:'Partagé par '+link.owner),
          (host?.message ?? link.message) ? h('p', {class:'pv-invitation-message'}, host?.message ?? link.message) : null,
          link.mine ? null : reportButton(link.id, (host?.message ?? link.message) ? ['message', 'title'] : ['title']));
        root.append(details);
        if (link.kind === 'quote') {
          if (link.closed) { details.append(h('p', null, 'Cette citation a été retirée.')); return; }
          details.append(h('blockquote', null, link.data.text));
          if (link.data.book) {
            let started=false;
            const openShared=async()=>{
              if(started)return;
              started=true;
              let end=Number(link.data.end)||undefined;
              try {
                const list=await PV.library.books(), parsed=PV.library.parse(link.title,list);
                if(parsed?.book?.id===Number(link.data.book) && parsed.chapter===Number(link.data.chapter) &&
                    parsed.start===Number(link.data.verse) && !parsed.error)end=parsed.end;
              }catch{}
              if(details.isConnected)PV.bible.open({ ...link.data,end, preview:{title:link.title,text:link.data.text},
                onClose:()=>{ started=false; if(details.isConnected&&!link.mine)discovery(); } });
            };
            details.append(button('Lire dans la Bible',openShared,true));
            if(!link.mine)requestAnimationFrame(openShared);
          }
          details.append(button('Découvrir Pro Versets+',discovery));
        } else if (link.kind === 'gift') {
          const offer = link.data.offer === 'premium' ? '30 jours de Premium' : '24 h de Classique';
          details.append(h('p', null, offer + ' dès l’activation. Ce pass est offert.'));
          if (link.member) {
            details.append(h('p', { role: 'status' }, 'Pass activé.'));
            const message = h('input', { class: 'input', maxLength: 240, placeholder: 'Un mot de remerciement' });
            details.append(field('Remercier', message), button('Envoyer', action(details, () => api('thanks', { id, message: message.value }), () => PV.ui.toast('Remerciement envoyé.'))));
          }
        } else if (link.kind === 'group') {
          details.append(h('p', null, 'Le responsable suit vos séances, les passages travaillés et votre progression à partir de votre arrivée.'),
            h('p', null, link.total + ' / ' + link.capacity + ' places occupées'));
          if (link.member || link.mine) await group(root, link);
        } else {
          details.append(h('p', null, dateTime(link.start)), h('p', null, '5 questions · 30 secondes chacune · 10 points par bonne réponse'),
            h('p', null, link.total + ' / ' + link.capacity + ' places occupées'), challengeResources());
          details.append(button('Retour à la salle',()=>PV.router.go('/lien/'+id),true));
        }

        if (link.mine) {
          details.append(button('Voir et partager la carte', () => card(link), true));
          if (link.kind === 'challenge' && Date.parse(link.start) > Date.now()) details.append(button('Reporter le défi', () => {
            const start = h('input', { class: 'input', type: 'datetime-local', required: true, value: localDateInput(link.start) });
            const form = h('form', { class: 'pv-online-form' }, field('Nouveau départ (heure locale)', start),
              h('p', null, 'Les places déjà réservées restent valides.'), h('button', { type: 'submit', class: 'btn btn-primary' }, 'Enregistrer'));
            const entry = PV.modal.open({ title: 'Reporter le défi', body: form });
            form.addEventListener('submit', action(form, () => api('reschedule', { id, start: new Date(start.value).toISOString() }), () => { PV.modal.close(entry); show(); }));
          }));
          if (!link.closed && !(link.kind === 'gift' && link.total)) details.append(button(link.kind === 'gift' || link.kind === 'quote' ? 'Révoquer le lien' : 'Fermer les inscriptions', () => {
            const confirmation = h('div', { class: 'pv-online-form' }, h('p', null, 'Fermer ce lien aux nouvelles acceptations ?'));
            const entry = PV.modal.open({ title: 'Confirmer', body: confirmation });
            confirmation.append(button('Confirmer', action(confirmation, () => api('close', { id }), () => { PV.modal.close(entry); show(); }), true));
          }));
        }
        if (link.kind !== 'quote' && !link.member && (!link.mine || link.kind === 'challenge')) {
          if (link.closed || link.expired || (link.kind === 'challenge' && Date.parse(link.start) <= Date.now())) {
            details.append(h('p', { role: 'status' }, 'Les inscriptions sont fermées ou le lien a expiré.'));
          } else if (link.total >= link.capacity) {
            details.append(h('p', { role: 'status' }, 'Complet. Toutes les places ont été réservées.'));
          } else details.append(button(link.kind === 'gift' ? 'Activer mon pass' : 'Accepter l’invitation', async () => {
            const reserve = action(details, () => api('join', { id, accepted: true }), async () => { await PV.online.refresh(); await show(); });
            if (!PV.online.account) {
              const auth = h('div', { class: 'pv-online' });
              const entry = PV.modal.open({ title: 'Votre compte ProVersets+', body: auth });
              showAuth(auth, () => { PV.modal.close(entry); reserve(); });
              return;
            }
            await reserve();
          }, true));
        }
      } catch (error) { root.textContent = error.message; }
    }
    show();
  }


  function planEditor(id,books,current,refresh){
    const choice=h('select',{class:'select'},books.map(b=>h('option',{value:b.id,selected:b.id===current?.book},b.name)));
    const number=value=>h('input',{class:'input',type:'number',min:1,value,required:true});
    const day=value=>h('input',{class:'input',type:'date',value,required:true});
    const first=number(current?.first_chapter||1),last=number(current?.last_chapter||books[0].chapters);
    const start=day(current?.first_day||PV.studyPlans.localDate(Date.now()));
    const end=day(current?.last_day||PV.studyPlans.localDate(PV.util.addDays(Date.now(),6)));
    const update=()=>{first.max=last.max=books.find(x=>x.id===+choice.value).chapters};
    choice.onchange=()=>{update();first.value=1;last.value=last.max};
    update();
    const form=h('form',{class:'pv-online-form'},field('Livre',choice),
      h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px'}},field('Du chapitre',first),field('Au chapitre',last)),
      field('Début',start),field('Échéance',end),
      h('p',null,current?'Le plan sera mis à jour pour tous les membres.':'Chaque membre pourra ajouter ce plan à son calendrier.'),
      h('button',{class:'btn btn-primary',type:'submit'},'Partager avec le groupe'));
    const sheet=PV.modal.open({title:'Plan de lecture du groupe',body:form});
    form.onsubmit=action(form,()=>api('pass_plan_save',{id,book:+choice.value,first:+first.value,last:+last.value,start:start.value,end:end.value}),
      async()=>{PV.modal.close(sheet);await refresh()});
  }

  function sharedPlan(board,link,books,{plan,counts},refresh){
    const selected=books.find(b=>b.id===plan?.book);
    if(link.mine)board.append(button(plan?'Ajuster le plan partagé':'Proposer un plan de lecture',()=>planEditor(link.id,books,plan,refresh)));
    if(!selected)return null;
    const total=plan.last_chapter-plan.first_chapter+1;
    const today=Date.parse(PV.studyPlans.localDate(Date.now()));
    const left=Math.max(0,1+(Date.parse(plan.last_day)-Math.max(today,Date.parse(plan.first_day)))/86400000);
    const title=selected.name+' '+plan.first_chapter+'–'+plan.last_chapter;
    const dates=[plan.first_day,plan.last_day].map(day=>day.split('-').reverse().join('/')).join(' → ');
    const progress=id=>{
      const n=counts[id]||0;
      return `${n}/${total} chapitres · `+(n>=total?'Terminé':left?Math.ceil((total-n)/left)+' par jour':'Échéance passée');
    };
    const box=h('section',{class:'panel pv-online-form'},h('h3',null,'Lecture commune · '+title),h('p',null,dates));
    if(!link.mine){
      const draft={kind:'reading',title:link.title+' · '+title,coverage:true,target:total,
        start:PV.studyPlans.dateValue(plan.first_day),end:PV.studyPlans.dateValue(plan.last_day),
        ranges:[{book:selected.id,name:selected.name,start:plan.first_chapter,end:plan.last_chapter}]};
      box.append(h('p',null,progress(PV.online.account.id)),button('Lire dans la Bible',()=>PV.bible.open({book:selected.id,chapter:plan.first_chapter})));
      if(left)box.append(button('Ajouter à mon calendrier',()=>PV.biblePrograms.edit(null,draft)));
    }else{
      const values=Object.values(counts);
      box.append(h('p',null,`${values.filter(n=>n>=total).length} sur ${values.length} ont terminé · ${left} jour(s) restant(s)`));
    }
    board.append(box);
    return {progress,title,dates};
  }

  function printGroup(title,days,members,reading){
    const win=window.open('','_blank');
    if(!win){PV.ui.toast('Autorise la fenêtre d’impression.');return}
    const doc=win.document;
    doc.title='Bilan Pro Versets+';
    doc.head.append(h('style',null,'body{font:15px/1.5 system-ui;color:#0a2450;margin:36px}article{break-inside:avoid;border-top:2px solid #d2a459}p{margin:4px 0 12px}'));
    doc.body.append(h('h1',null,title),h('p',null,'Bilan des '+days+' derniers jours · '+dateTime(Date.now())));
    if(reading)doc.body.append(h('h2',null,reading.title),h('p',null,reading.dates));
    members.forEach(m=>doc.body.append(h('article',null,h('h3',null,m.pseudo),
      h('p',null,`${m.sessions} séance(s) · ${m.practiced} passage(s) travaillé(s) · ${m.mastered} maîtrisé(s) · ${m.chapters} chapitre(s) lu(s)`),
      Date.parse(m.joined_at)<=Date.now()-days*86400000?h('p',null,'Période précédente · '+m.previous_practiced+' passage(s) travaillé(s)'):null,
      reading?h('p',null,'Plan commun · '+reading.progress(m.id)):null)));
    win.focus();win.print();
  }
  async function group(root, link) {
    if(link.mine&&PV.passes?.allow(2)===false)return;
    let days = '30';
    const board = h('section', { class: 'panel pv-online-form' }); root.append(board);
    async function show() {
      const data = await api('group', { id: link.id, days });
      const [books,shared]=await Promise.all([PV.library.books(),api('pass_plan',{id:link.id})]);
      PV.util.clear(board);
      const reading=sharedPlan(board,link,books,shared,show);
      if (!link.mine) {
        board.append(h('h2', null, 'Mon objectif'), h('p', null, data.goal || 'Le responsable pourra vous proposer un objectif.'),
          data.goal ? reportButton(link.id, ['goal']) : null,
          h('h3', null, 'Mon suivi sur 30 jours'),
          h('p', null, `${data.stats.sessions} séance(s) · ${data.stats.practiced} passage(s) travaillé(s) · ${data.stats.mastered} maîtrisé(s)`),
          button('Quitter le groupe', () => {
            const warning = h('div', { class: 'pv-online-form' }, h('p', null, 'Le responsable n’aura plus accès à votre suivi dans ce groupe.'));
            const entry = PV.modal.open({ title: 'Quitter ce groupe', body: warning });
            warning.append(button('Quitter le groupe', action(warning, () => api('leave', { id: link.id }), () => { PV.modal.close(entry); PV.router.go('/connexion'); }), true));
          }));
        return;
      }
      const period = h('select', { class: 'select', 'aria-label': 'Période du tableau', onchange: event => {
        days = event.target.value; show().catch(error => PV.ui.toast(error.message));
      } }, [7, 30].map(n => h('option', { value: String(n), selected: days === String(n) }, n + ' derniers jours')));
      board.append(h('h2', null, 'Tableau de bord du groupe'), period);
      if (!data.members.length) board.append(h('p', { class: 'dim' }, 'Partagez la carte pour inviter des membres.'));
      if(data.members.length)board.append(button('Imprimer ou enregistrer en PDF',()=>printGroup(link.title,days,data.members,reading)));
      for (const member of data.members) {
        const goal = h('input', { class: 'input', required: true, maxLength: 200, value: member.goal || '' });
        const delta = member.practiced - member.previous_practiced;
        const detail = h('details', { class: 'pv-member' }, h('summary', null, member.pseudo),
          h('p', null, 'Dernière activité · ' + (member.last_activity ? dateTime(member.last_activity) : 'aucune pour la période')),
          h('p', null, `${member.sessions} séance(s) · ${member.practiced} passage(s) travaillé(s) · ${member.mastered} maîtrisé(s) · ${member.chapters} chapitre(s) lu(s)`),
          new Date(member.joined_at).getTime() <= Date.now() - Number(days) * 86400000
            ? h('p', { class: 'small dim' }, `${delta > 0 ? '+' : ''}${delta} passage(s) travaillé(s) par rapport à la période précédente`) : null,
          reading?h('p',null,'Lecture commune · '+reading.progress(member.id)):null,
          field('Objectif individuel', goal));
        detail.append(button('Enregistrer l’objectif', action(detail, () => api('goal', { id: link.id, target: member.id, text: goal.value }), () => PV.ui.toast('Objectif enregistré.'))),
          button('Retirer du groupe', () => {
            const confirmation = h('div', { class: 'pv-online-form' }, h('p', null, 'Retirer ' + member.pseudo + ' de ce groupe ?'));
            const entry = PV.modal.open({ title: 'Retirer un membre', body: confirmation });
            confirmation.append(button('Retirer', action(confirmation, () => api('remove', { id: link.id, target: member.id }), () => { PV.modal.close(entry); return show(); }), true));
          }));
        board.append(detail);
      }
    }
    await show();
  }

  function playLive(root, link) {
    PV.util.clear(root);
    const status = PV.gameStudio.decorate(h('section',{class:'pv-online-form pv-online-status'}),'defi');
    const notice = h('p',{role:'status',class:'pv-online-message'});
    root.append(status,notice);
    const page=root.closest('.pv-online');
    const id = link.id;
    const invitationHash=location.hash;
    let state, lobby, correction = 0, signature = '';
    let lobbyModal, leavingLobby=false, dismissed=false;
    let polling = false, reserving = false, sending = false, nextPreviewAt = Date.now()+6000;
    let boundary='';
    let readingCorrection=false, pendingQuestion;

    function timeLeft() {
      return Math.max(0,Math.ceil((Date.parse(state.ends || state.start)-Date.now()-correction)/1000));
    }

    function tick() {
      if (!state) return;
      const left=timeLeft();
      if (state.phase === 'waiting') {
        const parts=[Math.floor(left/86400),Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60];
        lobby.parts.forEach((cell,i)=>{
          const value=String(parts[i]).padStart(2,'0');
          if (cell.textContent !== value) cell.textContent=value;
        });
        const availability = link.member ? 'Place réservée ✓'
          : !left || link.closed || link.expired ? 'Les inscriptions sont fermées.'
          : state.total >= link.capacity ? 'Complet. Toutes les places ont été réservées.' : '';
        lobby.reserve.hidden=!!availability;
        lobby.reserve.disabled=reserving;
        if (lobby.availability.textContent !== availability) lobby.availability.textContent=availability;
        lobby.availability.classList.toggle('is-reserved',!!link.member);
        lobby.availability.hidden=!availability;
      } else {
        const transition=status.querySelector('[data-transition-clock]');
        if(transition)transition.textContent=left+' s';
        const label=status.querySelector('[data-clock]');
        if(label){
          label.textContent=left+' s';
          label.style.setProperty('--timer-remaining',Math.min(100,left*100/30)+'%');
          label.classList.toggle('qring-low',left>0&&left<=5);
          PV.gameStudio.updateClock(left+' s');
          const warning=status.querySelector('.pv-online-time-warning');
          if(warning)warning.hidden=left>10||left<=0||!PV.gameCoach.enabled('time');
          if(!left)status.querySelectorAll('.pv-live-options button').forEach(button=>{button.disabled=true;});
        }
      }
      if(state.ends&&!left&&boundary!==signature){boundary=signature;queueMicrotask(poll);}
    }

    function publicWaiting() {
      apply({ phase:'waiting', start:link.start, total:link.total });
    }

    async function poll() {
      if (dismissed || !root.isConnected || state?.phase === 'done') { stopClocks(); return; }
      if (polling || reserving || sending) return;
      const current=link;
      const authorized=!!(PV.online.account && (link.mine || link.member));
      if (!authorized && Date.now()<nextPreviewAt) return;
      if (!authorized) nextPreviewAt=Date.now()+6000;
      polling=true;
      try {
        const next=await api(authorized?'challenge':'preview',{id});
        if (dismissed || !root.isConnected || sending || reserving || link!==current) return;
        if (authorized) apply(next);
        else {
          link=next;
          publicWaiting();
          if (link.member || link.mine) nextPreviewAt=0;
        }
        notice.textContent='';
      } catch (error) {
        if (root.isConnected) notice.textContent=error.message;
      } finally {
        polling=false;
      }
    }

    async function reserve() {
      if (dismissed || reserving || !root.isConnected || link.member || !timeLeft() || link.closed ||
        link.expired || state.total>=link.capacity) return;
      if (!PV.online.account) {
        const auth=h('div',{class:'pv-online'});
        const entry=PV.modal.open({title:'Votre compte ProVersets+',body:auth});
        showAuth(auth,()=>{PV.modal.close(entry);reserve();});
        return;
      }
      reserving=true;
      tick();
      lobby.notice.textContent='Réservation en cours…';
      try {
        await api('join',{id,accepted:true});
        if (dismissed || !root.isConnected) return;
        link={...link,member:true,total:Math.min(link.capacity,state.total+1)};
        publicWaiting();
        lobby.notice.textContent='';
        PV.online.refresh().catch(()=>{});
      } catch (error) {
        if (root.isConnected) lobby.notice.textContent=error.message;
      } finally {
        reserving=false;
        if (root.isConnected) {
          tick();
          nextPreviewAt=0;
          poll();
        }
      }
    }

    function makeLobby() {
      const date=h('p',{class:'pv-lobby-date'});
      const title=h('p',{class:'pv-lobby-title'});
      const organizer=h('p',{class:'pv-lobby-organizer'});
      const message=h('p',{class:'pv-invitation-message game-option-hint'});
      const parts=['Jours','Heures','Minutes','Secondes'].map(()=>h('strong',{'data-clock-part':''}));
      const timer=h('div',{class:'pv-lobby-clock',role:'timer','aria-label':'Temps avant le départ'},
        ['Jours','Heures','Minutes','Secondes'].map((unit,index)=>h('div',null,parts[index],h('small',null,unit))));
      const places=h('p',{class:'pv-lobby-places'});
      const fill=h('span',{class:'pv-lobby-fill'});
      const bar=h('div',{class:'pv-lobby-bar',role:'progressbar','aria-label':'Places réservées','aria-valuemin':0},fill);
      const availability=h('p',{class:'pv-lobby-availability',role:'status'});
      const localNotice=h('p',{class:'pv-online-message',role:'status'});
      const book=button('Réserver ma place',reserve,!link.mine);
      const share=button('Partager le lien',()=>card({...link,start:state.start}),true);
      const manage=button('Gérer l’invitation',()=>PV.router.go('/lien/'+id+'?gestion=1'));
      status.append(h('div',{class:'pv-lobby-wordmark'},'PRO VERSETS',h('b',null,'+')),
        h('h2',null,'Salle d’attente'),title,date,timer,places,bar,
        h('div',{class:'pv-online-actions pv-lobby-actions'},book,availability,share,manage),
        localNotice,organizer,message,link.mine ? null : reportButton(id, ['message', 'title']),challengeResources(true));
      return { date,title,organizer,message,parts,places,bar,fill,availability,notice:localNotice,reserve:book,share,manage };
    }

    function stopClocks() {
      clearInterval(clock);
      clearInterval(network);
    }

    function showLobbyModal() {
      page.classList.add('pv-lobby-underlay');
      lobbyModal=PV.modal.open({ title:'Défi à distance', className:'pv-lobby-sheet',
        placement:'bottom', focus:false, backdropDismiss:false,
        body:h('div',null,status,notice), onClose:()=>{
          page.classList.remove('pv-lobby-underlay');
          if (leavingLobby) return;
          dismissed=true;
          stopClocks();
          if (location.hash===invitationHash) PV.router.go('/connexion');
        } });
    }

    function closeLobbyForPlay() {
      if (!lobbyModal) return false;
      leavingLobby=true;
      while (PV.modal.stack.includes(lobbyModal)) PV.modal.close(PV.modal.stack.at(-1),true);
      leavingLobby=false;
      lobbyModal=null;
      root.append(status,notice);
      return true;
    }

    function scoreTable(ranking,round) {
      return h('ol',{class:'pv-rank pv-live-rank'},(ranking||[]).map((item,index)=>
        h('li',null,h('strong',null,(index+1)+'. '+item.pseudo),
          h('span',null,round?(item.roundScores?.[round-1]??0)+' pts ce tour':
            item.roundScores?.length>1?item.roundScores.map((points,i)=>'T'+(i+1)+' '+points).join(' · '):null),
          h('b',null,item.score+' pts'))));
    }

    function correctionCard(answer) {
      const reference=String(answer.reference||'');
      const refParts=reference.match(/^(.+?)\s+(\d+):(\d+)(?:\s*[-–]\s*(\d+))?$/);
      const passage={ref:reference,text:answer.text,book:refParts?.[1],chapter:Number(refParts?.[2]),
        start:Number(refParts?.[3]),end:Number(refParts?.[4]||refParts?.[3])};
      function read(manual=false) {
        if(readingCorrection)return;
        readingCorrection=true;
        listen.disabled=true;
        PV.voice.readCorrection(passage,answer.kind,{manual,onDone:()=>{
          readingCorrection=false;
          listen.disabled=false;
          const resume=pendingQuestion;
          pendingQuestion=null;
          resume?.();
        }});
      }
      const listen=button('Écouter la correction',()=>read(true));
      status.append(h('h2',null,'Correction · Question '+(answer.question%5+1)),
        h('p',{class:'gold-text'},answer.points+' / 10 points'),
        h('strong',null,reference),h('blockquote',{class:'featured-passage'},answer.text),listen,
        h('p',{class:'game-option-hint'},'La partie reprend dans ',h('strong',{'data-transition-clock':''},'…')));
      if(timeLeft()>2&&link.member)read();
    }

    function apply(next) {
      if (state?.now && next.now && Date.parse(next.now)<Date.parse(state.now)) return;
      const isNewQuestion=state?.phase!=='live'||state.question!==next.question;
      state=next;
      correction=next.now ? Date.parse(next.now)-Date.now() : 0;
      if (state.phase==='waiting') {
        if (!lobby) {
          PV.util.clear(status);
          status.classList.add('pv-lobby');
          lobby=makeLobby();
          showLobbyModal();
        }
        const host=challengeHost(link);
        lobby.title.textContent=link.title;
        lobby.date.textContent='Départ le '+dateTime(state.start);
        lobby.organizer.textContent='Organisé par '+host.organizer;
        lobby.message.textContent=host.message;
        lobby.message.hidden=!host.message;
        lobby.places.textContent=state.total+' / '+link.capacity+' places réservées.';
        lobby.bar.setAttribute('aria-valuemax',String(link.capacity));
        lobby.bar.setAttribute('aria-valuenow',String(state.total));
        lobby.fill.style.width=(link.capacity ? 100*state.total/link.capacity : 0)+'%';
        lobby.share.hidden=!(link.mine || link.member);
        lobby.manage.hidden=!link.mine;
        tick();
        return;
      }

      const key=[state.phase,state.round,state.question,state.answered,state.picked].join(':');
      if (signature===key) { tick(); return; }
      signature=key;
      const arrivedFromLobby=closeLobbyForPlay();
      lobby=null;
      PV.util.clear(status);
      status.classList.remove('pv-lobby');
      status.classList.add('panel','gold-edge');
      status.classList.toggle('pv-live-arena',state.phase!=='done');
      if (state.phase==='live') {
        if(link.member && !PV.passes.take('game','remote.'+link.id)){
          status.append(button('Voir mes accès',()=>PV.passes.open(8,'game')));return;
        }
        const top=h('header',{class:'pv-live-studio-head'},
          h('strong',null,'Défi à distance'),
          h('button',{class:'icon-btn',type:'button','aria-label':'Réglages du jeu',
            onclick:()=>PV.play.settings('remote')},icon('settings')));
        const answers = h('div', { class: 'pv-live-options' });
        const referenceQuestion=state.kind==='reference'||(!state.kind&&!/^Quel mot/.test(state.prompt));
        const quote=referenceQuestion?h('blockquote',{class:'qpassage featured-passage'},state.text):
          h('div',{class:'qref'},icon('book'),h('span',null,state.text));
        const spoken=state.text;
        const question=h('div',{class:'qshell quiz-v2 has-match-header pv-live-question'},
          h('h2',{class:'qask'},state.prompt),h('div',{class:'qbook'+(referenceQuestion?' qbook-ref':'')},quote));
        const index=state.question;
        function readQuestion(manual=false){
          const read=()=>{if(root.isConnected&&state.phase==='live'&&state.question===index&&!state.answered&&timeLeft()>0)
            PV.voice.readQuestion(spoken,{manual});};
          if(readingCorrection)pendingQuestion=read;
          else read();
        }
        const dial=h('strong',{class:'qring','data-clock':'','aria-label':'Temps restant'},'…');
        status.append(top,h('div',{class:'pv-live-head'},h('span',null,`Tour ${state.round||1} / ${state.rounds||1} · Question ${state.question%5+1} / 5`),
          h('button',{class:'icon-btn',type:'button','aria-label':'Écouter la question',onclick:()=>readQuestion(true)},icon('volume')),
          dial),h('small',{class:'pv-online-time-warning coach-line',hidden:true},'Dernières secondes'),question,answers);
        PV.gameStudio.clockRelay(status,top,dial,timeLeft()+' s');
        if(isNewQuestion){
          if(PV.experience.animated())PV.ui.typeText(quote,{duration:620});
          if(link.member)readQuestion();
        }
        tick();
        if (link.member) state.options.forEach((text, choice) => {
          const option = button(text, async () => {
            if (sending || state.answered || !timeLeft()) return;
            if(!readingCorrection)PV.voice.stopQuestion();
            sending = true;
            for (const item of answers.children) item.disabled = true;
            try { apply(await api('answer', { id, question: state.question, choice })); notice.textContent = ''; }
            catch (error) { notice.textContent = error.message; for (const item of answers.children) item.disabled = false; }
            finally { sending = false; }
          }, state.picked === choice);
          option.disabled = state.answered||!timeLeft(); answers.append(option);
        });
        if (!link.member) status.append(h('p', {class:'game-option-hint'}, 'Vous suivez le défi en tant qu’organisateur.'));
        if (state.answered) status.append(h('p', { role: 'status' }, 'Réponse enregistrée. La question suivante arrive automatiquement.'));
      } else if(state.phase==='correction'){
        correctionCard(state);
        tick();
      } else if(state.phase==='round_end'){
        status.append(h('h2',null,'Tour '+state.round+' terminé'),scoreTable(state.ranking,state.round),
          h('p',{class:'game-option-hint'},'Tour '+(state.round+1)+' dans ',h('strong',{'data-transition-clock':''},'…')));
        tick();
      } else {
        if(!readingCorrection)PV.voice.stopQuestion();
        status.append(h('h2', null, 'Classement final'),scoreTable(state.ranking));
        if (state.review?.length) status.append(h('h3', null, 'Correction'), ...state.review.map(item =>
          h('details', { class: 'pv-member' }, h('summary', null, item.reference + ' · ' + item.points + ' / 10'), h('p', null, item.text),
            button('Lire dans la Bible', () => PV.bible.open(item)))));
        const priority=state.review?.find(item=>item.points<8);
        if(priority&&PV.gameCoach.enabled('review'))status.append(h('section',{class:'panel coach-report'},
          h('h3',null,'Ma prochaine action'),h('p',null,'Relis ce passage, puis essaie de retrouver sa référence.'),
          button('Revoir '+priority.reference,()=>PV.bible.open(priority))));
        status.append(discoverApplication());
      }
      if (arrivedFromLobby) {
        const heading=status.querySelector('h2');
        heading.tabIndex=-1;
        heading.focus({preventScroll:true});
      }
    }

    const clock=setInterval(tick,200);
    const network=setInterval(poll,1800);
    window.addEventListener('hashchange',()=>PV.voice.stopQuestion(),{once:true});
    publicWaiting();
    poll();
  }

  PV.social = { hub, account, invite, create, prepareQuote, activation, access, discovery, showAuth };
})(window.PV);
