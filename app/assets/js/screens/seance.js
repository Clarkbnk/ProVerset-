/* PRO VERSETS+ — séance courte sur la citation validée, sans notation. */
(function (PV) {
  'use strict';
  const { h, icon, plural } = PV.util;
  const { passageText, sourceSheet, learningActions } = PV.ui;
  const state = { plan: [], index: 0, stage: 'discover', finished: [], roadmap: false, revealed: false };
  let tracker = null;

  function learnable(passage) {
    return !!(passage && (passage.modes?.dictee || passage.modes?.mots || passage.modes?.reference));
  }

  function compose() {
    const maxReviews = PV.store.state.prefs.learningRhythm === 'courte' ? 1 : 2;
    const due = PV.store.dueReviews().filter(learnable).slice(0, maxReviews);
    const used = new Set(due.map(({ id }) => id));
    const pool = PV.store.allPassages().filter(learnable);
    const themes = PV.store.state.prefs.learningThemes || [];
    const priorities = pool.filter((passage) => !used.has(passage.id) && !PV.store.learned(passage))
      .sort((left, right) => Number(themes.includes(right.category)) - Number(themes.includes(left.category)) ||
        Number(left.level || 2) - Number(right.level || 2) || left.rank - right.rank);
    const next = priorities[0] || pool.find((passage) => !used.has(passage.id) && !PV.mastery.isMastered(passage.id));
    return next ? due.concat(next) : due;
  }

  function start(ids) {
    begin(Array.isArray(ids) ? ids.map(PV.store.getPassage).filter(learnable).slice(0, 3) : compose(), false);
  }

  function startRoadmap() {
    const { learningRhythm, learningThemes = [] } = PV.store.state.prefs;
    const short = learningRhythm === 'courte';
    const alerts = Object.values(PV.study.data().passages)
      .filter(row => Object.keys(row.alerts || {}).length)
      .map(row => PV.store.getPassage(row.passageId)).filter(learnable);
    const review = alerts.concat(PV.store.dueReviews().filter(learnable));
    const due = [...new Map(review.map(passage => [passage.id,passage])).values()].slice(0, short ? 1 : 3);
    const used = new Set(due.map(({ id }) => id));
    const pool = PV.store.allPassages().filter(learnable).sort((a, b) => a.rank - b.rank);
    const selected = Object.values(PV.study.data().passages)
      .filter(row=>row.status==='pending').map(row=>PV.store.getPassage(row.passageId)).filter(learnable);
    const picked = new Set(selected.map(passage=>passage.id));
    const suggested = pool.filter(({ id }) => !used.has(id) && !picked.has(id) && !PV.store.attemptsFor(id).length && !PV.store.spacingFor(id))
      .sort((a, b) => Number(learningThemes.includes(b.category)) - Number(learningThemes.includes(a.category)))
    const fresh = selected.filter(passage=>!used.has(passage.id)).concat(suggested)
      .slice(0, short ? 1 : 2);
    const weak = PV.mastery.weakPassages().map(({ passage }) => passage).filter(learnable);
    const plan = due.concat(fresh);
    begin(plan.length ? plan : (weak.length ? weak : pool).slice(0, 2), true);
  }

  function begin(plan, roadmap) {
    if(plan.length && PV.passes?.take('training')===false)return;
    tracker?.stop();
    state.plan = plan;
    state.roadmap = roadmap;
    state.index = 0;
    state.stage = 'discover';
    state.revealed = false;
    state.finished = [];
    tracker = state.plan.length ? PV.store.startActivity('apprentissage') : null;
    PV.router.go('/avancer/seance');
  }

  function render() {
    PV.app.renderHeader({ onBack: quit });
    const view = document.getElementById('view');
    PV.util.clear(view);
    const passage = state.plan[state.index];
    if (!passage) {
      view.appendChild(state.finished.length || (state.roadmap && state.plan.length) ? summary() : PV.ui.empty({
        icon: 'book', title: 'Aucune citation dans cette séance',
        text: 'Choisissez une citation ou une collection dans Avancer.',
        action: { label: 'Explorer', onClick: () => PV.router.go('/avancer/recherche') }
      }));
      return;
    }
    if (state.roadmap) {
      view.appendChild(roadmapView(passage));
      return;
    }
    const excerpt = passageText(passage);
    const discovery = state.stage === 'discover';
    const review = state.stage === 'review';
    const title = discovery ? 'Découvrir la citation' : review ? 'Correction' : 'Se rappeler la citation';
    const text = discovery ? excerpt : review ? null : 'Essayez de réciter l’extrait de mémoire, puis comparez votre réponse.';
    const card = h('section', { class: 'seance-card' },
      h('div', { class: 'step-label' }, 'Citation ' + (state.index + 1) + ' / ' + state.plan.length),
      h('h1', null, title), h('div', { class: 'ref-big' }, passage.ref),
      text ? h('p', { class: 'verse' }, text) : h('div', { class: 'learning-context' },
        h('p', { class: 'verse' }, PV.quiz.highlightedPassage(passage)),
        h('small', { class: 'dim' }, passage.translationLabel || 'Louis Segond 1910')));
    const options = [];
    if (discovery || review) {
      options.push({ label: 'Écouter l’extrait', icon: 'volume', run: () => { PV.voice.speak(excerpt); } },
        { label: 'Voir le passage source', icon: 'book', run: () => sourceSheet(passage) });
      if (passage.modes.mots) options.push({ label: 'Mots du verset', icon: 'puzzle',
        run: () => PV.router.go('/avancer/mots?passage=' + passage.id + '&source=seance') });
      if (passage.modes.reference) options.push({ label: 'Retrouver la référence', icon: 'target',
        run: () => PV.router.go('/avancer/reference?passage=' + passage.id + '&source=seance') });
      if (passage.modes.dictee) options.push({ label: 'Récitation guidée', icon: 'mic',
        run: () => PV.play.startLearningRecall(passage, { guided: true, returnTo: '/avancer/seance' }) });
    }
    options.push(trainingSettings(title), { label: 'Quitter la séance', icon: 'close', run: quit });
    const primary = h('button', { class: 'btn btn-primary', onclick: () => advance(passage) },
      discovery ? 'M’exercer' : review ? 'Programmer la révision' : 'Voir la correction', icon('arrowRight'));
    view.appendChild(h('div', { class: 'learning-screen' }, card, learningActions(primary, options)));
  }

  function roadmapView(passage) {
    const excerpt = passageText(passage);
    const reading = state.stage === 'discover';
    const guided = state.stage === 'guided';
    const words = excerpt.split(/\s+/);
    const cut = Math.min(words.length - 1, Math.max(1, Math.round(words.length * .55)));
    const body = reading || state.revealed ? excerpt : guided
      ? [words.slice(0, cut).join(' '), h('span', { class: 'masked', 'aria-label': 'Fin masquée' }, ' · · ·')]
      : 'Récitez la citation de mémoire, puis vérifiez.';
    const card = h('section', { class: 'seance-card' },
      h('div', { class: 'step-label' }, 'Passage ' + (state.index + 1) + ' / ' + state.plan.length +
        ' · Étape ' + (reading ? 1 : guided ? 2 : 3) + ' / 3'),
      h('h1', null, reading ? 'Découverte' : guided ? 'Récitation guidée' : 'Rappel complet'),
      h('div', { class: 'ref-big' }, passage.ref), h('p', { class: 'verse' }, body),
      h('p', { class: 'hint' }, state.revealed ? 'Comparez avec votre réponse.' : reading
        ? 'Lisez la citation à voix haute, lentement.' : guided ? 'Retrouvez la fin de la citation.' : 'À voix haute ou mentalement.'));
    const primary = h('button', { class: 'btn btn-primary', onclick: () => {
      PV.voice.stopSpeaking();
      if (reading) {
        PV.store.recordLearning(passage, 'decouverte');
        state.stage = 'guided';
      } else if (!state.revealed) {
        state.revealed = true;
      } else if (guided) {
        state.stage = 'recall';
        state.revealed = false;
      } else {
        PV.store.recordLearning(passage, 'rappel_guide', true);
        PV.store.scheduleReview(passage.id);
        state.finished.push(passage);
        nextRoadmapPassage();
        return;
      }
      render();
    } }, reading ? 'J’ai lu, continuer' : !state.revealed ? 'Voir la réponse' : guided ? 'Suivant' : 'Programmer la révision',
    icon('arrowRight'));
    const options = [];
    if (reading || state.revealed) options.push({ label: 'Écouter l’extrait', icon: 'volume', run: () => PV.voice.speak(excerpt) });
    options.push(trainingSettings('Feuille de route'),{ label: 'Passer ce passage', icon: 'arrowRight', run: nextRoadmapPassage },
      { label: 'Quitter la séance', icon: 'close', run: quit });
    return h('div', { class: 'learning-screen' }, card, learningActions(primary, options));
  }

  function trainingSettings(exercise) {
    return {label:'Réglages du jeu',icon:'settings',run:()=>PV.play.settings('training',{exercise,count:state.plan.length})};
  }

  function nextRoadmapPassage() {
    PV.voice.stopSpeaking();
    state.index++;
    state.stage = 'discover';
    state.revealed = false;
    if (state.index >= state.plan.length) { tracker?.stop(); tracker = null; }
    render();
  }

  function advance(passage) {
    PV.voice.stopSpeaking();
    if (state.stage === 'discover') {
      PV.store.recordLearning(passage, 'decouverte');
      state.stage = 'recall';
    } else if (state.stage === 'recall') {
      state.stage = 'review';
    } else {
      PV.store.recordLearning(passage, 'rappel_guide', true);
      PV.store.scheduleReview(passage.id);
      state.finished.push(passage);
      state.index++;
      state.stage = 'discover';
      if (state.index >= state.plan.length) { tracker?.stop(); tracker = null; }
    }
    render();
  }

  function summary() {
    const eligible = !state.roadmap && state.finished.find((passage) => passage.modes.dictee);
    const action = eligible
      ? h('button', { class: 'btn btn-primary', onclick: () => PV.play.startLearningRecall(eligible) }, 'Vérifier sans aide')
      : h('button', { class: 'btn btn-primary', onclick: quit }, 'Retour à Avancer');
    return h('div', { class: 'learning-screen' },
      h('div', { class: 'panel gold-edge' }, h('h1', null, 'Séance terminée'),
        h('p', null, state.finished.length + ' ' + plural(state.finished.length, 'citation travaillée', 'citations travaillées')),
        h('details', null, h('summary', null, 'Prochaines révisions'), state.finished.map((passage) => {
          const spacing = PV.store.spacingFor(passage.id);
          return h('p', null, passage.ref + ' · ' + (spacing ? PV.util.fmtDateShort(spacing.next) : 'à programmer'));
        }))),
      learningActions(action, state.roadmap ? [{ label: 'Nouvelle séance', icon: 'refresh', run: () => {
        startRoadmap();
        render();
      } }] : eligible ? [{ label: 'Retour à Avancer', icon: 'arrowRight', run: quit }] : []));
  }

  function quit() {
    PV.voice.stopSpeaking();
    tracker?.stop();
    tracker = null;
    state.plan = [];
    state.finished = [];
    PV.router.go('/avancer');
  }

  PV.screens.seance = render;
  PV.screens.seanceStart = start;
  PV.screens.roadmapStart = startRoadmap;
  PV.screens.seanceState = state;
})(window.PV = window.PV || {});
