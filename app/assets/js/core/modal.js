/* PRO VERSETS+ — modales, feuilles inférieures et confirmations */
(function (PV) {
  'use strict';
  const { h, icon } = PV.util;

  const stack = [];

  function layer() { return document.querySelector('.pv-bible-dialog[open] .bible-sheet-layer') || document.getElementById('layer'); }
  function lockBackground(locked) {
    for (const id of ['view', 'tabbar', 'appHeader']) {
      const element = document.getElementById(id);
      if (element) element.inert = locked;
    }
    const frame=document.querySelector('.pv-bible-dialog[open] iframe');
    if(frame) frame.inert=stack.some(entry=>entry.element.parentElement?.classList.contains('bible-sheet-layer'));
  }
  function focusables(sheet) {
    return [...sheet.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')]
      .filter((element) => !element.disabled && element.getClientRects().length);
  }

  /**
   * Ouvre une feuille depuis le bas et protège le focus de l’arrière-plan.
   * @param {{title:string, period?:string, body:Node|Function, footer?:Node, onClose?:Function, dismissible?:boolean, initialFocus?:HTMLElement}} opts
   */
  function open(opts) {
    const o = Object.assign({ dismissible: true }, opts);
    // Une seule modale visible : la précédente reste dans la pile pour le retour.
    const trigger = document.activeElement;
    if (stack.length) {
      const previous = stack[stack.length - 1].element;
      previous.classList.add('hide-layer');
      previous.inert = true;
    }

    const scrim = h('div', { class: 'scrim' });
    const bodyWrap = h('div', { class: 'sheet-body' });
    const content = typeof o.body === 'function' ? o.body() : o.body;
    if (content) bodyWrap.appendChild(content);

    const closeBtn = h('button', {
      class: 'icon-btn close', 'aria-label': 'Fermer', onclick: () => close(entry)
    }, h('span', { html: icon('close') }));

    const sheet = h('div', {
      class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title,
      'aria-describedby': o.descriptionId, tabindex: '-1'
    },
      h('div', { class: 'sheet-grip' }),
      h('div', { class: 'sheet-head' },
        h('div', { class: 'grow' },
          h('h2', null, o.title),
          o.period ? h('div', { class: 'period' }, o.period) : null
        ),
        o.actions || null,
        o.dismissible ? closeBtn : null
      ),
      bodyWrap,
      o.footer ? h('div', { class: 'sheet-foot' }, o.footer) : null
    );

    const wrap = h('div', { class: 'sheet-wrap sheet-wrap-bottom' + (o.className ? ' ' + o.className : '') }, scrim, sheet);
    // freeBackground : tiroir de jeu qui laisse l'écran derrière lui défilable.
    const entry = { element: wrap, sheet, scrim, onClose: o.onClose, bodyWrap, trigger, free: !!o.freeBackground };

    layer().appendChild(wrap);
    stack.push(entry);
    lockBackground(stack.some((item) => !item.free));
    if (o.initialFocus && sheet.contains(o.initialFocus)) o.initialFocus.focus({ preventScroll:true });
    requestAnimationFrame(() => {
      if (stack[stack.length - 1] !== entry) return;
      scrim.classList.add('in');
      sheet.classList.add('in');
      const first = focusables(sheet).find((element) => element !== closeBtn) || closeBtn;
      if (!sheet.contains(document.activeElement)) {
        (o.focus !== false && first.isConnected ? first : sheet).focus({ preventScroll: true });
      }
    });

    scrim.addEventListener('click', () => { if (o.dismissible && o.backdropDismiss !== false) close(entry); });

    document.addEventListener('keydown', onKey);
    function onKey(e) {
      if (stack[stack.length - 1] !== entry || entry.element.parentElement !== layer()) return;
      if (e.key === 'Escape' && o.dismissible) {
        e.preventDefault();
        close(entry);
      }
      if (e.key !== 'Tab') return;
      const elements = focusables(sheet);
      const index = elements.indexOf(document.activeElement);
      if (!elements.length || index < 0 || (e.shiftKey ? index === 0 : index === elements.length - 1)) {
        e.preventDefault();
        (elements[e.shiftKey ? elements.length - 1 : 0] || sheet).focus();
      }
    }

    entry.element._onKey = onKey;
    return entry;
  }

  function close(entry, immediate = false) {
    const idx = stack.indexOf(entry);
    if (idx === -1) return;
    const wasTop = idx === stack.length - 1;
    stack.splice(idx, 1);
    if (wasTop && !immediate && PV.experience) PV.experience.closeLayer(entry);
    else entry.element.remove();
    document.removeEventListener('keydown', entry.element._onKey);
    const prev = stack[stack.length - 1];
    lockBackground(stack.some((item) => !item.free));
    if (prev && wasTop) {
      prev.element.classList.remove('hide-layer');
      prev.element.inert = false;
    }
    if (wasTop && entry.trigger?.isConnected && !entry.trigger.closest('[inert]')) {
      entry.trigger.focus({ preventScroll: true });
    } else if (wasTop && prev) {
      prev.sheet.focus({ preventScroll: true });
    }
    if (entry.onClose) entry.onClose();
  }

  function closeAll() {
    while (stack.length) close(stack[stack.length - 1], true);
  }

  /** Remplace le contenu d'une modale ouverte (navigation interne sans perdre le contexte). */
  function replaceBody(entry, node, title, period) {
    PV.util.clear(entry.bodyWrap).appendChild(node);
    if (title) {
      entry.sheet.querySelector('.sheet-head h2').textContent = title;
      entry.sheet.setAttribute('aria-label', title);
    }
    if (period !== undefined) {
      const p = entry.sheet.querySelector('.period');
      if (p) p.textContent = period;
    }
    entry.bodyWrap.scrollTop = 0;
  }

  function confirm(opts) {
    return new Promise((resolve) => {
      const entry = open({
        title: opts.title,
        body: h('p', { class: 'explain', style: { padding: '4px 0 10px' } }, opts.text),
        footer: [
          h('button', { class: 'btn btn-quiet', onclick: () => { close(entry); resolve(false); } }, opts.cancelLabel || 'Annuler'),
          h('button', {
            class: opts.danger ? 'btn btn-danger' : 'btn btn-primary',
            onclick: () => { resolve(true); close(entry); }
          }, opts.confirmLabel || 'Confirmer')
        ],
        onClose: () => resolve(false)
      });
    });
  }

  function detailSheet(opts) {
    return open(Object.assign({ dismissible: true }, opts));
  }

  PV.modal = { open, close, closeAll, replaceBody, confirm, detailSheet, layer, get stack() { return stack; } };
})(window.PV = window.PV || {});
