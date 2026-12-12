(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  function svgWrap(inner, cls) {
    return (
      '<svg class="egv-icon' +
      (cls ? ' ' + cls : '') +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      inner +
      '</svg>'
    );
  }

  const PATHS = {
    // UI & HUD
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.2" fill="currentColor"/><circle cx="15" cy="17" r="2.2" fill="currentColor"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5"/>',
    balloon: '<path d="M12 3a6.5 6.5 0 0 1 6.5 6.5c0 3.6-3.2 6.8-4.5 7.8h-4c-1.3-1-4.5-4.2-4.5-7.8A6.5 6.5 0 0 1 12 3z"/><path d="M10 17.3l.5 3.2h3l.5-3.2M9.5 4.2c-1 2.2-1 8.5 0 13.1M14.5 4.2c1 2.2 1 8.5 0 13.1"/>',
    play: '<polygon points="7,5 19,12 7,19"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 10.2c0-1.1 1.1-1.7 2.5-1.7s2.5.6 2.5 1.7-1.1 1.6-2.5 1.8-2.5.8-2.5 1.9 1.1 1.7 2.5 1.7 2.5-.6 2.5-1.7"/>',
    xp: '<path d="M12 3.5l2.3 5.2 5.7.6-4.2 3.8 1.2 5.6L12 15.8 7 18.7l1.2-5.6-4.2-3.8 5.7-.6z"/>',
    pop: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/><circle cx="16.5" cy="9.5" r="2.2"/><path d="M15.8 14.8c2 .3 3.8 1.5 4.4 4.2"/>',
    heart: '<path d="M12 19.5s-7-4.5-7-9.6A4.1 4.1 0 0 1 12 6.8a4.1 4.1 0 0 1 7 3.1c0 5.1-7 9.6-7 9.6z"/>',
    ticket: '<path d="M4 8.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.5a2 2 0 0 0 0 4v1.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V14a2 2 0 0 0 0-4z"/><path d="M10 9.5l4 5M14 9.5l-4 5"/>',
    silo: '<path d="M7 20V10a5 5 0 0 1 10 0v10"/><path d="M5 20h14M7 13h10M7 16.5h10"/>',
    barn: '<path d="M4 11l8-6 8 6v9H4z"/><path d="M9 20v-6h6v6M9 14l6 6M15 14l-6 6"/>',
    truck: '<path d="M3 8h11v8H3zM14 11h4l3 3v2h-7z"/><circle cx="7.5" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>',
    train: '<rect x="5" y="6" width="14" height="10" rx="2.5"/><path d="M5 12h14M8.5 16l-2 3.5M15.5 16l2 3.5M9 9.5h.01M15 9.5h.01M10 3.5h4v2.5h-4z"/>',
    build: '<path d="M4 20h16M6 20V10l6-5 6 5v10"/><path d="M10 20v-5h4v5"/>',
    shop: '<path d="M3 9l1.5-4h15L21 9"/><path d="M3 9a2.5 2.5 0 0 0 4.5 1.5A2.5 2.5 0 0 0 12 10.5a2.5 2.5 0 0 0 4.5 0A2.5 2.5 0 0 0 21 9"/><path d="M5 12v8h14v-8M10 20v-5h4v5"/>',
    rotate: '<path d="M20 7v5h-5"/><path d="M19.5 12A7.5 7.5 0 1 0 17.3 17.3"/>',
    multiselect: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.2"/><path d="M14 17l2 2 4-4"/>',
    edit: '<path d="M4 12h16M12 4v16"/><path d="M7 9l-3 3 3 3M17 9l3 3-3 3M9 7l3-3 3 3M9 17l3 3 3-3"/>',
    milestone: '<path d="M6 20V5m0 0h11l-2.2 4L17 13H6"/>',
    soundOn: '<path d="M4 10v4h4l5 4V6l-5 4H4z"/><path d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
    soundOff: '<path d="M4 10v4h4l5 4V6l-5 4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2-2z"/>',
    close: '<path d="M6 6l12 12M18 6l-12 12"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
    sunny: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    dusk: '<path d="M3 16h18M7 16a5 5 0 0 1 10 0M12 6v2.5M6.3 9.3l1.8 1.8M17.7 9.3l-1.8 1.8M5 20h14"/>',
    rainy: '<path d="M6.5 15a3.5 3.5 0 0 1-.4-6.97A5.5 5.5 0 0 1 16.8 9a3 3 0 0 1 .7 5.9"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>',
    harvest: '<path d="M5 19c4-1 8-5 11-11 1.5-2.5 3-3 3-3s-.5 1.5-3 3c-2.5 4-5.5 8-11 11z"/><path d="M6 14l4 4"/>',
    zoomIn: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M11 8v6M8 11h6"/>',
    zoomOut: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M8 11h6"/>',
    center: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',

    // Crops
    'assam-tea': '<path d="M19 5C11 5 6 10 6 18c8 0 13-5 13-13z"/><path d="M6 18L14.5 9.5"/>',
    'golden-wheat': '<path d="M12 20V5"/><path d="M12 8c-2.5-1.5-4-1-4-1s-.5 1.5 1 3M12 8c2.5-1.5 4-1 4-1s.5 1.5-1 3M12 13c-2.5-1.5-4-1-4-1s-.5 1.5 1 3M12 13c2.5-1.5 4-1 4-1s.5 1.5-1 3"/>',
    bergamot: '<circle cx="12" cy="13.5" r="6"/><path d="M12 7.5c.4-2 2-3.2 4-3M12 7.5c-.5-1.5-2-2.2-3.5-2"/>',
    'wild-strawberry': '<path d="M12 20c-4-2-6.5-6-6-9.5.4-2.5 2.7-3.5 6-3.5s5.6 1 6 3.5c.5 3.5-2 7.5-6 9.5z"/><path d="M9 7l3-2.5L15 7M10 12h.01M14 12h.01M12 15.5h.01"/>',
    'lavender-chamomile': '<path d="M12 20V7"/><circle cx="12" cy="5.5" r="1.5"/><circle cx="9" cy="9" r="1.3"/><circle cx="15" cy="9" r="1.3"/><circle cx="9.2" cy="13" r="1.3"/><circle cx="14.8" cy="13" r="1.3"/>',

    // Products
    'fine-flour': '<path d="M7 9l2-4h6l2 4v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/><path d="M7 9h10M10 14.5h4"/>',
    'black-tea-blend': '<path d="M6 10h12l-1.2 8.5a2 2 0 0 1-2 1.5H9.2a2 2 0 0 1-2-1.5z"/><path d="M9 6.5c1-1.5 2-1.5 3 0s2 1.5 3 0"/>',
    'earl-grey-tin': '<rect x="6" y="7" width="12" height="13" rx="2"/><path d="M8 7V5h8v2M9.5 13.5h5M12 11v5"/>',
    'bergamot-fruit-tea': '<path d="M5 10h11v4a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5z"/><path d="M16 11h2.2a2 2 0 0 1 0 4H16M8.5 6.5v-1.5M12 6.5v-2"/>',
    'royal-milk-tea': '<rect x="5" y="9" width="14" height="11" rx="1.5"/><path d="M12 9v11M5 13.5h14M12 9c-1.5-2.5-4.5-2.5-4.5-.5S10 9 12 9s4.5 1.5 4.5-.5S13.5 6.5 12 9z"/>',
    'fresh-milk': '<path d="M9 4h6l1 4v11a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 19V8z"/><path d="M8 11h8"/>',
    'valley-honey': '<path d="M8 7h8l1.5 3.5v7.5a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7.5z"/><path d="M7.5 7h9M10 13.5l2-1.5 2 1.5v2.5l-2 1.5-2-1.5z"/>',
    'butter-scone': '<path d="M5 15.5c0-3.8 3-6.5 7-6.5s7 2.7 7 6.5v1.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M5.5 15h13"/>',
    'strawberry-tart': '<path d="M4.5 12h15l-1.8 6.5a1.5 1.5 0 0 1-1.4 1H7.7a1.5 1.5 0 0 1-1.4-1z"/><path d="M7 12a5 5 0 0 1 10 0"/>',
    'royal-afternoon-tea': '<path d="M12 4v16M7 20h10M6 15h12M8 10h8M10 4h4"/>',
    'earl-grey-chocolate': '<rect x="6" y="4.5" width="12" height="15" rx="1.5"/><path d="M6 10h12M6 14.5h12M12 4.5v15"/>',
    'bergamot-gelato': '<path d="M7.5 13h9l-1.5 7H9z"/><path d="M7.5 13a4.5 4.5 0 0 1 9 0M12 8.5V6"/>',

    // Materials
    'red-brick': '<rect x="4" y="8" width="16" height="9" rx="1.2"/><path d="M4 12.5h16M10 8v4.5M14 12.5V17"/>',
    'timber-plank': '<rect x="4" y="6" width="16" height="4.5" rx="1"/><rect x="4" y="13.5" width="16" height="4.5" rx="1"/>',
    'glass-pane': '<rect x="5" y="5" width="14" height="14" rx="1.5"/><path d="M12 5v14M5 12h14"/>',
    'land-deed': '<path d="M6 4h9l3 3v13H6z"/><path d="M9 10h6M9 13.5h6M9 17h3.5"/>',
  };

  // Rich 3D-styled colored SVG fallbacks for Commercial V4 HUD (seamlessly swapped when 3D PNGs in ./assets/ui/ are enabled)
  const RICH_SVGS = {
    'icon-coin':
      '<svg class="egv-hud-svg" viewBox="0 0 36 36" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="egvCoinRim" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#FFF2A8"/><stop offset="55%" stop-color="#E8B838"/><stop offset="100%" stop-color="#A67414"/></radialGradient>' +
      '<radialGradient id="egvCoinFace" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FFE98A"/><stop offset="65%" stop-color="#F2C13E"/><stop offset="100%" stop-color="#C68E1E"/></radialGradient>' +
      '</defs>' +
      '<circle cx="18" cy="18.8" r="15.2" fill="#7D5410" opacity="0.35"/>' +
      '<circle cx="18" cy="18" r="15" fill="url(#egvCoinRim)" stroke="#6B4712" stroke-width="1.6"/>' +
      '<circle cx="18" cy="18" r="11.6" fill="url(#egvCoinFace)" stroke="#FFF5C4" stroke-width="1.2"/>' +
      '<path d="M18 11.2v13.6M14.8 14.5c0-1.5 1.4-2.3 3.2-2.3s3.2.8 3.2 2.2c0 1.4-1.3 2-3.2 2.3-1.9.3-3.2 1-3.2 2.5 0 1.5 1.4 2.4 3.2 2.4s3.2-.9 3.2-2.3" fill="none" stroke="#8C5D0E" stroke-width="2.1" stroke-linecap="round"/>' +
      '<ellipse cx="13.5" cy="12" rx="4.2" ry="2" transform="rotate(-28 13.5 12)" fill="#FFFFFF" opacity="0.55"/>' +
      '</svg>',

    'icon-ticket':
      '<svg class="egv-hud-svg" viewBox="0 0 36 36" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="egvTickGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFE68C"/><stop offset="55%" stop-color="#F0BC42"/><stop offset="100%" stop-color="#C98A1A"/></linearGradient>' +
      '</defs>' +
      '<g transform="rotate(-24 18 18)">' +
      '<path d="M5 11.5a2.5 2.5 0 0 1 2.5-2.5h21a2.5 2.5 0 0 1 2.5 2.5v3a3.5 3.5 0 0 0 0 7v3a2.5 2.5 0 0 1-2.5 2.5h-21A2.5 2.5 0 0 1 5 24.5v-3a3.5 3.5 0 0 0 0-7z" fill="url(#egvTickGrad)" stroke="#6E4A14" stroke-width="1.7" stroke-linejoin="round"/>' +
      '<rect x="9.5" y="12.2" width="17" height="11.6" rx="1.5" fill="none" stroke="#FFF4C2" stroke-width="1.1" stroke-dasharray="2.2 1.8"/>' +
      '<path d="M15 14.5h6l-2.6 3.5 2.6 3.5h-6l2.6-3.5z" fill="#8C5910" opacity="0.78"/>' +
      '</g>' +
      '</svg>',

    'icon-pop':
      '<svg class="egv-hud-svg" viewBox="0 0 36 36" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="egvPopSkin" cx="42%" cy="35%" r="65%"><stop offset="0%" stop-color="#FFE6CE"/><stop offset="70%" stop-color="#F2BE96"/><stop offset="100%" stop-color="#D69468"/></radialGradient>' +
      '<linearGradient id="egvPopHair" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#8C5A34"/><stop offset="100%" stop-color="#58341B"/></linearGradient>' +
      '</defs>' +
      '<path d="M8.5 31.5c1-5.8 4.8-8.2 9.5-8.2s8.5 2.4 9.5 8.2" fill="#7D5636" stroke="#4D321C" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M14.5 23.6l3.5 4.2 3.5-4.2" fill="#FAF5EB" stroke="#4D321C" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<circle cx="18" cy="15.2" r="8.8" fill="url(#egvPopSkin)" stroke="#5B3A22" stroke-width="1.6"/>' +
      '<path d="M9.6 13.8c.4-5.2 4-8.2 8.6-8.2 4.8 0 8.3 2.8 8.6 8-2.2-2.2-4.8-3.1-8.5-3.1-3.8 0-6.5 1-8.7 3.3z" fill="url(#egvPopHair)" stroke="#4A2B14" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<circle cx="15" cy="15.6" r="1.15" fill="#3B2516"/>' +
      '<circle cx="21" cy="15.6" r="1.15" fill="#3B2516"/>' +
      '<path d="M15.4 19.2c1.4 1.3 3.8 1.3 5.2 0" fill="none" stroke="#8C4832" stroke-width="1.5" stroke-linecap="round"/>' +
      '</svg>',

    'icon-rain':
      '<svg class="egv-hud-svg" viewBox="0 0 40 40" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="egvCloudGrad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="65%" stop-color="#E3F2FA"/><stop offset="100%" stop-color="#B9D7E8"/></linearGradient>' +
      '<linearGradient id="egvDropGrad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#7CD1F5"/><stop offset="100%" stop-color="#2E86B8"/></linearGradient>' +
      '</defs>' +
      '<path d="M11.5 23.5h17.5a5.5 5.5 0 0 0 1.2-10.9A7.8 7.8 0 0 0 15.4 10a6.2 6.2 0 0 0-3.9 13.5z" fill="url(#egvCloudGrad)" stroke="#5B7E94" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M13.5 27.2l-1.4 3.8M18.2 28.4l-1.4 3.8M23.0 27.2l-1.4 3.8M27.6 28.4l-1.4 3.8" stroke="url(#egvDropGrad)" stroke-width="2.1" stroke-linecap="round"/>' +
      '</svg>',

    'icon-compass':
      '<svg class="egv-hud-svg" viewBox="0 0 40 40" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="egvCompRim" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#FFF0B0"/><stop offset="55%" stop-color="#D9A83B"/><stop offset="100%" stop-color="#8C6218"/></radialGradient>' +
      '<radialGradient id="egvCompDial" cx="42%" cy="38%" r="65%"><stop offset="0%" stop-color="#FFFDF8"/><stop offset="100%" stop-color="#EFE2C4"/></radialGradient>' +
      '</defs>' +
      '<circle cx="20" cy="20" r="16.5" fill="url(#egvCompRim)" stroke="#6B4A1A" stroke-width="1.7"/>' +
      '<circle cx="20" cy="20" r="12.8" fill="url(#egvCompDial)" stroke="#B88E36" stroke-width="1.2"/>' +
      '<path d="M20 9.2v2.4M20 28.4v2.4M9.2 20h2.4M28.4 20h2.4" stroke="#8C6E42" stroke-width="1.5" stroke-linecap="round"/>' +
      '<polygon points="26.8,13.2 21.8,21.8 18.2,18.2" fill="#D94E3B" stroke="#7A2418" stroke-width="0.9" stroke-linejoin="round"/>' +
      '<polygon points="13.2,26.8 18.2,18.2 21.8,21.8" fill="#5B8FA8" stroke="#2D4E60" stroke-width="0.9" stroke-linejoin="round"/>' +
      '<circle cx="20" cy="20" r="2.3" fill="#F2C85B" stroke="#6B4A1A" stroke-width="1"/>' +
      '</svg>',
  };

  function getIcon(name, cls) {
    if (EGV.ASSETS && EGV.ASSETS.getPreviewUrl) {
      const matUrl = EGV.ASSETS.getPreviewUrl('material', name);
      if (matUrl) {
        return '<img class="egv-icon egv-icon-3d' + (cls ? ' ' + cls : '') + '" src="' + matUrl + '" alt="" aria-hidden="true" />';
      }
    }
    const path = PATHS[name] || PATHS.sparkle;
    return svgWrap(path, cls);
  }

  function getHudIcon(uiIconId) {
    if (EGV.ASSETS && EGV.ASSETS.getUiIconImage) {
      const img = EGV.ASSETS.getUiIconImage(uiIconId);
      if (img) {
        return '<img class="egv-hud-img-3d" src="' + img.src + '" alt="" aria-hidden="true" />';
      }
    }
    if (uiIconId === 'icon-sound-on') return getIcon('soundOn');
    if (uiIconId === 'icon-sound-off') return getIcon('soundOff');
    if (uiIconId === 'icon-settings') return getIcon('settings');
    return RICH_SVGS[uiIconId] || getIcon('sparkle');
  }

  EGV.ICONS = { get: getIcon, getHud: getHudIcon };
})(window);
