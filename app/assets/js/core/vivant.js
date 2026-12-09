/* PRO VERSETS+ — couche « vivante ».
   Ajoute de la vie aux écrans sans toucher à leur rendu : poussière dorée,
   rayons de lumière, lumière qui parcourt la route des tribus, entrées des
   questions, gerbe d'étincelles sur les bonnes réponses, rebond du score.
   Respecte « réduire les animations », le profil « discret » et gameMotion. */
(function (PV) {
  'use strict';

  const SCENES = [
    { root: '.parcours-scene', motes: 13, sparks: 4, fireflies: 5, mist: 1, birds: 2, rays: true, cool: .25 },
    { root: '.qshell.is-parcours-quiz', motes: 7, sparks: 3, fireflies: 0, mist: 1, birds: 0, rays: true, cool: .3 },
    { root: '.qshell:not(.is-parcours-quiz)', motes: 22, sparks: 8, fireflies: 0, mist: 2, birds: 0, rays: true, cool: .35 },
    { root: '.focus-home', motes: 20, sparks: 7, fireflies: 0, mist: 2, birds: 0, rays: true, cool: .2 },
    { root: '.studio-v2', motes: 22, sparks: 9, fireflies: 0, mist: 2, birds: 0, rays: false, cool: .45 },
    { root: '.hub-card-stack', motes: 20, sparks: 8, fireflies: 0, mist: 2, birds: 0, rays: true, cool: .3 }
  ];
  const BIRD = '<svg viewBox="0 0 24 11" aria-hidden="true"><path d="M0 5 Q6 -1 12 6 Q18 -1 24 5" fill="none" stroke="#0b1a33" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const GOLD = ['#ffe28a', '#ffd15c', '#fff3c4', '#f6b73c', '#ffffff'];

  function alive() {
    const prefs = PV.store?.state?.prefs || {};
    return !PV.ui?.motionReduced?.() && prefs.gameMotion !== false && (prefs.experience || 'balanced') !== 'discreet';
  }
  const rand = (min, max) => min + Math.random() * (max - min);

  /* ---------- Ambiance ---------- */
  function ambientFor(scene) {
    const layer = document.createElement('div');
    layer.className = 'pv-ambient';
    layer.setAttribute('aria-hidden', 'true');
    if (scene.rays) layer.appendChild(Object.assign(document.createElement('i'), { className: 'pv-rays' }));
    for (let i = 0; i < scene.motes; i++) {
      const mote = document.createElement('i');
      mote.className = 'pv-mote' + (Math.random() < scene.cool ? ' is-cool' : '');
      const style = mote.style;
      style.setProperty('--x', rand(2, 96).toFixed(1) + '%');
      style.setProperty('--y', rand(12, 98).toFixed(1) + '%');
      style.setProperty('--s', rand(4, 10).toFixed(1) + 'px');
      style.setProperty('--d', rand(5, 10).toFixed(1) + 's');
      style.setProperty('--delay', (-rand(0, 10)).toFixed(1) + 's');
      style.setProperty('--dx', rand(-45, 45).toFixed(0) + 'px');
      style.setProperty('--o', rand(.6, 1).toFixed(2));
      layer.appendChild(mote);
    }
    for (let i = 0; i < scene.fireflies; i++) {
      const fly = document.createElement('i');
      fly.className = 'pv-mote is-firefly';
      const style = fly.style;
      style.setProperty('--x', rand(2, 60).toFixed(1) + '%');
      style.setProperty('--y', rand(45, 92).toFixed(1) + '%');
      style.setProperty('--s', rand(5, 9).toFixed(1) + 'px');
      style.setProperty('--d', rand(5, 9).toFixed(1) + 's');
      style.setProperty('--delay', (-rand(0, 9)).toFixed(1) + 's');
      layer.appendChild(fly);
    }
    for (let i = 0; i < scene.mist; i++) {
      const mist = document.createElement('i');
      mist.className = 'pv-mist';
      mist.style.setProperty('--x', rand(-20, 30).toFixed(0) + '%');
      mist.style.setProperty('--y', rand(25, 80).toFixed(0) + '%');
      mist.style.setProperty('--d', rand(14, 24).toFixed(1) + 's');
      mist.style.setProperty('--delay', (-rand(0, 20)).toFixed(1) + 's');
      layer.appendChild(mist);
    }
    for (let i = 0; i < scene.birds; i++) {
      const bird = document.createElement('i');
      bird.className = 'pv-bird';
      bird.innerHTML = BIRD;
      bird.style.setProperty('--y', rand(16, 34).toFixed(0) + '%');
      bird.style.setProperty('--s', rand(18, 28).toFixed(0) + 'px');
      bird.style.setProperty('--d', rand(11, 17).toFixed(1) + 's');
      bird.style.setProperty('--delay', (-rand(0, 14) + i * 1.2).toFixed(1) + 's');
      layer.appendChild(bird);
    }
    for (let i = 0; i < scene.sparks; i++) {
      const spark = document.createElement('i');
      spark.className = 'pv-spark';
      const style = spark.style;
      style.setProperty('--x', rand(4, 94).toFixed(1) + '%');
      style.setProperty('--y', rand(4, 70).toFixed(1) + '%');
      style.setProperty('--s', rand(10, 18).toFixed(1) + 'px');
      style.setProperty('--d', rand(2.5, 5).toFixed(1) + 's');
      style.setProperty('--delay', (-rand(0, 5)).toFixed(1) + 's');
      layer.appendChild(spark);
    }
    return layer;
  }

  function syncAmbient(on) {
    for (const scene of SCENES) {
      document.querySelectorAll('#view ' + scene.root).forEach((root) => {
        const existing = root.querySelector(':scope > .pv-ambient');
        if (!on) { existing?.remove(); return; }
        if (existing) return;
        if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
        root.appendChild(ambientFor(scene));
      });
    }
  }

  /* ---------- Parcours : la lumière montre le chemin ---------- */
  let comet = null;
  const TAILS = 5;
  function syncComet(on) {
    const path = document.querySelector('#view .parcours-scene .journey-path');
    if (comet && (!on || comet.path !== path || !path?.isConnected)) {
      comet.animations.forEach((animation) => animation.cancel());
      comet.observer?.disconnect();
      clearTimeout(comet.timer);
      comet.elements.forEach((element) => element.remove());
      comet = null;
    }
    if (!on || !path || comet) return;
    // Une tête lumineuse suivie d'une traînée qui s'estompe.
    const elements = Array.from({ length: TAILS + 1 }, (_, index) => {
      const element = document.createElement('i');
      element.className = 'pv-comet' + (index ? ' is-tail' : '');
      element.setAttribute('aria-hidden', 'true');
      path.appendChild(element);
      return element;
    });
    const current = comet = { path, elements, animations: [], observer: null, timer: 0 };
    const plan = () => {
      if (comet !== current) return;
      current.animations.forEach((animation) => animation.cancel());
      current.animations = [];
      const box = path.getBoundingClientRect();
      if (!box.width) return;
      const pins = [...path.querySelectorAll('.journey-stop')].map((stop) => {
        const pin = stop.querySelector('.journey-pin') || stop;
        const r = pin.getBoundingClientRect();
        return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top, current: stop.getAttribute('aria-current') === 'step' };
      }).sort((a, b) => b.y - a.y);
      if (pins.length < 2) return;
      let from = Math.max(0, pins.findIndex((pin) => pin.current));
      if (from >= pins.length - 1) from = 0;
      const route = pins.slice(from);
      const at = (pin, scale) => `translate(${pin.x.toFixed(1)}px, ${pin.y.toFixed(1)}px) scale(${scale})`;
      const duration = 520 * (route.length - 1);
      elements.forEach((element, index) => {
        const fade = 1 - index / (TAILS + 1.5);
        const size = 1 - index * .12;
        const frames = route.map((pin, step) => ({
          transform: at(pin, step === 0 ? .4 : size),
          opacity: step === 0 || step === route.length - 1 ? 0 : fade,
          offset: step / (route.length - 1)
        }));
        // Elle s'allume sur la tribu actuelle, puis file vers les suivantes.
        frames.splice(1, 0, { transform: at(route[0], size * 1.6), opacity: fade, offset: frames[1].offset / 3 });
        current.animations.push(element.animate(frames, {
          duration, delay: 600 + index * 55, endDelay: 1500 - index * 55,
          iterations: Infinity, easing: 'ease-in-out'
        }));
      });
    };
    // Les arrêts tombent en place : on attend qu'ils soient posés.
    current.timer = setTimeout(plan, 1400);
    if (window.ResizeObserver) {
      let first = true; // le premier rappel arrive tout de suite : on garde l'attente initiale
      current.observer = new ResizeObserver(() => {
        if (first) { first = false; return; }
        clearTimeout(current.timer); current.timer = setTimeout(plan, 200);
      });
      current.observer.observe(path);
    }
  }

  /* ---------- Quiz : chaque question et chaque étape entre en scène ---------- */
  let lastStep = '';
  let lastFilled = 0;
  function syncQuestion(on) {
    const shell = document.querySelector('#view .qshell');
    if (!shell) { lastStep = ''; lastFilled = 0; return; }
    const parcours=shell.classList.contains('is-parcours-quiz');
    // Chaque bonne case remplie fait jaillir quelques étincelles.
    const filled = [...shell.querySelectorAll('.qslot.filled')];
    if (on && filled.length > lastFilled) {
      const slot = filled[filled.length - 1].getBoundingClientRect();
      burst(slot.left + slot.width / 2, slot.top + slot.height / 2,
        parcours ? {count:6,power:.28,stars:1} : {count:14,power:.55,stars:3});
    }
    lastFilled = filled.length;
    const step = (shell.querySelector('.qcount')?.textContent || '') + '|' + (shell.querySelector('.qask')?.textContent || '');
    if (step === lastStep) return;
    const first = !lastStep.startsWith(step.split('|')[0] + '|');
    lastStep = step;
    if (!on) return;
    const book = shell.querySelector('.qbook');
    if (!book?.animate) return;
    if (parcours) {
      const target=first?book:shell.querySelector('.qask');
      target?.animate([{opacity:.78,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:230,easing:'ease-out'});
      return;
    }
    if (first) {
      book.animate([
        { opacity: 0, translate: '0 90px', scale: '.55', rotate: '-8deg', filter: 'brightness(2)' },
        { opacity: 1, translate: '0 -12px', scale: '1.06', rotate: '2deg', filter: 'brightness(1.3)', offset: .65 },
        { opacity: 1, translate: '0 0', scale: '1', rotate: '0deg', filter: 'brightness(1)' }
      ], { duration: 800, easing: 'cubic-bezier(.2,.8,.25,1)' });
      shell.querySelector('.qanswer')?.animate([
        { opacity: 0, translate: '0 50px', scale: '.85' }, { opacity: 1, translate: '0 0', scale: '1' }
      ], { duration: 650, delay: 220, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' });
      const box = book.getBoundingClientRect();
      setTimeout(() => burst(box.left + box.width / 2, box.top + box.height / 2, { count: 16, power: .9, stars: 4 }), 420);
    } else {
      const ask = shell.querySelector('.qask');
      ask?.animate([{ opacity: 0, translate: '0 -24px', scale: '.8' }, { opacity: 1, translate: '0 0', scale: '1' }], { duration: 450, easing: 'cubic-bezier(.3,1.6,.5,1)' });
      book.animate([
        { scale: '1', filter: 'none' },
        { scale: '1.05', filter: 'brightness(1.5) drop-shadow(0 0 22px #ffd76e)', offset: .35 },
        { scale: '1', filter: 'none' }
      ], { duration: 650, easing: 'ease-out' });
    }
  }

  const seenSheets = new WeakSet();
  function syncSheets(on) {
    document.querySelectorAll('#layer .sheet').forEach((sheet) => {
      if (seenSheets.has(sheet)) return;
      seenSheets.add(sheet);
      if (!on || !inGame()) return;
      sheet.querySelectorAll('.sheet-body button').forEach((button, index) => {
        // Entrée animée sur « transform » : les propriétés translate et scale restent au flottement
        // et à l'appui des boutons. Sous WebKit (Safari iOS, application), les animer ici aussi
        // pouvait figer les mots dans leur état de départ, petits et inclinés.
        button.animate?.([
          { opacity: 0, transform: 'translateY(70px) rotate(' + rand(-25, 25).toFixed(0) + 'deg) scale(.3)' },
          { opacity: 1, transform: 'translateY(-6px) rotate(0deg) scale(1.08)', offset: .7 },
          { opacity: 1, transform: 'none' }
        ], { duration: 560, delay: 120 + index * 70, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' });
      });
    });
  }

  /* ---------- Récompenses ---------- */
  function burst(x, y, { count = 22, power = 1, stars = 0 } = {}) {
    const layer = document.getElementById('layer');
    if (!layer || !document.body.animate) return;
    for (let i = 0; i < count; i++) {
      const particle = document.createElement('i');
      particle.className = 'pv-burst-p' + (i < stars ? ' is-star' : Math.random() < .4 ? ' is-round' : '');
      particle.setAttribute('aria-hidden', 'true');
      particle.style.setProperty('--c', GOLD[i % GOLD.length]);
      particle.style.setProperty('--s', (i < stars ? rand(11, 16) : rand(5, 9)).toFixed(1) + 'px');
      layer.appendChild(particle);
      const angle = rand(0, Math.PI * 2);
      const distance = rand(70, 170) * power;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance - rand(20, 60);
      const spin = rand(-540, 540);
      const animation = particle.animate([
        { transform: `translate(${x}px, ${y}px) scale(.4) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x + dx * .8}px, ${y + dy * .8}px) scale(1) rotate(${spin * .7}deg)`, opacity: 1, offset: .55 },
        { transform: `translate(${x + dx}px, ${y + dy + 70}px) scale(.6) rotate(${spin}deg)`, opacity: 0 }
      ], { duration: rand(900, 1400), easing: 'cubic-bezier(.15,.7,.3,1)' });
      animation.onfinish = () => particle.remove();
      animation.oncancel = () => particle.remove();
    }
  }

  function flash() {
    const layer = document.getElementById('layer');
    if (!layer?.animate) return;
    const light = document.createElement('i');
    light.className = 'pv-flash';
    light.setAttribute('aria-hidden', 'true');
    layer.appendChild(light);
    const animation = light.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
    animation.onfinish = animation.oncancel = () => light.remove();
  }

  /* Onde dorée sous le doigt à chaque appui sur un élément interactif. */
  function tap(event) {
    if (!alive() || !inGame() || event.button > 0) return;
    const target = event.target.closest?.('button, a, [role="button"], .tappable');
    if (!target || target.disabled) return;
    const parcours=!!document.querySelector('#view .qshell.is-parcours-quiz');
    const layer = document.getElementById('layer');
    if (!layer?.animate) return;
    const ring = document.createElement('i');
    ring.className = 'pv-tap';
    ring.setAttribute('aria-hidden', 'true');
    layer.appendChild(ring);
    const at = `translate(${event.clientX}px, ${event.clientY}px)`;
    const animation = ring.animate([
      { transform: at + ' scale(.1)', opacity: parcours ? .4 : 1 },
      { transform: at + (parcours?' scale(.7)':' scale(1)'), opacity: 0 }
    ], { duration: parcours?360:520, easing: 'cubic-bezier(.2,.8,.3,1)' });
    animation.onfinish = animation.oncancel = () => ring.remove();
    if (!parcours&&target.matches('.btn-primary, .journey-play, .qwordbtn')) burst(event.clientX, event.clientY, { count: 10, power: .45, stars: 2 });
  }

  function bump(element) {
    if (!element) return;
    element.classList.remove('pv-bump');
    void element.offsetWidth;
    element.classList.add('pv-bump');
    setTimeout(() => element.classList.remove('pv-bump'), 700);
  }

  function wrapAnswer() {
    const experience = PV.experience;
    if (!experience?.answer || experience.answer.vivant) return;
    const original = experience.answer;
    const wrapped = function (target, details = {}, reveal) {
      const result = original.apply(this, arguments);
      try {
        const score = details.score ?? 10;
        if (alive() && !details.practice && !details.timeout && score >= 8 && target?.isConnected) {
          const panel = target.querySelector('.qanswer:not([hidden]), .answer') || target;
          const box = panel.getBoundingClientRect();
          const perfect = score === 10;
          const x = box.left + box.width / 2, y = box.top + Math.min(box.height / 2, 60);
          const parcours=!!target.closest('.is-parcours-quiz');
          burst(x,y,parcours? {count:perfect?12:7,power:.45,stars:perfect?3:1}
            : {count:perfect?50:30,power:perfect?1.9:1.4,stars:perfect?14:6});
          if (perfect&&!parcours) {
            flash();
            setTimeout(() => burst(x, y - 40, { count: 30, power: 1.3, stars: 10 }), 280);
          }
          if (!parcours) setTimeout(() => bump(document.querySelector('#view .q-score-chip')), 260);
        }
      } catch (error) { /* l'animation ne doit jamais gêner la partie */ }
      return result;
    };
    wrapped.vivant = true;
    experience.answer = wrapped;
  }

  /* ---------- Boucle d'observation ---------- */
  let queued = false;
  /* Pages de jeu (studio, question, duel, classement, dictée) : seules
     pages où les éléments bougent. Ailleurs, seule l'ambiance reste
     (étoiles, lucioles, particules qui survolent le décor). */
  function inGame() {
    return !!document.querySelector('#view :is(.arena, .qshell)');
  }
  function scan() {
    queued = false;
    const on = alive();
    document.documentElement.classList.toggle('pv-alive', on);
    document.documentElement.classList.toggle('pv-play', on && inGame());
    syncAmbient(on);
    syncComet(on);
    syncQuestion(on);
    syncSheets(on);
  }
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(scan);
  }

  function boot() {
    wrapAnswer();
    const view = document.getElementById('view');
    const layer = document.getElementById('layer');
    if (!view || !window.MutationObserver) return;
    const observer = new MutationObserver(queue);
    observer.observe(view, { childList: true, subtree: true, characterData: true });
    if (layer) observer.observe(layer, { childList: true });
    new MutationObserver(queue).observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion', 'data-experience'] });
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', queue);
    document.addEventListener('pointerdown', tap, { capture: true, passive: true });
    queue();
  }

  PV.vivant = { burst, bump, flash, alive };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(window.PV = window.PV || {});
