# -*- coding: utf-8 -*-
"""UI : restauration pré-migration et avertissements N4."""
import io

base = r"C:\Users\arnau\OneDrive\Documents\deepseek-harness\default-workspace\pro-versets-plus\assets\js\screens"

p = base + r"\admin.js"
s = io.open(p, encoding="utf-8").read()
old = """      h('p', { class: 'tiny dim', style: { marginTop: '8px' } }, 'Les joueurs ne voient plus l’import : il est réservé à cet espace.')
    ));"""
new = """      h('p', { class: 'tiny dim', style: { marginTop: '8px' } }, 'Les joueurs ne voient plus l’import : il est réservé à cet espace.'),
      (function () {
        const b = PV.store.backupInfo && PV.store.backupInfo();
        if (!b) return h('p', { class: 'tiny dim', style: { marginTop: '8px' } }, 'Aucune sauvegarde pré-migration sur cet appareil.');
        return h('div', { style: { marginTop: '10px' } },
          h('p', { class: 'tiny dim' }, 'Sauvegarde pré-migration du ' + PV.util.fmtDate(b.at) + ' · ' + b.attempts + ' tentatives.'),
          h('button', {
            class: 'btn btn-danger btn-sm',
            onclick: () => PV.modal.confirm({
              title: 'Restaurer la sauvegarde pré-migration ?',
              text: 'Les données actuelles de cet appareil seront remplacées par la sauvegarde. Action irréversible.',
              confirmLabel: 'Restaurer', danger: true
            }).then((ok) => {
              if (!ok) return;
              const r = PV.store.restoreBackup();
              toast(r.ok ? 'Sauvegarde restaurée.' : 'Restauration impossible : ' + r.reason);
              PV.router.render();
            })
          }, icon('refresh'), 'Restaurer la sauvegarde pré-migration'));
      })()
    ));"""
assert old in s
s = s.replace(old, new, 1)
io.open(p, "w", encoding="utf-8").write(s)

q = base + r"\play.js"
t = io.open(q, encoding="utf-8").read()
old2 = "      h('div', { class: 'ctx-row' },"
new2 = """      s.n4Limited ? h('p', { class: 'tiny dim tc', style: { marginTop: '6px', color: 'var(--warn)' } },
        'Offre N4 limitée : ' + s.n4Eligible + ' question(s) longue(s) active(s). Les questions manquantes sont puisées en N3.') : null,
      h('div', { class: 'ctx-row' },"""
assert old2 in t
t = t.replace(old2, new2, 1)
io.open(q, "w", encoding="utf-8").write(t)

r = base + r"\parcours.js"
u = io.open(r, encoding="utf-8").read()
old3 = """        h('p', { class: 'tiny dim', style: { marginTop: '8px' } },
          'Barème score → étoiles provisoire, en attente de validation.')),"""
new3 = """        h('p', { class: 'tiny dim', style: { marginTop: '8px' } },
          'Barème score → étoiles provisoire, en attente de validation.'),
        idx >= 10 ? h('p', { class: 'tiny dim', style: { marginTop: '6px', color: 'var(--warn)' } },
          'Offre N4 limitée : 3 questions longues actives. Les paliers Joseph et Juda ne sont pas finalisés.') : null),"""
assert old3 in u
u = u.replace(old3, new3, 1)
io.open(r, "w", encoding="utf-8").write(u)
print("ui patch ok")
