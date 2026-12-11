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

  function getIcon(name, cls) {
    const path = PATHS[name] || PATHS.sparkle;
    return svgWrap(path, cls);
  }

  EGV.ICONS = { get: getIcon };
})(window);
