/* Calques du prototype du verset d’ouverture, dans les coordonnées de son illustration. */
(function (PV) {
  'use strict';

  function openingArtwork(image = 'assets/branding/verset-ouverture.jpg') {
    const rays = Array.from({ length:18 }, (_, index) => {
      const point = degrees => {
        const angle = degrees * Math.PI / 180;
        return (360 + 900 * Math.cos(angle)).toFixed(1) + ',' + (840 + 900 * Math.sin(angle)).toFixed(1);
      };
      return `<polygon points="360,840 ${point(index*20)} ${point(index*20+7)}" fill="#ffd77a"/>`;
    }).join('');
    const dust = Array.from({ length:26 }, (_, index) => {
      const x = (index * 347 + 91) % 720;
      const y = 1000 + (index * 139) % 250;
      const duration = 8 + (index * 11) % 9;
      const delay = (index * 19) % 14;
      const drift = (index * 29) % 91 - 45;
      return `<circle cx="${x}" cy="${y}" r="${1.5 + (index % 6)/2}" fill="#ffd77a" class="pv-opening-dust"
        style="--pv-dust-x:${drift}px;animation-duration:${duration}s;animation-delay:-${delay}s"/>`;
    }).join('');
    return `<svg class="pv-opening-artwork" viewBox="0 0 720 1280" aria-hidden="true" focusable="false">
      <defs>
        <image id="pv-verse-image" width="720" height="1280" href="${image}"/>
        <linearGradient id="pv-verse-margin-fade">
          <stop offset="0" stop-color="#fff"/><stop offset=".2" stop-color="#fff"/>
          <stop offset=".246" stop-color="#000"/><stop offset=".752" stop-color="#000"/>
          <stop offset=".775" stop-color="#fff"/><stop offset="1" stop-color="#fff"/>
        </linearGradient>
        <linearGradient id="pv-verse-top-fade" x2="0" y2="1">
          <stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#fff"/>
          <stop offset="1" stop-color="#000"/>
        </linearGradient>
        <mask id="pv-verse-margin-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="76">
          <rect width="720" height="76" fill="url(#pv-verse-margin-fade)"/>
        </mask>
        <mask id="pv-verse-top-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="76">
          <rect width="720" height="76" fill="url(#pv-verse-top-fade)"/>
        </mask>
        <radialGradient id="pv-verse-sun"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".95"/>
          <stop offset=".35" stop-color="#ffb938" stop-opacity=".45"/><stop offset="1" stop-color="#ffb938" stop-opacity="0"/></radialGradient>
        <radialGradient id="pv-verse-rays-fade"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
        <mask id="pv-verse-rays-mask"><rect x="-300" y="540" width="1320" height="600" fill="url(#pv-verse-rays-fade)"/></mask>
        <linearGradient id="pv-verse-text-fade" x2="0" y2="1">
          <stop offset=".53" stop-color="#000"/><stop offset=".62" stop-color="#474747"/>
          <stop offset=".71" stop-color="#fff"/>
        </linearGradient>
        <mask id="pv-verse-text-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="1280">
          <rect width="720" height="1280" fill="url(#pv-verse-text-fade)"/>
        </mask>
        <linearGradient id="pv-verse-shine"><stop offset="0" stop-color="#fff" stop-opacity="0"/>
          <stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <filter id="pv-verse-blur"><feGaussianBlur stdDeviation="6"/></filter>
        <clipPath id="pv-verse-right"><polygon points="362,889 440,884 520,886 575,935 598,1002 480,982 362,996"/></clipPath>
        <clipPath id="pv-verse-right-edge"><polygon points="470,885 520,886 575,935 598,1002 520,990 480,982"/></clipPath>
        <clipPath id="pv-verse-left"><polygon points="358,889 280,888 215,896 150,960 122,1002 240,982 358,996"/></clipPath>
        <clipPath id="pv-verse-leaves-left"><rect x="0" y="905" width="105" height="125"/></clipPath>
        <clipPath id="pv-verse-leaves-right"><rect x="615" y="905" width="105" height="125"/></clipPath>
        <clipPath id="pv-verse-continue"><rect x="343" y="1060" width="333" height="87" rx="43"/></clipPath>
        <clipPath id="pv-verse-logo"><rect x="170" y="180" width="390" height="55"/></clipPath>
        <clipPath id="pv-verse-heading"><rect x="170" y="290" width="380" height="50" rx="25"/></clipPath>
      </defs>
      <use href="#pv-verse-image"/>
      <g mask="url(#pv-verse-margin-mask)">
        <g mask="url(#pv-verse-top-mask)"><use href="#pv-verse-image" transform="translate(0 -62)"/></g>
      </g>
      <g mask="url(#pv-verse-text-mask)" class="pv-opening-screen-blend">
        <g mask="url(#pv-verse-rays-mask)"><g class="pv-opening-rays" opacity=".22">${rays}</g></g>
      </g>
      <ellipse class="pv-opening-sun pv-opening-screen-blend" cx="360" cy="850" rx="260" ry="120" fill="url(#pv-verse-sun)"/>
      <rect class="pv-opening-card-glow" x="34" y="357" width="654" height="440" rx="34" fill="none"
        stroke="#6fb0ff" stroke-width="5" filter="url(#pv-verse-blur)" opacity=".6"/>
      <rect class="pv-opening-glow" x="180" y="240" width="360" height="6" fill="#ffd25a"
        filter="url(#pv-verse-blur)" opacity=".7"/>
      <g class="pv-opening-overlay" clip-path="url(#pv-verse-logo)">
        <rect class="pv-opening-shine" x="0" y="170" width="140" height="80" fill="url(#pv-verse-shine)"/>
      </g>
      <g class="pv-opening-overlay" clip-path="url(#pv-verse-heading)">
        <rect class="pv-opening-heading-shine" x="0" y="285" width="120" height="60" fill="url(#pv-verse-shine)"/>
      </g>
      <g clip-path="url(#pv-verse-leaves-left)"><g class="pv-opening-leaves-left"><use href="#pv-verse-image"/></g></g>
      <g clip-path="url(#pv-verse-leaves-right)"><g class="pv-opening-leaves-right"><use href="#pv-verse-image"/></g></g>
      <g clip-path="url(#pv-verse-right)"><g class="pv-opening-page-right"><use href="#pv-verse-image"/></g></g>
      <g clip-path="url(#pv-verse-right-edge)"><g class="pv-opening-page-edge"><use href="#pv-verse-image"/></g></g>
      <g clip-path="url(#pv-verse-left)"><g class="pv-opening-page-left"><use href="#pv-verse-image"/></g></g>
      <ellipse class="pv-opening-glow pv-opening-screen-blend" cx="360" cy="940" rx="200" ry="50"
        fill="#ffd77a" filter="url(#pv-verse-blur)" opacity=".25"/>
      <g class="pv-opening-beat">
        <g class="pv-opening-overlay" clip-path="url(#pv-verse-continue)">
          <rect class="pv-opening-shine" x="0" y="1055" width="110" height="95" fill="url(#pv-verse-shine)"/>
        </g>
      </g>
      <rect class="pv-opening-ring" x="44" y="1063" width="272" height="82" rx="41" fill="none" stroke="#ffd25a" stroke-width="4"/>
      <g>${dust}</g>
    </svg>`;
  }

  PV.openingArtwork = openingArtwork;
})(window.PV = window.PV || {});
