/* PRO VERSETS+ — accueil 6 questions, sans score (Protocole 02, éd. 02).
   Une seule fenêtre, contenu remplacé à chaque étape : aucun empilement de modales. */
(function (PV) {
  'use strict';
  const { h, icon } = PV.util;

  const STEPS = [
    { q: 'As-tu déjà voulu citer un passage sans le retrouver ?', a: ['Souvent', 'Parfois', 'Rarement', 'Jamais'] },
    { q: 'Es-tu impressionné lorsque quelqu’un cite facilement les Écritures ?', a: ['Oui', 'Parfois', 'Non'] },
    { q: 'As-tu déjà essayé de mémoriser régulièrement ?', a: ['J’ai arrêté', 'Je continue', 'Pas encore'] },
    { q: 'Combien de passages penses-tu connaître ?', a: ['0–10', '11–50', '51–100', 'Plus de 100', 'Je ne sais pas'] },
    { q: 'Que souhaites-tu améliorer ?', a: ['Rappel', 'Références', 'Récitation', 'Quantité de passages'] },
    { q: 'Quel rythme est réaliste pour toi ?', a: ['5 min / jour', '10 min / jour', 'Quelques fois par semaine', 'Flexible'] }
  ];

  let state = null;
  let body = null;

  function start(force) {
    if (!force && PV.store.state.prefs.diagnosticDone) return;
    state = { index: 0, answers: [], objective: PV.store.state.prefs.objective || 40 };
    PV.modal.closeAll();
    body = h('div', null);
    PV.modal.open({
      title: 'Fais le point',
      period: 'Six questions, sans score',
      body,
      footer: [h('button', { class: 'btn btn-quiet btn-block', onclick: () => finish(true) }, 'Passer')]
    });
    paint();
  }

  function paint() {
    if (!body) return;
    PV.util.clear(body);
    const step = STEPS[state.index];
    const last = state.index === STEPS.length - 1;
    body.appendChild(h('p', { class: 'tiny dim' }, `Question ${state.index + 1} / ${STEPS.length}`));
    body.appendChild(h('p', { class: 'onb-q' }, step.q));
    body.appendChild(h('div', { class: 'onb-opts' }, step.a.map((label) => h('button', {
      class: 'onb-opt' + (state.answers[state.index] === label ? ' on' : ''),
      onclick: () => {
        state.answers[state.index] = label;
        if (!last) { state.index++; paint(); } else { paint(); }
      }
    }, label))));
    if (last) {
      body.appendChild(h('div', { style: { marginTop: '14px' } },
        h('div', { class: 'section-label', style: { marginTop: '0' } }, 'Objectif indicatif'),
        h('div', { class: 'chips' }, [20, 40, 60, 100].map((n) => h('button', {
          class: 'chip', 'aria-pressed': state.objective === n ? 'true' : 'false',
          onclick: () => { state.objective = n; paint(); }
        }, `${n} passages`))),
        h('p', { class: 'tiny dim', style: { marginTop: '6px' } },
          'Modifiable à tout moment. Aucun quota, aucune pénalité d’absence.')));
    }
    body.appendChild(h('div', { class: 'action-row', style: { marginTop: '14px' } },
      h('button', {
        class: 'btn btn-ghost', disabled: state.index === 0,
        onclick: () => { state.index = Math.max(0, state.index - 1); paint(); }
      }, 'Précédent'),
      last
        ? h('button', { class: 'btn btn-primary', onclick: () => finish(false) }, 'Terminer')
        : h('button', {
            class: 'btn btn-primary', disabled: !state.answers[state.index],
            onclick: () => { state.index++; paint(); }
          }, 'Suivant')));
  }

  function finish(skipped) {
    PV.store.setPref('diagnosticDone', true);
    PV.store.setPref('objective', state.objective || 40);
    PV.store.setProfile({
      diagnostic: { at: Date.now(), skipped: !!skipped, answers: state.answers.slice() }
    });
    PV.modal.closeAll();
    if (!skipped) PV.ui.toast(`Point d’étape enregistré. Objectif : ${state.objective || 40} passages.`);
  }

  PV.onboarding = { start, maybeStart: () => start(false), STEPS };
})(window.PV = window.PV || {});
