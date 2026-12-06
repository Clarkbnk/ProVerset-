/* PRO VERSETS+ — Ma collection : les passages maîtrisés, classés en albums thématiques */
(function (PV) {
  'use strict';
  const { h, icon, plural } = PV.util;
  const { toast } = PV.ui;

  function render() {
    PV.app.renderHeader({});
    const view = document.getElementById('view');
    PV.util.clear(view);

    const cats = PV.CATEGORIES || [];
    const all = PV.store.allPassages();
    const rows = cats.map((cat) => {
      const list = all.filter((p) => p.category === cat);
      const mastered = list.filter((p) => PV.mastery.passageState(p.id).overall === 'maitrise').length;
      const confirm = list.filter((p) => PV.mastery.passageState(p.id).overall === 'a_confirmer').length;
      return { cat, list, mastered, confirm, pct: list.length ? Math.round((mastered / list.length) * 100) : 0 };
    }).sort((a, b) => b.mastered - a.mastered);

    const totalMastered = rows.reduce((n, r) => n + r.mastered, 0);
    const total = all.length;

    const wrap = h('div', null,
      h('div', { class: 'row-between', style: { marginBottom: '8px' } },
        h('button', { class: 'btn btn-quiet', onclick: () => PV.router.back('/progression') }, icon('arrowRight', 'flip'), 'Progression'),
        h('span', { class: 'badge plain' }, icon('star'), `${totalMastered} / ${total}`)
      ),
      h('h1', { style: { fontSize: 'var(--fs-xl)' } }, 'Ma collection'),
      h('p', { class: 'explain', style: { marginTop: '4px' } },
        'Chaque passage maîtrisé rejoint son album thématique. Un album est complet lorsque tous ses passages sont maîtrisés.'),
      h('div', { class: 'panel gold-edge', style: { marginTop: '12px', padding: '14px' } },
        h('div', { class: 'row-between' },
          h('div', null,
            h('div', { class: 'kpi-label' }, 'Collection'),
            h('div', { class: 'kpi-value sm' }, `${totalMastered}`, h('span', { style: { fontSize: '0.9rem', color: 'var(--ivory-40)' } }, ` / ${total}`))),
          h('span', { class: 'due-pill' }, icon('crown'), `${rows.filter((r) => r.mastered > 0).length} albums entamés`))
      ),
      h('div', { class: 'section-label' }, 'Albums thématiques'),
      h('div', { class: 'collection-grid' },
        rows.map((r) => h('button', {
          class: 'album' + (r.mastered === r.list.length && r.list.length ? ' complete' : ''),
          onclick: () => openAlbum(r)
        },
          h('span', { class: 'seal', html: icon('crown') }),
          h('div', { class: 'cat' }, r.cat),
          h('div', { class: 'count' }, `${r.mastered} / ${r.list.length} maîtrisés`),
          h('div', { class: 'track' }, h('i', { style: { width: r.pct + '%' } })),
          h('div', { class: 'pct' }, `${r.pct} %`)
        ))
      ),
      h('div', { class: 'action-row', style: { marginTop: '16px' } },
        h('button', { class: 'btn btn-primary btn-block', onclick: () => { state.revisionMode = 'confirm'; openRevision(); } },
          icon('refresh'), 'Réviser mes passages à confirmer'),
        h('button', { class: 'btn btn-ghost', onclick: () => toast('Astuce : un album complet se fête avec une couronne.') }, icon('info'))
      )
    );
    view.appendChild(wrap);
  }

  const state = { revisionMode: null };

  function openAlbum(r) {
    const list = r.list.slice().sort((a, b) => a.rank - b.rank);
    PV.modal.open({
      title: r.cat,
      period: `${r.mastered} maîtrisés sur ${list.length}`,
      body: h('div', null,
        h('div', { class: 'bar', style: { marginBottom: '12px' } }, h('span', { style: { width: r.pct + '%' } })),
        h('div', { class: 'list' },
          list.map((p) => {
            const st = PV.mastery.passageState(p.id);
            return h('button', {
              class: 'row',
              onclick: () => { PV.modal.closeAll(); PV.router.go('/avancer/passage/' + p.id); }
            },
              h('span', { class: 'grow' },
                h('span', { class: 'ref', style: { display: 'block' } }, p.ref),
                h('span', { class: 'sub', style: { display: 'block' } }, st.lastAt ? PV.util.fmtRelative(st.lastAt) : 'jamais évalué')),
              PV.ui.badge(st.overall));
          }))
      ),
      footer: [
        h('button', {
          class: 'btn btn-ghost',
          onclick: () => {
            PV.modal.closeAll();
            PV.router.go('/avancer/entrainement?ids=' + list.slice(0, 6).map((p) => p.id).join(','));
          }
        }, 'S’entraîner'),
        h('button', {
          class: 'btn btn-primary',
          onclick: () => { PV.modal.closeAll(); PV.router.go('/defi/modes'); }
        }, 'Me tester')
      ]
    });
  }

  function openRevision() {
    const weak = PV.mastery.weakPassages().map((w) => w.passage);
    if (!weak.length) {
      toast('Aucun passage à confirmer : votre collection est à jour.');
      return;
    }
    PV.router.go('/avancer/entrainement?ids=' + weak.slice(0, 8).map((p) => p.id).join(','));
  }

  PV.screens = PV.screens || {};
  PV.screens.collection = render;
})(window.PV = window.PV || {});
