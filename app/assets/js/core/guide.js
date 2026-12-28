/* PRO VERSETS+ — guidage : visite guidée, aides contextuelles, explication des processus
   Chaque processus (séance, engagement, défi, progression, administration) est présenté
   en étapes courtes, une seule fois, et reste accessible via le bouton « ? ». */
(function (PV) {
  'use strict';
  const { h, icon } = PV.util;

  const TOURS = {
    bienvenue: {
      title: 'Bienvenue dans PRO VERSETS+',
      steps: [
        { title: 'Les cinq onglets',
          text: 'Focus résume votre activité. Avancer guide votre apprentissage. Parcours vous fait progresser de tribu en tribu. Défi vous permet de jouer à plusieurs. Bible ouvre votre espace de lecture.',
          bullets: ['Aucune note pendant l’apprentissage', 'Retrouvez vos résultats dans Focus ou Paramètres', 'La maîtrise se gagne sur plusieurs jours'] },
        { title: 'Focus — où en suis-je ?',
          text: 'Le verset d’ouverture, vos passages maîtrisés, votre engagement et une seule action recommandée.',
          bullets: ['Touchez un chiffre pour voir son détail', 'Le bouton doré est toujours l’action du moment'] },
        { title: 'Avancer — apprendre sans pression',
          text: 'La séance guidée vous fait lire, compléter puis restituer un passage. Aucun microphone, aucune note.',
          bullets: ['Séance du jour : 3 passes par passage', 'Entraînement libre : voir la réponse quand vous voulez', 'Engagement : un objectif et une échéance'] },
        { title: 'Défi — se tester',
          text: 'Solo, entre amis ou évaluation d’engagement. Le microphone s’active seul, vous avez 3 s de préparation et 5 s pour commencer.',
          bullets: ['Note /10 et fidélité après la réponse', 'Détail et contestation sur demande'] },
        { title: 'Progression — la preuve par les dates',
          text: 'Dans Focus, touchez « Ma progression ». Dans Paramètres, ouvrez « Ma progression et mes statistiques ». Touchez un point de courbe pour en voir le détail.',
          bullets: ['Jour · Semaine · Mois · Période', 'Un passage non testé n’est jamais « oublié »'] }
      ]
    },
    seance: {
      title: 'Comment se déroule une séance',
      steps: [
        { title: '1 · Découverte', text: 'Le passage s’affiche en entier. Lisez-le à voix haute, lentement, pour l’entendre.' },
        { title: '2 · Récitation guidée', text: 'Le début du verset reste visible, la fin est masquée. Devinez la suite avant de révéler.' },
        { title: '3 · Rappel complet', text: 'Seule la référence reste affichée. Récitez de mémoire, puis vérifiez.' },
        { title: '4 · Révision programmée', text: 'Chaque passage terminé revient dans 1 jour, puis 3, 7, 14… L’espacement est la clé de la mémoire.' }
      ]
    },
    engagement: {
      title: 'Créer un engagement utile',
      steps: [
        { title: '1 · Un objectif réaliste', text: '5, 10, 20, 30 passages ou un nombre personnalisé. Mieux vaut un objectif tenu qu’un objectif abandonné.' },
        { title: '2 · Une sélection', text: 'Choisissez une catégorie ou ajustez la sélection à la main.' },
        { title: '3 · Des dates', text: 'Trois semaines minimum : la maîtrise exige des réussites espacées.' },
        { title: '4 · Une évaluation', text: 'Le suivi reste dans Avancer ; l’évaluation notée se lance depuis Défi, et alimente la maîtrise.' }
      ]
    },
    defi: {
      title: 'Comment se déroule un défi',
      steps: [
        { title: '1 · Le mode et le format', text: 'Solo, entre amis ou à distance. Niveau Facile, Moyen ou Pro, et longueur de série.' },
        { title: '2 · Le studio', text: 'Le joueur actif et les scores. La question reste secrète jusqu’au LANCER.' },
        { title: '3 · La dictée', text: '3 s de préparation, microphone automatique, 5 s pour commencer. La transcription s’affiche en direct, sans bouton micro.' },
        { title: '4 · La note', text: 'Note /10, fidélité, détail au toucher. Continuer enregistre le résultat et passe au joueur suivant ou au classement.' }
      ]
    },
    progression: {
      title: 'Lire la Progression',
      steps: [
        { title: '1 · Trois blocs, pas plus', text: 'Maîtrise et variation, courbe du stock, activité — le reste est à un toucher.' },
        { title: '2 · Les filtres', text: 'Jour, Semaine, Mois ou Période : tout se recalcule ensemble, comparaison incluse.' },
        { title: '3 · Du chiffre au détail', text: 'Variation → acquis et régressions → passages → fiche → historique des tentatives.' }
      ]
    },
    admin: {
      title: 'Espace administrateur',
      steps: [
        { title: '1 · Le corpus', text: 'Vérifiez le nombre de passages et la source active (livrée ou importée).' },
        { title: '2 · L’import', text: 'Le CSV est analysé ligne par ligne : un rapport signale les références inconnues, les plages invalides et les doublons.' },
        { title: '3 · Les sauvegardes', text: 'L’import d’une sauvegarde remplace les données de progression : c’est une action d’administration.' }
      ]
    }
  };

  function markSeen(id) {
    const flags = PV.store.state.flags;
    flags.guides = flags.guides || {};
    flags.guides[id] = Date.now();
    PV.store.save();
  }

  function isSeen(id) {
    const flags = PV.store.state.flags;
    return !!(flags.guides && flags.guides[id]);
  }

  /**
   * Visite guidée en surcouche, indépendante du DOM de l'écran.
   * @param {string} id clé de TOURS
   */
  function start(id) {
    const tour = TOURS[id];
    if (!tour) return;
    let idx = 0;

    const card = h('div', { class: 'guide-content' });
    const entry = PV.modal.open({ title: tour.title, body: card, onClose: () => markSeen(id) });

    function close() { PV.modal.close(entry); }
    function draw() {
      PV.util.clear(card);
      const step = tour.steps[idx];
      card.appendChild(h('div', { class: 'guide-top' },
        h('span', { class: 'guide-brand', html: PV.ui.LOGO_MARK }),
        h('button', { class: 'btn btn-quiet btn-sm', onclick: () => close() }, 'Passer')
      ));
      card.appendChild(h('div', { class: 'guide-step-label' }, `Étape ${idx + 1} / ${tour.steps.length}`));
      card.appendChild(h('h2', { class: 'guide-title' }, step.title));
      card.appendChild(h('p', { class: 'guide-text' }, step.text));
      if (step.bullets) {
        card.appendChild(h('ul', { class: 'guide-bullets' },
          step.bullets.map((b) => h('li', null, b))));
      }
      card.appendChild(h('div', { class: 'guide-dots' },
        tour.steps.map((_, i) => h('i', { class: i === idx ? 'on' : '' }))));
      card.appendChild(h('div', { class: 'guide-actions' },
        idx > 0 ? h('button', { class: 'btn btn-ghost', onclick: () => { idx--; draw(); } }, 'Retour') : null,
        h('button', {
          class: 'btn btn-primary',
          onclick: () => {
            if (idx < tour.steps.length - 1) { idx++; draw(); }
            else close();
          }
        }, idx === tour.steps.length - 1 ? 'Compris' : 'Suivant', h('span', { html: icon('arrowRight') }))
      ));
    }
    draw();
  }

  function maybeStart(id) {
    if (isSeen(id)) return;
    start(id);
  }

  /** Aide contextuelle compacte, refermable, affichée en haut d'un écran. */
  function coach(opts) {
    if (PV.store.state.prefs.help === false) return null;
    if (isSeen(opts.id)) return null;
    const card = h('div', { class: 'coach pop-in' },
      h('span', { class: 'coach-ic', html: icon(opts.icon || 'info') }),
      h('div', { class: 'grow' },
        h('div', { class: 'coach-title' }, opts.title),
        h('div', { class: 'coach-text' }, opts.text)),
      h('button', {
        class: 'coach-close', 'aria-label': 'Masquer cette aide',
        onclick: () => { markSeen(opts.id); card.remove(); }
      }, h('span', { html: icon('close') }))
    );
    return card;
  }

  /** Bouton « ? » d'aide, à placer dans les en-têtes. */
  function helpButton(tourId) {
    return h('button', {
      class: 'orb-btn', 'aria-label': 'Aide sur cet écran',
      onclick: () => start(tourId)
    }, h('span', { html: icon('info') }));
  }

  function currentTour() {
    const p = PV.router.path;
    if (p.startsWith('/avancer/seance')) return 'seance';
    if (p.startsWith('/avancer')) return 'bienvenue';
    if (p.startsWith('/defi')) return 'defi';
    if (p.startsWith('/progression')) return 'progression';
    if (p.startsWith('/admin')) return 'admin';
    return 'bienvenue';
  }

  PV.guide = { start, maybeStart, coach, helpButton, isSeen, markSeen, TOURS, currentTour };
})(window.PV = window.PV || {});
