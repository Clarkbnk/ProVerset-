/* PRO VERSETS+ — composants d'interface partagés */
(function (PV) {
  'use strict';
  const { h, icon, fmtDate, fmtDuration, pct } = PV.util;

  function badge(status) {
    const meta = PV.mastery.STATUS[status] || PV.mastery.STATUS.nouveau;
    return h('span', { class: `badge ${meta.badge}` }, meta.label);
  }

  function deltaEl(value, opts) {
    const o = opts || {};
    const dir = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
    const sign = value > 0 ? '+' : value < 0 ? '−' : '';
    const txt = value === 0 ? 'stable' : `${sign}${Math.abs(value)}${o.suffix || ''}`;
    return h('span', { class: `delta ${dir}` }, icon(dir === 'up' ? 'arrowUp' : dir === 'down' ? 'arrowDown' : 'chart'), txt);
  }

  function kpiValue(value, label) {
    return h('div', null, h('div', { class: 'kpi-value' }, String(value)), h('div', { class: 'kpi-label' }, label));
  }

  function ring(pctValue, centerText) {
    const r = 26;
    const c = 2 * Math.PI * r;
    const off = c * (1 - PV.util.clamp(pctValue, 0, 100) / 100);
    const wrap = h('div', { class: 'ring', html: `
      <svg viewBox="0 0 62 62" aria-hidden="true">
        <defs><linearGradient id="ringGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#E3C07A"/><stop offset="100%" stop-color="#BD9143"/>
        </linearGradient></defs>
        <circle class="track" cx="31" cy="31" r="${r}"/>
        <circle class="fill" cx="31" cy="31" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${off}"/>
      </svg>` });
    wrap.appendChild(h('span', { class: 'val' }, centerText));
    return wrap;
  }

  /**
   * Courbe interrogable : chaque point ouvre une explication.
   * @param {Array<{at:number,value:number}>} points
   */
  function chart(points, opts) {
    const o = Object.assign({ height: 132, onPoint: null, labelEvery: 0 }, opts || {});
    const W = 320, H = o.height, padL = 26, padR = 6, padT = 10, padB = 20;
    const values = points.map((p) => p.value);
    const max = Math.max(1, ...values);
    const min = Math.min(...values, 0);
    const span = Math.max(1, max - min);
    const x = (i) => padL + (i * (W - padL - padR)) / Math.max(1, points.length - 1);
    const y = (v) => padT + (H - padT - padB) * (1 - (v - min) / span);

    const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
    const area = `${line} L${x(points.length - 1).toFixed(1)},${H - padB} L${x(0).toFixed(1)},${H - padB} Z`;

    const gridVals = [min, Math.round((min + max) / 2), max];
    const grid = gridVals.map((v) => `<line x1="${padL}" y1="${y(v)}" x2="${W - padR}" y2="${y(v)}"/>`).join('');

    const labels = [];
    labels.push({ i: 0, text: fmtDate(points[0].at).replace(/\s\d{4}$/, '') });
    if (points.length > 1) {
      const mid = Math.floor((points.length - 1) / 2);
      labels.push({ i: mid, text: fmtDate(points[mid].at).replace(/\s\d{4}$/, '') });
      labels.push({ i: points.length - 1, text: fmtDate(points[points.length - 1].at).replace(/\s\d{4}$/, '') });
    }

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'chart');
    svg.setAttribute('role', 'img');
    svg.innerHTML = `
      <defs>
        <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#BD9143" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#BD9143" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <g class="grid">${grid}</g>
      <path class="area" d="${area}"/>
      <path class="line" d="${line}"/>
      ${points.map((p, i) => `<circle class="pt" cx="${x(i)}" cy="${y(p.value)}" r="3"/>`).join('')}
      ${points.map((p, i) => `<circle class="hit" cx="${x(i)}" cy="${y(p.value)}" r="9" data-i="${i}"/>`).join('')}
      ${labels.map((l) => `<text class="lbl" x="${x(l.i)}" y="${H - 6}" text-anchor="${l.i === 0 ? 'start' : l.i === points.length - 1 ? 'end' : 'middle'}">${l.text}</text>`).join('')}
      <text class="lbl" x="${padL - 4}" y="${y(max) + 3}" text-anchor="end">${max}</text>
      <text class="lbl" x="${padL - 4}" y="${y(min) + 3}" text-anchor="end">${min}</text>
    `;
    if (o.onPoint) {
      svg.querySelectorAll('.hit').forEach((hit) => {
        hit.addEventListener('click', (ev) => {
          ev.stopPropagation();
          o.onPoint(points[Number(hit.dataset.i)], Number(hit.dataset.i));
        });
      });
    }
    return svg;
  }

  function barLine(label, value, max, display) {
    return h('div', { class: 'bar-line' },
      h('span', null, label),
      h('span', { class: 'tr' }, h('i', { style: { width: `${max ? Math.round((value / max) * 100) : 0}%` } })),
      h('span', { class: 'n' }, display !== undefined ? display : String(value))
    );
  }

  function empty(opts) {
    return h('div', { class: 'empty' },
      h('div', { class: 'glyph', html: icon(opts.icon || 'book') }),
      h('h3', null, opts.title),
      h('p', null, opts.text),
      opts.action ? h('button', { class: 'btn btn-primary', onclick: opts.action.onClick }, opts.action.label) : null
    );
  }

  function toast(message, ms) {
    const layer=PV.modal.layer();
    layer.querySelectorAll('.toast').forEach((toast) => toast.remove());
    const el = h('div', { class: 'toast', role: 'status' }, message);
    layer.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => {
      el.classList.remove('in');
      setTimeout(() => el.remove(), 320);
    }, ms || 2600);
  }

  function appendPages(container,rows,render,size=7) {
    let shown=0;
    const more=h('button',{type:'button',class:'btn btn-ghost pv-list-more',onclick:()=>append()},'Voir plus');
    function append() {
      const nodes=rows.slice(shown,shown+size).map(render);
      if(more.isConnected)more.before(...nodes);else container.append(...nodes);
      shown+=nodes.length;
      if(shown<rows.length) {
        more.textContent='Voir plus · '+(rows.length-shown)+' restant'+(rows.length-shown===1?'':'s');
        if(!more.parentNode)container.append(more);
      } else if(more.parentNode) {
        const focus=more===document.activeElement;
        more.remove();
        if(focus)nodes[0]?.focus?.({preventScroll:true});
      }
    }
    append();return container;
  }

  function celebrate() {
    if (document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('#layer .celebrate').forEach((effect) => effect.remove());
    const wrap = h('div', { class: 'celebrate', 'aria-hidden': 'true' }, h('div', { class: 'burst' }));
    document.getElementById('layer').appendChild(wrap);
    setTimeout(() => wrap.remove(), 2000);
  }

  function motionReduced() {
    return document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  const typing = new WeakMap();
  function typeText(element,{duration:durationOverride,onDone}={}) {
    typing.get(element)?.();
    if (!element?.isConnected||motionReduced()||!element.textContent.trim()) {onDone?.();return;}
    const text = element.textContent;
    const visible = h('span', { 'aria-hidden': 'true' }, [...element.childNodes]);
    const accessible = h('span', { class: 'sr-only' }, text);
    visible.className = 'type-visible';
    const sizing = visible.cloneNode(true);
    sizing.className = 'type-sizing';
    const stack = h('span', { class: 'type-stack' }, sizing, visible);
    element.append(accessible, stack);
    const walker = document.createTreeWalker(visible, NodeFilter.SHOW_TEXT);
    const characters = [];
    while (walker.nextNode()) characters.push([walker.currentNode, [...walker.currentNode.data]]);
    const count = characters.reduce((sum, [, letters]) => sum + letters.length, 0);
    const duration=durationOverride??Math.max(240,Math.min(1100,count*13));
    const start = performance.now();
    let frame;
    function paint(amount) {
      for (const [node, letters] of characters) {
        node.data = letters.slice(0, Math.max(0, amount)).join('');
        amount -= letters.length;
      }
    }
    function finish() {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', finish, true);
      typing.delete(element);
      if (stack.parentNode === element) {
        paint(count);
        element.replaceChildren(...visible.childNodes);
      }
      onDone?.();
    }
    function tick(now) {
      if (!element.isConnected || now >= start + duration) { finish(); return; }
      paint(Math.max(1, Math.round(count * (now - start) / duration)));
      frame = requestAnimationFrame(tick);
    }
    paint(1);
    typing.set(element, finish);
    document.addEventListener('pointerdown', finish, { capture: true, once: true });
    frame = requestAnimationFrame(tick);
  }


  let gameAudio;
  const activeGameNotes = new Set();
  function stopGameSound() {
    for (const note of activeGameNotes) { try { note.stop(); } catch {} }
    activeGameNotes.clear();
  }
  function gameSound(cue) {
    const prefs = PV.store.state.prefs;
    const music = cue === 'intro' || cue === 'outro';
    if (!(music ? prefs.gameMusic : prefs.sound) || !window.AudioContext || PV.experience?.audible() === false) return;
    const level = Number(prefs[music ? 'musicVolume' : 'effectsVolume'] ?? .65);
    if (level <= 0) return;
    const notes = { prepare:[392], step:[587.33], retry:[254], warning:[349,349],
      success:[523.25,659.25], unlock:[523.25,659.25,783.99],
      intro:[392,523.25,659.25,523.25], outro:[523.25,659.25,783.99,1046.5] }[cue];
    if (!notes) return;
    if (!gameAudio && !navigator.userActivation?.isActive && cue !== 'prepare') return;
    try {
      gameAudio ||= new AudioContext();
      if (gameAudio.state === 'suspended' && navigator.userActivation?.isActive) gameAudio.resume().catch(() => {});
      const start = gameAudio.currentTime;
      notes.forEach((frequency, index) => {
        const at = start + index * .09;
        const oscillator = gameAudio.createOscillator();
        const volume = gameAudio.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        volume.gain.setValueAtTime(.001, at);
        volume.gain.linearRampToValueAtTime(Math.max(.001, .04 * level), at + .02);
        volume.gain.exponentialRampToValueAtTime(.001, at + .15);
        oscillator.connect(volume).connect(gameAudio.destination);
        activeGameNotes.add(oscillator);
        oscillator.onended = () => activeGameNotes.delete(oscillator);
        oscillator.start(at);
        oscillator.stop(at + .16);
      });
    } catch { /* Le retour visuel reste suffisant. */ }
  }

  function passageRow(passage, opts) {
    const o = opts || {};
    const st = PV.mastery.passageState(passage.id);
    return h('button', { class: 'row', onclick: () => o.onClick && o.onClick(passage) },
      h('span', { class: 'grow' },
        h('span', { class: 'ref', style: { display: 'block' } }, passage.ref),
        h('span', { class: 'sub', style: { display: 'block' } }, `${passage.category} · ${passage.themes.slice(0, 2).join(', ')}`)
      ),
      badge(st.overall),
      h('span', { class: 'chev', html: icon('chevron') })
    );
  }

  // Les entrées gardent l'ordre et le périmètre du chiffre que l'on vient de toucher.
  function passageList(entries, emptyText = 'Aucun passage pour cette sélection.') {
    if (!entries.length) return h('p',{class:'explain'},emptyText);
    return appendPages(h('div',{class:'bible-list'}),entries,entry => {
      const passage = PV.store.getPassage(entry.passageId) || (entry.key && PV.study.stored(entry.key));
      return h('button',{class:'bible-result pv-result-passage',type:'button',disabled:!passage,
        onclick:()=>PV.bibleHub.passageSheet(passage)},
        h('strong',null,passage?.ref || 'Passage indisponible'),
        h('small',null,entry.note || passage?.excerpt || passage?.text),
        passage ? icon('chevron') : null);
    });
  }

  function statChip(label, value) {
    return h('div', { class: 'mini-kpi' }, h('div', { class: 'v' }, value), h('div', { class: 'k' }, label));
  }

  function scoreColor(n) { return n >= 9 ? 'var(--success)' : n >= 7 ? 'var(--gold-300)' : 'var(--warn)'; }

  function activityLabel(kind) {
    return ({ apprentissage: 'Apprentissage', entrainement: 'Entraînement', defi: 'Défi', evaluation: 'Évaluation' })[kind] || kind;
  }

  /* ---------- Identité visuelle d'arène (visuels 1 à 4) ---------- */

  const LOGO_MARK = `
    <svg viewBox="0 0 240 240" fill="none" aria-hidden="true" class="logo-mark">
      <defs>
        <linearGradient id="lgGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFF7E0"/><stop offset="28%" stop-color="#F0D9A4"/>
          <stop offset="54%" stop-color="#E3C07A"/><stop offset="78%" stop-color="#BD9143"/><stop offset="100%" stop-color="#8C6624"/>
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="111" stroke="url(#lgGold)" stroke-width="7" opacity="0.55"/>
      <path d="M68 104 L82 58 L98 82 L120 44 L142 82 L158 58 L172 104 Z" fill="url(#lgGold)"/>
      <rect x="68" y="104" width="104" height="12" rx="5" fill="url(#lgGold)"/>
      <path d="M120 126 C 100 116, 72 114, 46 120 L 46 176 C 72 170, 100 172, 120 184 Z" fill="url(#lgGold)" opacity="0.2"/>
      <path d="M120 126 C 140 116, 168 114, 194 120 L 194 176 C 168 170, 140 172, 120 184 Z" fill="url(#lgGold)" opacity="0.2"/>
      <path d="M120 126 C 100 116, 72 114, 46 120 L 46 176 C 72 170, 100 172, 120 184" stroke="url(#lgGold)" stroke-width="9" stroke-linejoin="round"/>
      <path d="M120 126 C 140 116, 168 114, 194 120 L 194 176 C 168 170, 140 172, 120 184" stroke="url(#lgGold)" stroke-width="9" stroke-linejoin="round"/>
      <path d="M120 126 L120 184" stroke="url(#lgGold)" stroke-width="7"/>
    </svg>`;

  /** Logo + mot-symbole doré + devise optionnelle. */
  function lockup(opts) {
    const o = opts || {};
    return h('div', { class: 'lockup' + (o.small ? ' small' : '') },
      h('img', { class:'pv-brand-logo pv-lockup-image', src:'assets/branding/logo.webp', alt:'Pro Versets+' }),
      o.tagline ? h('span', { class: 'lockup-tag' }, 'Apprends · Relève le défi · Deviens champion') : null
    );
  }

  const AVATAR_TINTS = [
    'linear-gradient(160deg,#20457f,#0d2148)',
    'linear-gradient(160deg,#2a3f6b,#101f3c)',
    'linear-gradient(160deg,#3a4b74,#141f38)',
    'linear-gradient(160deg,#1f3a63,#0a1a35)'
  ];

  function hashName(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  /** Médaillon de joueur : anneau doré, initiales, couronne optionnelle. */
  function avatar(name, opts) {
    const o = opts || {};
    const size = o.size || 44;
    const clean = (name || '?').trim();
    const parts = clean.split(/\s+/);
    const initials = (parts.length > 1 ? parts[0][0] + parts[1][0] : clean.slice(0, 2)).toUpperCase();
    const tint = AVATAR_TINTS[hashName(clean) % AVATAR_TINTS.length];
    const portrait = typeof o.photo === 'string' && o.photo.startsWith('data:image/jpeg;base64,') ? o.photo
      : Number.isInteger(o.portrait) && o.portrait >= 0 && o.portrait < 4
        ? 'assets/img/relief/portrait-' + o.portrait + '.webp' : null;
    return h('span', {
      class: 'pva' + (o.crown ? ' crowned' : '') + (o.glow ? ' glow' : ''),
      style: { '--sz': size + 'px', backgroundImage: tint },
      'aria-hidden': 'true'
    },
      portrait
        ? h('img', { class: 'pva-portrait', alt: '', src:portrait })
        : h('span', { class: 'pva-ini', style: { fontSize: Math.round(size * 0.36) + 'px' } }, initials),
      o.crown ? h('span', { class: 'pva-crown', html: icon('crown') }) : null
    );
  }

  /** Onde vocale décorative (réagit à la parole quand elle est active). */
  function wave(count) {
    const n = count || 27;
    const bars = [];
    for (let i = 0; i < n; i++) {
      const center = 1 - Math.abs(i - (n - 1) / 2) / ((n - 1) / 2);
      const base = Math.round(24 + center * 58 + (i % 3) * 7);
      bars.push(h('i', { style: { '--h': base + '%', animationDelay: (i * 60) + 'ms' } }));
    }
    return h('div', { class: 'wave', 'aria-hidden': 'true' }, bars);
  }

  function laurel(side) {
    // Branche de laurier : tige courbe + feuilles en ellipse le long de la tige
    const leaves = [];
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const x = 24 + 18 * Math.sin(t * 1.25);
      const y = 108 - t * 76;
      const rot = -38 + t * 10;
      leaves.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="9" ry="3.4" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})"/>`);
    }
    return h('span', {
      class: 'laurel ' + side,
      'aria-hidden': 'true',
      html: `<svg viewBox="0 0 60 120" fill="none">
        <defs><linearGradient id="lrl" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="#A87C33"/><stop offset="45%" stop-color="#E3C07A"/><stop offset="100%" stop-color="#FFF3D2"/>
        </linearGradient></defs>
        <g fill="url(#lrl)">
          ${leaves.join('')}
        </g>
        <path d="M22 114 C 34 92 40 64 32 30" stroke="url(#lrl)" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      </svg>`
    });
  }

  /** Plaque hexagonale dorée (chips de contexte, référence, titres). */
  function hexPlate(content, opts) {
    const o = opts || {};
    return h('div', { class: 'hex' + (o.big ? ' big' : '') + (o.dark ? ' dark' : '') + (o.cls ? ' ' + o.cls : '') },
      h('span', { class: 'hex-inner' }, content)
    );
  }

  /**
   * Bouton retour commun à toutes les pages autres que l'accueil (même forme que celui de l'espace Bible).
   * Onglet principal → accueil ; sous-page → page précédente, à défaut son onglet.
   */
  function goBack() {
    const path = PV.router.path;
    const tabs = (PV.app?.TABS || []).map((t) => t.path);
    if (tabs.includes(path)) { PV.router.go('/focus'); return; }
    const root = '/' + (path.split('/')[1] || 'focus');
    PV.router.back(tabs.includes(root) ? root : '/focus');
  }

  function backButton(onClick) {
    if (PV.router.path === '/focus' && !onClick) return null;
    return h('button', { type: 'button', class: 'pv-back-btn', 'aria-label': 'Retour',
      onclick: onClick || goBack, html: icon('arrowRight', 'flip') });
  }

  /** En-tête d'arène des quatre fenêtres principales : identité + niveau + série + aide. */
  function rootChrome() {
    const lv = PV.analytics.playerLevel();
    const st = PV.analytics.streak();
    const tour = (PV.guide && PV.guide.currentTour) ? PV.guide.currentTour() : 'bienvenue';
    return h('div', { class: 'root-chrome' },
      backButton(),
      h('button', {
        class: 'rc-avatar-btn', 'aria-label': 'Profil',
        onclick: () => PV.screens.transverse.profil()
      }, avatar(PV.store.state.profile.name, { size: 36 })),
      h('button', { class:'rc-brand bible-logo-entry', type:'button', 'aria-label':'Ouvrir l’espace Bible',
        onclick:() => PV.bibleHub.enter(PV.router.path) }, lockup({ small: true })),
      h('div', { class: 'rc-chips' },
        h('span', { class: 'chip-level', title: 'Niveau' }, h('span', { html: icon('star') }), `Niv. ${lv.level}`),
        h('span', { class: 'chip-streak' + (st > 1 ? ' hot' : ''), title: 'Jours consécutifs' },
          h('span', { html: icon('flame') }), `${st} j`),
        h('button', {
          class: 'chip-help', 'aria-label': 'Aide sur cet écran',
          onclick: () => PV.guide.start(tour)
        }, h('span', { html: icon('info') }))
      )
    );
  }

  function passageText(passage) {
    return passage.excerpt || passage.text;
  }

  function actionSheet(title, actions) {
    const entry = PV.modal.open({ title, body: h('div', { class: 'action-sheet-list' },
      actions.map(([glyph, label, run, note]) => h('button', { class: 'row', type: 'button',
        onclick: () => { PV.modal.close(entry); run(); } },
        h('span', { class: 'lead-icon' }, icon(glyph)),
        h('span', { class: 'grow' }, h('strong', null, label), note ? h('small', null, note) : null),
        icon('chevron')))) });
    return entry;
  }

  function learningActions(primary, options) {
    const more = options?.length ? h('button', { class: 'btn btn-ghost', type: 'button', 'aria-haspopup': 'dialog',
      onclick: () => {
        const entry = PV.modal.open({ title: 'Actions sur la citation',
          body: h('div', { class: 'learning-choices' }, options.map(({ label, icon: glyph, run }) =>
            h('button', { class: 'row', type: 'button', onclick: () => { PV.modal.close(entry); run(); } }, icon(glyph), label))) });
      } }, 'Options') : null;
    return h('div', { class: 'learning-dock' }, more, primary);
  }

  function sourceSheet(passage) {
    return PV.passageSheet.open(passage);
  }

  /** Texte intégral avec l'extrait clé souligné (addendum v2, §3). */
  function verseWithExtract(passage, opts) {
    const o = opts || {};
    const text = passage.text || '';
    const ex = passage.extract;
    const p = h(o.tag || 'p', { class: o.class || 'verse-text' });
    if (!ex || typeof ex.start !== 'number' || ex.end <= ex.start) {
      p.appendChild(document.createTextNode(text));
      return p;
    }
    p.appendChild(document.createTextNode(text.slice(0, ex.start)));
    p.appendChild(h('mark', { class: 'extract-mark' }, text.slice(ex.start, ex.end)));
    p.appendChild(document.createTextNode(text.slice(ex.end)));
    return p;
  }

  /** Niveau intrinsèque du passage (1 à 4). */
  function levelTag(level) {
    return h('span', { class: 'tag level-tag' }, `Niv. ${level}`);
  }

  PV.ui = {
    badge, deltaEl, kpiValue, ring, chart, barLine, empty, toast, appendPages, celebrate, gameSound, stopGameSound, typeText, motionReduced, passageRow, statChip,
    scoreColor, activityLabel, fmtDuration, fmtDate, pct,
    lockup, avatar, wave, laurel, hexPlate, LOGO_MARK, rootChrome, backButton, goBack, actionSheet, learningActions, passageText, sourceSheet,
    verseWithExtract, levelTag, passageList
  };
})(window.PV = window.PV || {});

