/* PRO VERSETS+ — emblèmes des douze tribus (référentiel figé du 30.11.2026).
   Glyphes vectoriels simples, dessinés pour rester lisibles à 24 px comme à 96 px. */
(function (PV) {
  'use strict';

  const GLYPHS = {
    eau: '<path d="M8 16q6-6 12 0t12 0 12 0"/><path d="M8 24q6-6 12 0t12 0 12 0"/><path d="M8 32q6-6 12 0t12 0 12 0"/>',
    tour: '<path d="M16 40V22h4v-4h4v4h4v-4h4v4h4v18"/><path d="M12 40h24"/><path d="M22 40v-8h4v8"/>',
    tunique: '<path d="M18 12h12l8 9-5 4v15H15V25l-5-4z"/><path d="M18 12l6 6 6-6"/><path d="M18 30h12"/>',
    loup: '<path d="M14 18l4-8 6 4 6-4 4 8-3 7 3 9-10 7-10-7 3-9z"/><circle cx="20" cy="24" r="1.6"/><circle cx="28" cy="24" r="1.6"/><path d="M24 28v4"/>',
    epee: '<path d="M24 8v20"/><path d="M16 28h16"/><path d="M22 36h4"/><path d="M18 40h12"/><path d="M24 28l-2 8 2 4 2-4-2-8"/>',
    olivier: '<path d="M10 38c8-4 16-12 26-26"/><path d="M18 30c-2-5-1-8 2-10 2 2 3 5 2 9"/><path d="M24 24c-1-5 1-8 4-9 2 3 2 6 0 9"/><path d="M30 17c0-4 2-6 5-7 1 3 0 6-2 8"/>',
    biche: '<path d="M24 22v10"/><path d="M24 22l-5-6-3-7 6 4 2 5"/><path d="M24 22l5-6 3-7-6 4-2 5"/><path d="M18 34c0-4 3-6 6-6s6 2 6 6"/><path d="M18 40h12"/>',
    soleil: '<circle cx="24" cy="24" r="8"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4"/>',
    navire: '<path d="M10 32h28l-4 8H14z"/><path d="M24 8v24"/><path d="M24 10l10 10H24z"/><path d="M24 16L14 26h10z"/>',
    serpent: '<path d="M12 36c6 0 6-8 12-8s6 8 12 8"/><path d="M12 28c6 0 6-8 12-8s6 8 12 8"/><path d="M12 20c6 0 6-8 12-8s6 8 12 8"/><circle cx="36" cy="36" r="1.6"/>',
    gerbe: '<path d="M24 40V16"/><path d="M24 24c-5 0-8-3-8-8 5 0 8 3 8 8z"/><path d="M24 24c5 0 8-3 8-8-5 0-8 3-8 8z"/><path d="M24 32c-5 0-8-3-8-8 5 0 8 3 8 8z"/><path d="M24 32c5 0 8-3 8-8-5 0-8 3-8 8z"/>',
    lion: '<path d="M24 10c6 0 10 3 11 8l4 1-3 5 2 5-5 3-1 6-8 3-8-3-1-6-5-3 2-5-3-5 4-1c1-5 5-8 11-8z"/><circle cx="20" cy="24" r="1.6"/><circle cx="28" cy="24" r="1.6"/><path d="M22 30h4"/>'
  };

  /** SVG de l'emblème d'une tribu. */
  function svg(name, opts) {
    const o = opts || {};
    const size = o.size || 32;
    const cls = o.class || 'tribe-emblem';
    const glyph = GLYPHS[name] || GLYPHS.lion;
    return `<svg class="${cls}" viewBox="0 0 48 48" width="${size}" height="${size}" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
      aria-hidden="true" focusable="false">${glyph}</svg>`;
  }

  PV.emblems = { GLYPHS, svg };
})(window.PV = window.PV || {});
