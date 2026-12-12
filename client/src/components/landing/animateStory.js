export function mountStory(root) {
  const controller = new AbortController();
  let animationFrame = 0;
  let observer;
  let resizeTimer;

  var TONES = [['#E9C3B2', '#F8E6DD'], ['#C9D3B8', '#E6EBD8'], ['#BAD9E6', '#E3F0F5'], ['#DDAD95', '#F3D9CD'], ['#B0AEC6', '#E3E1EE'], ['#EBC9AE', '#F8E6DD']];
  const photos = ['hero-a', 'hero-b', 'hero-c', 'hero-d', 'hero-e', 'host-a', 'host-b'];
  const photo = (index) => '/peach/' + photos[index % photos.length] + '.jpg';
  var PIN_CAPS = ['morning light', 'green mist', 'along the coast', 'city streets', 'rooftops', 'quiet desk', 'golden hour', 'old camera', 'still life', 'night market', 'snow path', 'blue door'];
  var PINS = PIN_CAPS.map(function (cap, i) {
    return { cap: cap, src: photo(i), tone: TONES[i % TONES.length] };
  });

  // Wall tiles: caption + height/width ratio. Six captions contain "light" (the search demo types "light").
  var WALL_DATA = [
    ['morning light', 1.25], ['green mist', 0.8], ['along the coast', 1.0], ['golden light', 1.4],
    ['city streets', 0.75], ['quiet desk', 1.1], ['soft light', 1.5], ['old camera', 0.9],
    ['still life', 1.2], ['window light', 1.3], ['night market', 0.85], ['rooftops', 1.0],
    ['winter light', 1.45], ['blue door', 1.15], ['snow path', 0.8], ['last light', 1.2],
    ['paper boats', 1.0], ['tea and books', 1.35]
  ];
  var SEARCH_QUERY = 'light';
  var UPLOAD_CAPTION = 'morning light';

  var HEADLINE = 'Your Image Home'; // must stay 15 characters (13 letters + 2 spaces) for the morph timing

  var FAQ = [
    ['Do I need to be technical?', 'Hosting Atelier takes a Node server, a MongoDB database, and a Cloudflare R2 bucket. Once it is running, visitors can browse it like any gallery.'],
    ['Are images resized?', 'Atelier stores the original upload. Gallery and detail images retain their proportions.'],
    ['Who can see my uploads?', 'Published images appear in the public gallery of the Atelier instance where you uploaded them.'],
    ['Is it free?', 'You can run Atelier on your own infrastructure. Your hosting and storage providers may charge for usage.']
  ];

  /* ═══════════════ HELPERS ═══════════════ */

  var forceMotion = /[?&]motion=1(&|$)/.test(window.location.search);
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches && !forceMotion;
  var finePointer = window.matchMedia('(pointer: fine)').matches;
  if (reducedMotion) root.classList.add('rm');

  var $ = function (id) { return root.querySelector('#' + id); };
  var $$ = function (sel, scope) { return Array.prototype.slice.call((scope || root).querySelectorAll(sel)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var eOut3 = function (t) { var u = clamp(t, 0, 1); return 1 - Math.pow(1 - u, 3); };
  var eInOut3 = function (t) { var u = clamp(t, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  var smooth = function (t) { var u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };

  function cubicBezier(p1x, p1y, p2x, p2y, x) {
    var u = clamp(x, 0, 1);
    if (u === 0 || u === 1) return u;
    var t = u;
    for (var i = 0; i < 8; i++) {
      var mt = 1 - t;
      var bx = 3 * mt * mt * t * p1x + 3 * mt * t * t * p2x + t * t * t;
      var dbx = 3 * mt * mt * p1x + 6 * mt * t * (p2x - p1x) + 3 * t * t * (1 - p2x);
      if (Math.abs(dbx) < 1e-6) break;
      t = clamp(t - (bx - u) / dbx, 0, 1);
    }
    var mt2 = 1 - t;
    return 3 * mt2 * mt2 * t * p1y + 3 * mt2 * t * t * p2y + t * t * t;
  }
  var eGlide = function (t) { return cubicBezier(0.25, 0.75, 0.2, 1, t); };
  function backOut(t, overshoot) {
    var s = overshoot === undefined ? 1.15 : overshoot;
    var u = clamp(t, 0, 1) - 1;
    return u * u * ((s + 1) * u + s) + 1;
  }
  function hideOnError() { this.style.display = 'none'; }

  /* ═══════════════ PIXEL ICONS (plane, camera, print, pin, heart, mountain, star) ═══════════════ */

  var PALETTE = { k: '#2E1F1A', b: '#B8432A', w: '#FFFAF5', p: '#DDAD95' };
  var PIXEL_ICONS = [
    ['........k', '......kkb', '....kkwkb', '..kkwwkb.', 'kkwwwkbb.', '..kkkbb..', '....kb...', '....k....', '.........'], // plane
    ['.........', '...kkk...', 'kkkkkkkkk', 'kbbkkkbpk', 'kbbkwkbbk', 'kbbkkkbbk', 'kbbbbbbbk', 'kkkkkkkkk', '.........'], // camera
    ['.........', 'kkkkkkkkk', 'kwwwwwwwk', 'kwbbbbbwk', 'kwbpbbbwk', 'kwbbbbbwk', 'kwwwwwwwk', 'kwwwwwwwk', 'kkkkkkkkk'], // print
    ['...kkk...', '..kbbbk..', '..kbwbk..', '...kbk...', '..kkkkk..', '...kbk...', '....k....', '....k....', '....k....'], // pin
    ['.........', '.kkk.kkk.', 'kbwbkbbbk', 'kbbbbbbbk', 'kbbbbbbbk', '.kbbbbbk.', '..kbbbk..', '...kbk...', '....k....'], // heart
    ['.........', '.......p.', '...k.....', '..kwk....', '.kbbbk.k.', 'kbbbbbkbk', 'kbbbbbbbk', 'kkkkkkkkk', '.........'], // mountain
    ['....k....', '...kpk...', '...kpk...', 'kkkkpkkkk', '.kpppppk.', '..kpppk..', '..kpkpk..', '.kpk.kpk.', '.kk...kk.']  // star
  ];

  function makePixelSvg(rows) {
    var rects = '';
    for (var r = 0; r < 9; r++) {
      for (var c = 0; c < 9; c++) {
        var ch = rows[r][c];
        if (ch !== '.' && PALETTE[ch]) rects += '<rect x="' + c + '" y="' + r + '" width="1.02" height="1.02" fill="' + PALETTE[ch] + '"/>';
      }
    }
    return '<svg viewBox="0 0 9 9" shape-rendering="crispEdges">' + rects + '</svg>';
  }

  /* ═══════════════ BUILD: hero, cards, chip, objects ═══════════════ */

  $('plane-img').onerror = hideOnError;
  $('sky-cam').onerror = hideOnError;

  var heroWordsEl = $('hero-words');
  var heroIconsEl = $('hero-icons');
  var charSpans = [];
  for (var hi = 0; hi < HEADLINE.length; hi++) {
    var chSpan = document.createElement('span');
    chSpan.className = 'hero-char';
    chSpan.textContent = HEADLINE[hi];
    heroWordsEl.appendChild(chSpan);
    charSpans.push(chSpan);
  }
  var iconNodes = [];
  for (var ii = 0; ii < PIXEL_ICONS.length; ii++) {
    var iDiv = document.createElement('div');
    iDiv.className = 'hero-icon';
    iDiv.innerHTML = makePixelSvg(PIXEL_ICONS[ii]);
    heroIconsEl.appendChild(iDiv);
    iconNodes.push(iDiv);
  }

  var cardsEl = $('cards');
  var cardNodes = [];
  PINS.forEach(function (pin) {
    var c = document.createElement('div');
    c.className = 'card';
    c.innerHTML = '<div class="card-ph" style="--c1:' + pin.tone[0] + ';--c2:' + pin.tone[1] + '"><img alt="" decoding="async" referrerpolicy="no-referrer"></div><span class="card-cap"></span>';
    var im = c.querySelector('img');
    im.onerror = hideOnError;
    im.src = pin.src;
    c.querySelector('.card-cap').textContent = pin.cap;
    cardsEl.appendChild(c);
    cardNodes.push(c);
  });

  (function () {
    var chip = $('process-chip');
    var im = document.createElement('img');
    im.alt = '';
    im.referrerPolicy = 'no-referrer';
    im.onerror = hideOnError;
    im.src = photo(6);
    chip.appendChild(im);
  })();

  // Stagger the prints around the lens, keeping the wordmark clear.
  const roll = root.querySelector('.depth-roll');
  const lanes = [[-29, -22], [27, 22], [22, -24], [-15, 31], [-41, -3], [38, -7], [0, -34]];
  const frames = photos.map((_, i) => {
    const img = new Image();
    img.className = 'depth-print';
    img.alt = '';
    img.src = photo(i);
    img.draggable = false;
    roll.appendChild(img);
    return img;
  });

  var storyEl = $('story');
  var heroHeadEl = root.querySelector('.hero-head');
  var heroTagEl = $('hero-tag');
  var heroCueEl = $('hero-cue');
  var paperPlaneEl = $('paper-plane');
  var processEl = $('process');
  var processItems = $$('#process .p-word, #process .p-chip');
  var processSubEl = $('process-sub');
  var processCtaEl = $('process-cta');
  var skyEl = $('sky');
  var skyPlateEl = $('sky-plate');
  var skyCamBobEl = $('sky-cam-bob');
  var skyCamEl = $('sky-cam');
  var skyWordEls = $$('.sky-w');
  var blackoutEl = $('blackout');
  var depthEl = $('print-depth');
  var navLogoEl = root.querySelector('.nav-logo');
  var navLinkEls = $$('.nav-links a');
  var navFadeEls = navLinkEls.concat($$('.nav-login'));
  var navCtaEl = root.querySelector('.nav-cta');

  var metrics = { W: 1440, H: 900, isMobile: false, u: 1, n: 1, hfs: 106, ic: 65.72, pfs: 48, sfs: 60, camw: 274, cw: 218, charWidths: [] };
  var secs = {}; // cached document positions of each section

  function measureCharWidths() {
    var widths = [];
    for (var i = 0; i < charSpans.length; i++) {
      var s = charSpans[i];
      var pc = s.style.clipPath, po = s.style.opacity, pd = s.style.display;
      s.style.display = 'inline-block'; s.style.clipPath = 'none'; s.style.opacity = '1';
      widths.push(s.getBoundingClientRect().width);
      s.style.display = pd; s.style.clipPath = pc; s.style.opacity = po;
    }
    metrics.charWidths = widths;
  }

  function cacheSection(key, el) {
    if (!el) return;
    var r = el.getBoundingClientRect();
    secs[key] = { top: r.top + (window.scrollY || 0), h: r.height };
  }

  function measureStory() {
    var W = window.innerWidth, H = window.innerHeight;
    var isMobile = W < 820 && W < H * 1.1;
    var m = metrics;
    m.W = W; m.H = H; m.isMobile = isMobile;
    m.u = Math.min(W / 1440, H / 800);
    m.n = isMobile ? Math.min(1, W / 560) : clamp(W / 1440, 0.62, 1.25);
    m.hfs = isMobile ? Math.min(W * 0.12, H * 0.09) : Math.min(W * 0.074, H * 0.135);
    m.ic = m.hfs * 0.62;
    m.pfs = isMobile ? Math.min(W * 0.085, 40) : Math.min(W * 0.0335, H * 0.062);
    m.sfs = isMobile ? Math.min(W * 0.09, 44) : Math.min(W * 0.042, H * 0.078);
    m.camw = isMobile ? Math.min(W * 0.62, H * 0.34) : Math.min(W * 0.19, H * 0.36);
    m.cw = isMobile ? Math.min(W * 0.30, H * 0.2) : Math.min(W / 1440, H / 780) * 218;

    var layoutStyle = root.style;
    layoutStyle.setProperty('--u', m.u + 'px');
    layoutStyle.setProperty('--n', m.n + 'px');
    layoutStyle.setProperty('--hfs', m.hfs + 'px');
    layoutStyle.setProperty('--ic', m.ic + 'px');
    layoutStyle.setProperty('--pfs', m.pfs + 'px');
    layoutStyle.setProperty('--sfs', m.sfs + 'px');
    layoutStyle.setProperty('--camw', m.camw + 'px');
    cardsEl.style.setProperty('--cw', String(m.cw));
    root.classList.toggle('is-mobile', isMobile);

    measureCharWidths();

    layoutWall();
    refreshSections();
  }

  function refreshSections() {
    cacheSection('story', storyEl);
    cacheSection('depth', depthEl);
    cacheSection('collect', $('collect'));
    cacheSection('wall', $('wall'));
    cacheSection('hosted', $('hosted'));
    cacheSection('faq', $('faq'));
    cacheSection('marquee', $('marquee'));
    cacheSection('start', $('start'));
  }

  /* ═══════════════ CARD POSES ═══════════════ */

  function cardStep(R) { return 2 * Math.asin(Math.min(1, (1.05 * metrics.cw) / (2 * R))); }

  function fanPose(i) {
    if (i >= 6) return { x: metrics.W * 0.5, y: metrics.H * 1.4, rot: 0, scale: 1, opacity: 0 };
    var R = metrics.isMobile ? metrics.W * 1.35 : (1250 * metrics.W) / 1440;
    var theta = (i - 2.5) * cardStep(R);
    var cx = metrics.isMobile ? metrics.W * 0.5 : metrics.W * 0.55;
    var cy = metrics.H * 0.86 + R;
    return {
      x: cx + R * Math.sin(theta) - (metrics.isMobile ? 0 : metrics.W * 0.02),
      y: cy - R * Math.cos(theta) + (metrics.isMobile ? metrics.cw * 0.2 : 0),
      rot: (theta * 180) / Math.PI, scale: 1, opacity: 1
    };
  }
  var SCATTER_DESKTOP = [[0.08, 0.46, -20], [0.20, 0.86, -12], [0.80, 0.84, 14], [0.38, 1.04, -8], [0.92, 0.42, 16], [0.62, 1.04, 9]];
  var SCATTER_MOBILE = [[0.06, 0.60, -20], [0.45, 0.66, 12], [0.94, 0.60, 16], [0.22, 0.93, -14], [0.72, 0.96, 9], [0.50, 1.30, 0]];
  function scatterPose(i) {
    if (i >= 6) return { x: metrics.W * 0.5, y: metrics.H * 1.4, rot: 0, scale: 1, opacity: 0 };
    var spec = metrics.isMobile ? SCATTER_MOBILE[i] : SCATTER_DESKTOP[i];
    var fy = metrics.H < 500 && spec[1] < 0.1 ? spec[1] + 0.08 : spec[1];
    return { x: metrics.W * spec[0], y: metrics.H * fy, rot: spec[2], scale: 1, opacity: 1 };
  }
  function pilePose(i) {
    return {
      x: metrics.W * 0.5 + ((i % 3) - 1) * metrics.cw * 0.08,
      y: metrics.H * 0.62 + (((i * 7) % 5) - 2) * metrics.cw * 0.04,
      rot: (i % 2 === 0 ? 1 : -1) * (4 + i * 1.3), scale: 1, opacity: 1
    };
  }
  function wheelPose(i, rotSlots) {
    var mod = (((i + rotSlots) % 12) + 12) % 12;
    var slot = mod - 5.5;
    var R = metrics.isMobile ? metrics.W * 1.2 : (900 * metrics.W) / 1440;
    var a = slot * cardStep(R);
    var deg = (a * 180) / Math.PI;
    var cy = (metrics.isMobile ? metrics.H * 0.76 : metrics.H * 0.82) + R;
    return { x: metrics.W * 0.5 + R * Math.sin(a), y: cy - R * Math.cos(a), rot: deg, scale: 1, opacity: Math.abs(deg) < 62 ? 1 : 0 };
  }
  function blendPose(a, b, t) {
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), rot: lerp(a.rot, b.rot, t), scale: lerp(a.scale, b.scale, t), opacity: lerp(a.opacity, b.opacity, t) };
  }

  function catmullRomPoint(pts, t) {
    if (t <= pts[0][0]) { var d0 = pts[1][0] - pts[0][0] || 1; return { x: pts[0][1], y: pts[0][2], dx: (pts[1][1] - pts[0][1]) / d0, dy: (pts[1][2] - pts[0][2]) / d0 }; }
    var last = pts.length - 1;
    if (t >= pts[last][0]) { var d1 = pts[last][0] - pts[last - 1][0] || 1; return { x: pts[last][1], y: pts[last][2], dx: (pts[last][1] - pts[last - 1][1]) / d1, dy: (pts[last][2] - pts[last - 1][2]) / d1 }; }
    var seg = 0;
    for (var i = 0; i < last; i++) { if (t >= pts[i][0] && t <= pts[i + 1][0]) { seg = i; break; } }
    var p0 = pts[Math.max(0, seg - 1)], p1 = pts[seg], p2 = pts[seg + 1], p3 = pts[Math.min(last, seg + 2)];
    var span = p2[0] - p1[0] || 1e-6;
    var u = (t - p1[0]) / span, u2 = u * u, u3 = u2 * u;
    var interp = function (v0, v1, v2, v3) { return 0.5 * (2 * v1 + (-v0 + v2) * u + (2 * v0 - 5 * v1 + 4 * v2 - v3) * u2 + (-v0 + 3 * v1 - 3 * v2 + v3) * u3); };
    var deriv = function (v0, v1, v2, v3) { return 0.5 * ((-v0 + v2) + 2 * (2 * v0 - 5 * v1 + 4 * v2 - v3) * u + 3 * (-v0 + 3 * v1 - 3 * v2 + v3) * u2) / span; };
    return { x: interp(p0[1], p1[1], p2[1], p3[1]), y: interp(p0[2], p1[2], p2[2], p3[2]), dx: deriv(p0[1], p1[1], p2[1], p3[1]), dy: deriv(p0[2], p1[2], p2[2], p3[2]) };
  }

  var curPoses = [];
  for (var k = 0; k < 12; k++) curPoses.push({ x: 0, y: 0, rot: 0, scale: 1, opacity: 0, init: false });

  /* ═══════════════ SCROLL STATE ═══════════════ */

  var sy = window.scrollY || 0;     // smoothed scroll position (chases the real one)
  var mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  var startTime = performance.now();
  var lastFrame = startTime;
  var skyProg = 0;
  var processTriggeredAt = null;
  var skyWordsTriggeredAt = null;
  var heroFade = 1;
  var HERO_CARD_ORDER = [5, 2, 0, 1, 3, 4];
  var HERO_CARD_TIMES = [0.53, 0.60, 0.63, 0.70, 0.80, 0.86];

  function jumpTo(key) {
    var target = key === 'top' ? 0 : (secs[key] ? secs[key].top : 0);
    window.scrollTo({ top: target, behavior: reducedMotion ? 'auto' : 'smooth' });
  }
  $$('[data-jump]').forEach(function (el) {
    el.addEventListener('click', function (ev) {
      ev.preventDefault();
      jumpTo(el.getAttribute('data-jump'));
    });
  });

  if (finePointer && !reducedMotion) {
    window.addEventListener('pointermove', function (ev) {
      mouse.tx = (ev.clientX / metrics.W) * 2 - 1;
      mouse.ty = (ev.clientY / metrics.H) * 2 - 1;
    }, { passive: true, signal: controller.signal });
  }

  /* ═══════════════ UPDATE: nav ═══════════════ */

  function updateNav(real) {
    var depthEnd = secs.depth ? secs.depth.top + secs.depth.h : 1e9;
    var dark = !reducedMotion && real >= secs.depth.top - metrics.H * 0.14 && real < depthEnd - 90;
    root.classList.toggle('dark-nav', dark);
    root.classList.toggle('nav-solid', !reducedMotion && real >= depthEnd - 90);

    var y = sy + metrics.H * 0.4;
    var active = 'top';
    if (secs.faq && y >= secs.faq.top) active = 'faq';
    else if (secs.hosted && y >= secs.hosted.top) active = 'hosted';
    else if (secs.wall && y >= secs.wall.top) active = 'wall';
    else if (secs.collect && y >= secs.collect.top) active = 'collect';
    for (var i = 0; i < navLinkEls.length; i++) navLinkEls[i].classList.toggle('is-current', navLinkEls[i].getAttribute('data-jump') === active);
  }

  /* ═══════════════ UPDATE: load sequence + hero morph ═══════════════ */

  function updateLoadAndHero(t) {
    if (reducedMotion) {
      navLogoEl.style.opacity = '1';
      navFadeEls.forEach(function (e) { e.style.opacity = '1'; e.style.transform = 'none'; });
      navCtaEl.style.clipPath = 'inset(0 0 0 0 round ' + (metrics.n * 12) + 'px)';
      paperPlaneEl.style.opacity = '0';
      heroWordsEl.style.transition = 'none';
      heroWordsEl.style.transform = 'translate3d(-50%, -50%, 0)';
      charSpans.forEach(function (c) { c.style.display = 'inline-block'; c.style.clipPath = 'none'; c.style.opacity = '1'; });
      iconNodes.forEach(function (c) { c.style.opacity = '0'; });
      return;
    }

    navLogoEl.style.opacity = String(eOut3((t - 0.15) / 0.20));
    for (var i = 0; i < navFadeEls.length; i++) {
      var lp = eOut3((t - (0.20 + i * 0.03)) / 0.22);
      navFadeEls[i].style.opacity = String(lp);
      navFadeEls[i].style.transform = 'translateY(' + (6 * (1 - lp)).toFixed(2) + 'px)';
    }
    var btnP = eOut3((t - 0.23) / 0.19);
    navCtaEl.style.clipPath = 'inset(0 0 0 ' + (100 * (1 - btnP)).toFixed(2) + '% round ' + (metrics.n * 12).toFixed(2) + 'px)';

    heroTagEl.style.opacity = String(eOut3((t - 5.2) / 0.5) * heroFade);
    heroCueEl.style.opacity = String(eOut3((t - 5.9) / 0.5) * heroFade * (1 - clamp(sy / 90, 0, 1)));

    // Icon → letter morph (1.9s → ~5.2s, one character every 0.22s)
    var stepDur = 0.22, morphStart = 1.9;
    var elapsed = t - morphStart;
    var revealed = elapsed < 0 ? 0 : Math.min(HEADLINE.length, Math.floor(elapsed / stepDur) + 1);
    var lettersLeft = 0;
    for (var r = revealed; r < HEADLINE.length; r++) if (HEADLINE[r] !== ' ') lettersLeft++;
    var iconsLeft = Math.ceil((7 * lettersLeft) / 13);
    var firstActive = 7 - iconsLeft;

    var icSize = metrics.ic;
    var iconGap = 0.2 * icSize;
    var wordIconGap = 1.6 * iconGap;
    var lettersWidth = 0;
    for (var w = 0; w < revealed; w++) lettersWidth += metrics.charWidths[w] || 0;
    var iconsBlockWidth = iconsLeft > 0 ? iconsLeft * icSize + (iconsLeft - 1) * iconGap : 0;
    var totalGroupWidth = lettersWidth + (revealed > 0 && iconsLeft > 0 ? wordIconGap : 0) + iconsBlockWidth;
    var groupLeft = -totalGroupWidth / 2;
    heroWordsEl.style.transform = 'translate3d(' + groupLeft.toFixed(2) + 'px, -50%, 0)';

    for (var ci = 0; ci < charSpans.length; ci++) {
      if (ci < revealed) {
        var cStart = morphStart + ci * stepDur;
        var wipe = clamp((clamp((t - cStart) / stepDur, 0, 1) - 0.32) / 0.58, 0, 1);
        charSpans[ci].style.display = 'inline-block';
        charSpans[ci].style.opacity = '1';
        charSpans[ci].style.clipPath = 'inset(0 ' + ((1 - wipe) * 100).toFixed(2) + '% 0 0)';
      } else {
        charSpans[ci].style.display = 'none';
        charSpans[ci].style.opacity = '0';
      }
    }

    // Paper plane flight (0.33 → 1.27s) landing on the first icon slot
    var initialTotalW = 7 * icSize + 6 * iconGap;
    var slot0X = metrics.W * 0.5 - initialTotalW / 2 + icSize / 2;
    var slot0Y = metrics.H * 0.41;
    if (t < 0.33 || t > 1.35) {
      paperPlaneEl.style.opacity = '0';
    } else if (t <= 1.27) {
      var flightPts = [[0.33, -3, 73], [0.45, 4, 71], [0.60, 13, 65], [0.70, 22, 55], [0.80, 31, 44], [0.87, 32.5, 47.5], [0.93, 26, 48], [1.00, 21.5, 45], [1.07, 22.5, 51.5], [1.15, 27, 52], [1.27, (slot0X / metrics.W) * 100, (slot0Y / metrics.H) * 100]];
      var pt = catmullRomPoint(flightPts, t);
      var px = (pt.x / 100) * metrics.W, py = (pt.y / 100) * metrics.H;
      var ang = (Math.atan2((pt.dy / 100) * metrics.H, (pt.dx / 100) * metrics.W) * 180) / Math.PI + 18;
      paperPlaneEl.style.opacity = '1';
      paperPlaneEl.style.transform = 'translate3d(' + px.toFixed(2) + 'px, ' + py.toFixed(2) + 'px, 0) rotate(' + ang.toFixed(2) + 'deg) scale(1)';
    } else {
      var fadeU = clamp((t - 1.27) / 0.06, 0, 1);
      paperPlaneEl.style.opacity = String(1 - fadeU);
      paperPlaneEl.style.transform = 'translate3d(' + slot0X.toFixed(2) + 'px, ' + slot0Y.toFixed(2) + 'px, 0) rotate(0deg) scale(' + lerp(1, 0.6, fadeU).toFixed(3) + ')';
    }

    for (var j = 0; j < 7; j++) {
      var iEl = iconNodes[j];
      var centerOffset = groupLeft + lettersWidth + (revealed > 0 ? wordIconGap : 0) + (j - firstActive) * (icSize + iconGap) + icSize / 2;
      if (j >= firstActive) {
        iEl.style.left = centerOffset.toFixed(2) + 'px';
        if (j === 0) {
          var a0 = clamp((t - 1.27) / 0.06, 0, 1);
          iEl.style.opacity = String(a0);
          iEl.style.filter = 'brightness(1)';
          iEl.style.transform = 'scale(' + lerp(0.8, 1, eOut3(a0)).toFixed(3) + ')';
        } else {
          var popStart = 1.27 + 0.03 + (j - 1) * 0.07;
          iEl.style.opacity = t < popStart ? '0' : String(clamp((t - popStart) / 0.12, 0, 1));
          iEl.style.filter = 'brightness(1)';
          iEl.style.transform = 'scale(' + (t < popStart ? 0 : backOut((t - popStart) / 0.32, 1.15)).toFixed(3) + ')';
        }
      } else {
        var consumeCharIdx = 0;
        for (var cs = 1; cs <= HEADLINE.length; cs++) {
          var rem = 0;
          for (var r2 = cs; r2 < HEADLINE.length; r2++) if (HEADLINE[r2] !== ' ') rem++;
          if (7 - Math.ceil((7 * rem) / 13) > j) { consumeCharIdx = cs - 1; break; }
        }
        var cu = clamp((t - (morphStart + consumeCharIdx * stepDur)) / stepDur, 0, 1);
        if (cu >= 1) {
          iEl.style.opacity = '0';
          iEl.style.transform = 'scaleX(1.25) scaleY(0.16) rotate(-90deg)';
        } else if (cu <= 0.45) {
          var p1 = cu / 0.45;
          iEl.style.opacity = '1';
          iEl.style.filter = 'brightness(' + lerp(1, 0, p1).toFixed(3) + ')';
          iEl.style.transform = 'scaleX(' + lerp(1, 1.25, p1).toFixed(3) + ') scaleY(' + lerp(1, 0.16, p1).toFixed(3) + ') rotate(' + lerp(0, -28, p1).toFixed(2) + 'deg)';
        } else {
          var p2 = (cu - 0.45) / 0.55;
          iEl.style.opacity = String(1 - p2);
          iEl.style.filter = 'brightness(0)';
          iEl.style.transform = 'scaleX(1.25) scaleY(0.16) rotate(' + lerp(-28, -90, p2).toFixed(2) + 'deg)';
        }
      }
    }
  }

  /* ═══════════════ UPDATE: cards, process text, sky + camera ═══════════════ */

  function computeTargetCardPoses(p, tSec) {
    var targets = [];
    for (var i = 0; i < 12; i++) {
      var pose;
      if (p <= 0.004) {
        pose = fanPose(i);
        if (!reducedMotion && i < 6) {
          var startT = HERO_CARD_TIMES[HERO_CARD_ORDER.indexOf(i)];
          var startY = metrics.H + metrics.cw * 1.2;
          if (tSec < startT) {
            pose = { x: pose.x, y: startY, rot: pose.rot + 8, scale: 1, opacity: 0 };
          } else if (tSec < startT + 0.7) {
            var u = backOut((tSec - startT) / 0.7, 1.15);
            pose = { x: pose.x, y: lerp(startY, pose.y, u), rot: lerp(pose.rot + 8, pose.rot, u), scale: 1, opacity: clamp((tSec - startT) / 0.12, 0, 1) };
          }
        }
      } else if (p < 0.21) {
        pose = blendPose(fanPose(i), scatterPose(i), eInOut3(clamp((p - 0.004) / 0.081, 0, 1)));
      } else if (p < 0.31) {
        pose = blendPose(scatterPose(i), pilePose(i), eInOut3((p - 0.21) / 0.10));
      } else if (p < 0.41) {
        pose = blendPose(pilePose(i), wheelPose(i, 0), eGlide((p - 0.31) / 0.10));
      } else if (p < 0.57) {
        pose = wheelPose(i, -3 * eInOut3((p - 0.41) / 0.16));
      } else {
        pose = wheelPose(i, -3);
      }
      targets.push(pose);
    }
    return targets;
  }

  function updateProcessReveal(p, nowSec) {
    if (reducedMotion) return;
    if (p < 0.05) {
      processEl.style.opacity = '0';
      processEl.classList.remove('is-visible');
      processTriggeredAt = null;
      processItems.forEach(function (it) { it.style.opacity = '0'; it.style.transform = 'translateY(0.35em)'; it.style.filter = 'blur(6px)'; });
      processSubEl.style.opacity = '0'; processSubEl.style.transform = 'translateY(8px)';
      processCtaEl.style.opacity = '0'; processCtaEl.style.transform = 'translateY(8px)';
      return;
    }
    var op = clamp((p - 0.05) / 0.025, 0, 1);
    processEl.style.opacity = String(op);
    processEl.classList.toggle('is-visible', op > 0.2);
    if (p > 0.078) {
      if (processTriggeredAt === null) processTriggeredAt = nowSec;
      var dt = nowSec - processTriggeredAt;
      for (var j = 0; j < processItems.length; j++) {
        var wp = eOut3((dt - j * 0.11) / 0.55);
        processItems[j].style.opacity = String(wp);
        processItems[j].style.transform = 'translateY(' + (0.35 * (1 - wp)).toFixed(3) + 'em)';
        processItems[j].style.filter = 'blur(' + (6 * (1 - wp)).toFixed(2) + 'px)';
      }
      var sp = eOut3((dt - 0.7) / 0.5);
      processSubEl.style.opacity = String(sp);
      processSubEl.style.transform = 'translateY(' + (8 * (1 - sp)).toFixed(2) + 'px)';
      var cp = eOut3((dt - 0.85) / 0.5);
      processCtaEl.style.opacity = String(cp);
      processCtaEl.style.transform = 'translateY(' + (8 * (1 - cp)).toFixed(2) + 'px)';
    }
  }

  function updateSkyAndCamera(p, dtMs, nowSec, cardsSettled) {
    if (reducedMotion) {
      skyPlateEl.style.transform = 'scale(1)';
      skyCamBobEl.style.transform = 'none';
      skyCamEl.style.transform = 'scale(1)';
      return;
    }
    // The sky may only start once the wheel has stopped AND every card has settled.
    var skyTarget = (p >= 0.62 && cardsSettled) ? clamp((p - 0.62) / 0.12, 0, 1) : 0;
    skyProg += (skyTarget - skyProg) * (1 - Math.pow(1 - 0.09, dtMs / 16.67));
    if (Math.abs(skyTarget - skyProg) < 0.0005) skyProg = skyTarget;

    if (skyProg <= 0.001) {
      skyEl.style.visibility = 'hidden';
      blackoutEl.style.opacity = '0';
      skyWordsTriggeredAt = null;
      skyWordEls.forEach(function (e) { e.style.opacity = '0'; e.style.transform = 'translateY(0.3em)'; e.style.filter = 'blur(6px)'; });
      return;
    }

    skyEl.style.visibility = 'visible';
    var e = eInOut3(skyProg);
    if (e >= 0.998) {
      skyEl.style.clipPath = 'none';
    } else {
      var top0 = metrics.isMobile ? 36 : 28, bot0 = metrics.isMobile ? 48 : 52, side0 = metrics.isMobile ? 29 : 41.5;
      skyEl.style.clipPath = 'inset(' + (top0 * (1 - e)).toFixed(3) + '% ' + (side0 * (1 - e)).toFixed(3) + '% ' + (bot0 * (1 - e)).toFixed(3) + '% ' + (side0 * (1 - e)).toFixed(3) + '% round ' + (14 * (1 - e)).toFixed(2) + 'px)';
    }
    skyPlateEl.style.transform = 'scale(' + lerp(1.18, 1, e).toFixed(4) + ')';

    if (skyProg >= 0.94) {
      if (skyWordsTriggeredAt === null) skyWordsTriggeredAt = nowSec;
      var wdt = nowSec - skyWordsTriggeredAt;
      var delays = [0, 0.12, 0.24, 0.45, 0.57, 0.69, 0.81];
      for (var wi = 0; wi < skyWordEls.length; wi++) {
        var wp = eOut3((wdt - delays[wi]) / 0.6);
        skyWordEls[wi].style.opacity = String(wp);
        skyWordEls[wi].style.transform = 'translateY(' + (0.3 * (1 - wp)).toFixed(3) + 'em)';
        skyWordEls[wi].style.filter = 'blur(' + (6 * (1 - wp)).toFixed(2) + 'px)';
      }
    } else if (skyProg < 0.7) {
      skyWordsTriggeredAt = null;
      skyWordEls.forEach(function (el) { el.style.opacity = '0'; });
    }

    var baseScale = lerp(0.5, 1, e);
    var yawP = clamp((p - 0.74) / 0.14, 0, 1);
    var yaw = p >= 0.74 ? lerp(-10, 10, eInOut3(yawP)) : 0;
    var bobFade = p >= 0.88 ? 1 - clamp((p - 0.88) / 0.04, 0, 1) : clamp((p - 0.74) / 0.04, 0, 1);
    var bobY = Math.sin(nowSec * 1.6) * 6 * metrics.n * bobFade;

    // Zoom into the lens (p .88 → .97). The lens sits at 47.5% / 40% of the camera image,
    // so while zooming we also slide the camera so the lens ends up in the centre of the screen.
    var panelGate = clamp((skyProg - 0.9) / 0.1, 0, 1);
    var q = Math.pow(clamp((p - 0.88) / 0.09, 0, 1), 1.6) * panelGate;
    var zoomScale = 1 + q * q * 28;
    var camSize = metrics.camw / 0.738;
    var centre = eInOut3(clamp(q * 2.5, 0, 1));
    var tx = -(0.475 - 0.5) * camSize * baseScale * centre;
    var ty = -(0.40 - 0.5) * camSize * baseScale * centre;

    var hover = 1 - clamp(q * 2, 0, 1);
    var yawEff = yaw * hover;
    skyCamBobEl.style.transform =
      'translate3d(' + (mouse.x * 8 * hover).toFixed(2) + 'px, ' + (bobY + mouse.y * 6 * hover).toFixed(2) + 'px, 0) ' +
      'rotateX(' + (-mouse.y * 4 * hover).toFixed(2) + 'deg) rotateY(' + (yawEff + mouse.x * 5 * hover).toFixed(2) + 'deg)';
    skyCamEl.style.transform = 'translate(' + tx.toFixed(2) + 'px, ' + ty.toFixed(2) + 'px) scale(' + (baseScale * zoomScale).toFixed(4) + ')';
    blackoutEl.style.opacity = String(clamp((q - 0.45) / 0.40, 0, 1));
  }

  let lastPosition = null;
  function updateDepth(real) {
    if (reducedMotion) return;
    const section = secs.depth;
    const offset = real - section.top;
    if (offset < -metrics.H || offset > section.h) return;

    // Crossfade during the final part of the zoom, then follow native scroll directly.
    const entry = clamp(1 + offset / (metrics.H * 0.28), 0, 1);
    const progress = clamp(offset / Math.max(1, section.h - metrics.H), 0, 1);
    const position = (entry - 1) * 0.08 + progress * 0.52;
    if (position === lastPosition) return;
    lastPosition = position;
    depthEl.style.opacity = String(smooth(entry));

    frames.forEach((img, i) => {
      // Wrap only while invisible, so scrolling backwards retraces the same path.
      const t = (1.86 - i / frames.length + position) % 1;
      const [x, y] = lanes[i];
      const fade = smooth(clamp(t / 0.26, 0, 1)) * smooth(clamp((1 - t) / 0.12, 0, 1));
      const z = 900 * (1 - 1 / (0.38 + 0.36 * t + 1.65 * t ** 4));
      img.style.opacity = String(fade * (0.36 + 0.64 * t));
      img.style.transform = 'translate3d(' + x + 'vw,' + y + 'svh,' + z + 'px) translate(-50%, -50%) rotateY(' + (-x * 0.3) + 'deg)';
    });
  }

  // Collect: upload demo
  var UP = {
    win: $('up-window'), drop: $('up-drop'), hint: $('up-hint'), print: $('up-print'),
    img: $('up-img'), cap: $('up-print-cap'), typed: $('up-typed'), btn: $('up-btn'), toast: $('up-toast'),
    steps: $$('#up-steps li'), lastN: -1, lastStep: -1, done: null
  };
  UP.img.onerror = hideOnError;
  UP.img.src = photo(0);

  function updateUpload(q) {
    // 0 → .12  window rises in
    var win = eOut3(q / 0.12);
    UP.win.style.opacity = String(win);
    UP.win.style.transform = 'translateY(' + ((1 - win) * 30).toFixed(1) + 'px) scale(' + (0.96 + 0.04 * win).toFixed(3) + ')';

    // .14 → .38  a print swoops in from the top-right and drops into the dashed zone
    var f = clamp((q - 0.14) / 0.24, 0, 1);
    var e = eInOut3(f);
    var dx0 = metrics.W * (metrics.isMobile ? 0.3 : 0.38), dy0 = -metrics.H * 0.55;
    var g = clamp((q - 0.38) / 0.07, 0, 1);                       // small settle bounce
    var ff = clamp((q - 0.84) / 0.12, 0, 1), fe = eInOut3(ff);    // .84 → .96 window fades, print lifts out
    var sc = lerp(1.35, 1, e) * (1 - 0.04 * Math.sin(g * Math.PI)) * (1 + 0.35 * fe);
    UP.print.style.opacity = String(clamp(f * 6, 0, 1));
    UP.print.style.transform =
      'translate(-50%, -50%) translate(' + (dx0 * (1 - e)).toFixed(1) + 'px, ' + (dy0 * Math.pow(1 - e, 2)).toFixed(1) + 'px) ' +
      'rotate(' + lerp(24, -2, e).toFixed(2) + 'deg) scale(' + sc.toFixed(3) + ')';
    UP.drop.classList.toggle('hot', f > 0.55 && q < 0.5);
    UP.hint.style.opacity = String(1 - clamp((q - 0.26) / 0.1, 0, 1));

    // .46 → .66  the caption types itself (in the field and on the print)
    var n = Math.floor(clamp((q - 0.46) / 0.2, 0, 1) * UPLOAD_CAPTION.length + 0.0001);
    if (n !== UP.lastN) {
      var s = UPLOAD_CAPTION.slice(0, n);
      UP.typed.textContent = s;
      UP.cap.textContent = s;
      UP.lastN = n;
    }

    // .70 → .76  Publish is pressed
    var pb = clamp((q - 0.70) / 0.06, 0, 1);
    UP.btn.style.transform = 'scale(' + (1 - 0.06 * Math.sin(pb * Math.PI)).toFixed(3) + ')';
    var published = q >= 0.74;
    if (published !== UP.done) {
      UP.btn.classList.toggle('done', published);
      UP.btn.textContent = published ? 'Published ✓' : 'Publish';
      UP.done = published;
    }
    UP.toast.classList.toggle('show', published && ff < 0.6);

    var step = q < 0.42 ? 0 : q < 0.68 ? 1 : 2;
    if (step !== UP.lastStep) {
      UP.steps.forEach(function (li, i) { li.classList.toggle('on', i === step); });
      UP.lastStep = step;
    }
    UP.win.style.setProperty('--wf', (1 - fe).toFixed(3));
  }

  /* ═══════════════ WALL (builds itself, then live search) ═══════════════ */

  var WALL = {
    vp: $('wall-viewport'), grid: $('wall-grid'), search: $('wall-search'), typed: $('ws-typed'), count: $('ws-count'),
    t1: $('wall-t1'), t2: $('wall-t2'), tiles: [], layoutA: null, layoutN: [], match: [],
    cols: 4, colW: 0, gap: 16, vpW: 0, vpH: 0, maxWall: 0, lastN: -1
  };
  var WALL_SPEED = [1, 0.92, 1.06, 0.96];  // slight per-column parallax

  WALL_DATA.forEach(function (d, i) {
    var tone = TONES[(i + 2) % TONES.length];
    var fig = document.createElement('figure');
    fig.className = 'tile';
    fig.innerHTML = '<div class="tile-in" style="--c1:' + tone[0] + ';--c2:' + tone[1] + '"><img alt="" decoding="async" referrerpolicy="no-referrer"><figcaption class="tile-cap"></figcaption></div>';
    var im = fig.querySelector('img');
    im.onerror = hideOnError;
    im.src = photo(i);
    fig.querySelector('.tile-cap').textContent = d[0];
    WALL.grid.appendChild(fig);
    WALL.tiles.push({
      el: fig, inner: fig.firstChild, i: i, cap: d[0], ratio: d[1], h: 0,
      r0: (((i * 37) % 7) - 3) * 1.1, hit: false,
      cur: { x: 0, y: 0, op: 0, sc: 0.94, rot: 0, init: false }
    });
  });

  function masonry(list, cols, colW, gap) {
    var heights = [];
    for (var c = 0; c < cols; c++) heights.push(0);
    var pos = {};
    list.forEach(function (t) {
      var col = 0;
      for (var j = 1; j < cols; j++) if (heights[j] < heights[col] - 0.5) col = j;
      pos[t.i] = { x: col * (colW + gap), y: heights[col], col: col };
      heights[col] += t.h + gap;
    });
    return { pos: pos, height: Math.max.apply(null, heights) - gap };
  }

  function layoutWall() {
    var vpW = WALL.vp.clientWidth;
    if (!vpW) return;
    var W = metrics.W;
    var cols = W >= 1000 ? 4 : W >= 640 ? 3 : 2;
    var gap = W < 640 ? 12 : 16;
    var colW = (vpW - gap * (cols - 1)) / cols;
    WALL.cols = cols; WALL.colW = colW; WALL.gap = gap; WALL.vpW = vpW;
    WALL.grid.style.width = vpW + 'px';
    WALL.tiles.forEach(function (t) {
      t.h = Math.round(colW * t.ratio);
      t.el.style.width = colW + 'px';
      t.inner.style.height = t.h + 'px';
    });
    WALL.layoutA = masonry(WALL.tiles, cols, colW, gap);
    WALL.match = [];
    WALL.layoutN = [];
    for (var n = 1; n <= SEARCH_QUERY.length; n++) {
      var prefix = SEARCH_QUERY.slice(0, n);
      WALL.match[n] = WALL.tiles.map(function (t) { return t.cap.indexOf(prefix) !== -1; });
      WALL.layoutN[n] = masonry(WALL.tiles.filter(function (t) { return WALL.match[n][t.i]; }), cols, colW, gap);
    }
    if (reducedMotion) WALL.vp.style.height = WALL.layoutA.height + 'px';
    WALL.vpH = WALL.vp.clientHeight;
    WALL.maxWall = Math.max(0, WALL.layoutA.height - WALL.vpH + 20);
  }

  function setTile(t, x, y, op, sc, rot, k) {
    var c = t.cur;
    if (!c.init || k >= 1) { c.x = x; c.y = y; c.op = op; c.sc = sc; c.rot = rot; c.init = true; }
    else { c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.op += (op - c.op) * k; c.sc += (sc - c.sc) * k; c.rot += (rot - c.rot) * k; }
    t.el.style.opacity = c.op.toFixed(3);
    t.el.style.transform = 'translate3d(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px,0) rotate(' + c.rot.toFixed(2) + 'deg) scale(' + c.sc.toFixed(3) + ')';
    t.el.style.pointerEvents = c.op > 0.5 ? 'auto' : 'none';
  }

  function staticWall() {
    if (!WALL.layoutA) return;
    WALL.tiles.forEach(function (t) {
      var A = WALL.layoutA.pos[t.i];
      setTile(t, A.x, A.y, 1, 1, 0, 1);
    });
  }

  function updateWall(q, dtMs) {
    if (!WALL.layoutA) return;
    var vpH = WALL.vpH;
    var u = smooth((q - 0.04) / 0.54);                 // .04 → .58 the wall scrolls up
    var wallY = WALL.maxWall * u;
    var conv = smooth((u - 0.75) / 0.25);              // columns re-align at the end
    // typing "light": q .66 → .82
    var n = q < 0.66 ? 0 : Math.min(SEARCH_QUERY.length, Math.floor(((q - 0.66) / 0.16) * SEARCH_QUERY.length) + 1);
    var kScroll = 1 - Math.pow(1 - 0.3, dtMs / 16.67);
    var kSearch = 1 - Math.pow(1 - 0.12, dtMs / 16.67);
    var entry = secs.wall ? clamp((sy + metrics.H - secs.wall.top) / metrics.H, 0, 1) : 1;  // while the section slides in

    for (var ti = 0; ti < WALL.tiles.length; ti++) {
      var t = WALL.tiles[ti];
      var A = WALL.layoutA.pos[t.i];
      var f = lerp(WALL_SPEED[A.col % 4], 1, conv);
      var x, y, op, sc, rot, hit = false, k;
      if (n === 0) {
        x = A.x;
        y = A.y - wallY * f;
        var r = clamp((vpH - 10 - y - A.col * 26) / 190, 0, 1);               // reveals as it enters from below
        r = Math.min(r, clamp((entry - 0.45 - t.i * 0.012) / 0.35, 0, 1));    // and as the section arrives
        op = r; sc = lerp(0.94, 1, r); rot = t.r0 * (1 - r); y += (1 - r) * 36;
        k = kScroll;
      } else if (WALL.match[n][t.i]) {
        var B = WALL.layoutN[n].pos[t.i];
        x = B.x; y = B.y; op = 1; sc = 1; rot = 0; hit = true; k = kSearch;
      } else {
        x = A.x; y = A.y - wallY * f; op = 0; sc = 0.92; rot = 0; k = kSearch;
      }
      setTile(t, x, y, op, sc, rot, k);
      if (hit !== t.hit) { t.hit = hit; t.el.classList.toggle('hit', hit); }
    }

    var bar = eOut3((q - 0.60) / 0.05);
    WALL.search.style.opacity = String(bar);
    WALL.search.style.transform = 'translate(-50%, ' + ((1 - bar) * 24).toFixed(1) + 'px)';
    if (n !== WALL.lastN) {
      WALL.typed.textContent = SEARCH_QUERY.slice(0, n);
      var cnt = n ? WALL.match[n].filter(Boolean).length : 0;
      WALL.count.textContent = n ? cnt + (cnt === 1 ? ' image' : ' images') : '';
      WALL.lastN = n;
    }
    var sw = smooth((q - 0.58) / 0.06);
    WALL.t1.style.opacity = String(1 - sw);
    WALL.t2.style.opacity = String(sw);
    WALL.t1.style.transform = 'translateY(' + (-8 * sw).toFixed(1) + 'px)';
    WALL.t2.style.transform = 'translateY(' + (8 * (1 - sw)).toFixed(1) + 'px)';
  }

  /* ═══════════════ SELF-HOSTED (how an image travels) ═══════════════ */

  var HOST = {
    wires: [$('w1'), $('w2'), $('w3')], len: [0, 0, 0],
    pk: [$('pk-1'), $('pk-2'), $('pk-3')],
    nodes: { react: $('nd-react'), api: $('nd-api'), r2: $('nd-r2'), db: $('nd-db') },
    labels: [$('l1'), $('l2'), $('l3')], dl: $$('#host-dl > div'), end: $('host-end'),
    diagram: root.querySelector('.host-diagram')
  };

  function measureHost() {
    HOST.wires.forEach(function (w, i) {
      var len = w.getTotalLength();
      HOST.len[i] = len;
      w.style.strokeDasharray = String(len);
      w.style.strokeDashoffset = String(len);
    });
  }

  function drawWire(i, t) { HOST.wires[i].style.strokeDashoffset = String((HOST.len[i] * (1 - t)).toFixed(2)); }

  function placePacket(i, t) {
    var el = HOST.pk[i];
    var vis = clamp(t * 8, 0, 1) * clamp((1 - t) * 8, 0, 1);
    el.setAttribute('opacity', vis.toFixed(3));
    if (vis <= 0) return;
    var pt = HOST.wires[i].getPointAtLength(t * HOST.len[i]);
    if (el.tagName === 'circle') { el.setAttribute('cx', pt.x.toFixed(1)); el.setAttribute('cy', pt.y.toFixed(1)); }
    else el.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ') rotate(' + (Math.sin(t * Math.PI * 2) * 6).toFixed(1) + ')');
  }

  function updateHosting(q) {
    if (!HOST.len[0]) measureHost();
    var inn = smooth(q / 0.1);
    HOST.diagram.style.opacity = String(inn);
    HOST.diagram.style.transform = 'translateY(' + ((1 - inn) * 24).toFixed(1) + 'px)';

    var t1 = eInOut3((q - 0.12) / 0.16);   // ask the API for a URL
    var t2 = eInOut3((q - 0.30) / 0.22);   // image goes straight to R2
    var t3 = eInOut3((q - 0.56) / 0.18);   // caption saved in MongoDB
    drawWire(0, t1); drawWire(1, t2); drawWire(2, t3);
    placePacket(0, t1); placePacket(1, t2); placePacket(2, t3);

    HOST.nodes.react.classList.toggle('on', q > 0.04);
    HOST.nodes.api.classList.toggle('on', t1 >= 0.98);
    HOST.nodes.r2.classList.toggle('on', t2 >= 0.98);
    HOST.nodes.db.classList.toggle('on', t3 >= 0.98);
    HOST.labels[0].classList.toggle('on', t1 > 0.02);
    HOST.labels[1].classList.toggle('on', t2 > 0.02);
    HOST.labels[2].classList.toggle('on', t3 > 0.02);
    var rows = [t1 >= 0.98, t2 >= 0.98, t3 >= 0.98, q >= 0.78];
    HOST.dl.forEach(function (row, i) { row.classList.toggle('on', rows[i]); });
    HOST.end.classList.toggle('on', q >= 0.82);
  }

  /* ═══════════════ FAQ + scroll-linked print rows + reveal-on-scroll ═══════════════ */

  (function buildFaq() {
    var list = $('faq-list');
    FAQ.forEach(function (qa, i) {
      var d = document.createElement('details');
      d.className = 'rv';
      d.style.setProperty('--d', (0.08 + i * 0.06) + 's');
      var s = document.createElement('summary'); s.textContent = qa[0];
      var p = document.createElement('p'); p.textContent = qa[1];
      d.appendChild(s); d.appendChild(p);
      d.addEventListener('toggle', function () { refreshSections(); });
      list.appendChild(d);
    });
  })();

  var MQ = { rows: [$('mq-1'), $('mq-2')], w: [0, 0] };
  (function buildMarquee() {
    var extra = ['paper boats', 'tea and books', 'last light', 'window light', 'winter light', 'soft light'];
    var caps = PIN_CAPS.concat(extra);
    MQ.rows.forEach(function (row, ri) {
      for (var n = 0; n < 14; n++) {
        var idx = ri * 7 + n;
        var tone = TONES[(idx + 1) % TONES.length];
        var fig = document.createElement('figure');
        fig.className = 'mq-print';
        fig.style.margin = '0';
        fig.style.setProperty('--r', ((((idx * 53) % 9) - 4) * 0.9).toFixed(2) + 'deg');
        fig.innerHTML = '<div class="ph" style="--c1:' + tone[0] + ';--c2:' + tone[1] + '"><img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div><span></span>';
        var im = fig.querySelector('img');
        im.onerror = hideOnError;
        im.src = photo(idx);
        fig.querySelector('span').textContent = caps[idx % caps.length];
        row.appendChild(fig);
      }
    });
  })();

  function measureMarquee() { MQ.w = MQ.rows.map(function (r) { return r.scrollWidth; }); }

  function updateMarquee() {
    var s = secs.marquee;
    if (!s || reducedMotion) return;
    if (sy + metrics.H < s.top - 50 || sy > s.top + s.h + 50) return;
    var t = clamp((sy + metrics.H - s.top) / (metrics.H + s.h), 0, 1);
    MQ.rows[0].style.transform = 'translate3d(' + (-Math.max(0, MQ.w[0] - metrics.W) * t).toFixed(1) + 'px,0,0)';
    MQ.rows[1].style.transform = 'translate3d(' + (-Math.max(0, MQ.w[1] - metrics.W) * (1 - t)).toFixed(1) + 'px,0,0)';
  }

  if ('IntersectionObserver' in window && !reducedMotion) {
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); observer.unobserve(en.target); } });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    $$('.rv').forEach(function (el) { observer.observe(el); });
  } else {
    $$('.rv').forEach(function (el) { el.classList.add('in'); });
  }

  /* ═══════════════ FRAME LOOP ═══════════════ */

  function secQ(s) { return clamp((sy - s.top) / Math.max(1, s.h - metrics.H), 0, 1); }
  function near(s) { return !!s && sy + metrics.H * 1.5 >= s.top && sy <= s.top + s.h + metrics.H * 0.5; }

  function tick(now) {
    var dtMs = clamp(now - lastFrame, 1, 50);
    lastFrame = now;
    var tSec = (now - startTime) / 1000;

    // native scrolling; every animation reads a smoothed copy of the scroll position
    var real = window.scrollY || 0;
    if (reducedMotion || !finePointer) sy = real;
    else {
      sy += (real - sy) * (1 - Math.pow(1 - 0.06, dtMs / 16.67));
      if (Math.abs(real - sy) < 0.1) sy = real;
    }
    var mk = 1 - Math.pow(1 - 0.08, dtMs / 16.67);
    mouse.x += (mouse.tx - mouse.x) * mk;
    mouse.y += (mouse.ty - mouse.y) * mk;

    var S = secs.story;
    var p = reducedMotion ? 0 : clamp((sy - S.top) / Math.max(1, S.h - metrics.H), 0, 1);
    var inStory = reducedMotion || sy < S.top + S.h + 50;

    if (inStory) {
      if (!reducedMotion) {
        var navH = metrics.n * 86;
        var headTop = metrics.H * 0.41 - 0.5 * metrics.hfs - sy;
        var fadeStart = navH + 1.9 * metrics.hfs, fadeEnd = navH + 0.55 * metrics.hfs;
        heroFade = clamp((headTop - fadeEnd) / Math.max(1, fadeStart - fadeEnd), 0, 1);
        heroHeadEl.style.opacity = String(heroFade);
      }
      updateLoadAndHero(tSec);

      var targets = computeTargetCardPoses(p, tSec);
      var allSettled = true;
      var direct = p <= 0.004 || reducedMotion;
      for (var i = 0; i < 12; i++) {
        var tgt = targets[i], cur = curPoses[i];
        if (!cur.init || direct || (tgt.opacity === 0 && cur.opacity < 0.02) || (Math.abs(tgt.x - cur.x) > metrics.W * 0.8 && tgt.opacity === 0)) {
          cur.x = tgt.x; cur.y = tgt.y; cur.rot = tgt.rot; cur.scale = tgt.scale; cur.opacity = tgt.opacity; cur.init = true;
        } else {
          var kk = 1 - Math.pow(1 - (0.055 + (i % 4) * 0.008), dtMs / 16.67);
          cur.x += (tgt.x - cur.x) * kk; cur.y += (tgt.y - cur.y) * kk; cur.rot += (tgt.rot - cur.rot) * kk;
          cur.scale += (tgt.scale - cur.scale) * kk; cur.opacity += (tgt.opacity - cur.opacity) * kk;
        }
        if (Math.abs(cur.x - tgt.x) > 3 || Math.abs(cur.y - tgt.y) > 3 || Math.abs(cur.rot - tgt.rot) > 1) allSettled = false;
        var depth = 4 + (i % 3) * 4;   // pointer parallax: each card drifts a little differently
        cardNodes[i].style.opacity = cur.opacity.toFixed(3);
        cardNodes[i].style.transform = 'translate3d(' + (cur.x + mouse.x * depth).toFixed(2) + 'px, ' + (cur.y + mouse.y * depth).toFixed(2) + 'px, 0) rotate(' + cur.rot.toFixed(2) + 'deg) scale(' + cur.scale.toFixed(3) + ')';
      }
      updateProcessReveal(p, tSec);
      updateSkyAndCamera(p, dtMs, tSec, allSettled);
    }

    updateDepth(real);
    if (!reducedMotion) {
      if (near(secs.collect)) updateUpload(secQ(secs.collect));
      if (near(secs.wall)) updateWall(secQ(secs.wall), dtMs);
      if (near(secs.hosted)) updateHosting(secQ(secs.hosted));
      updateMarquee();
    }
    updateNav(real);

    animationFrame = requestAnimationFrame(tick);
  }

  /* ═══════════════ START ═══════════════ */

  function computeLayout() {
    measureStory();
    measureMarquee();
    measureHost();
    if (reducedMotion) { updateUpload(0.82); updateHosting(1); staticWall(); }
  }
  computeLayout();

  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(computeLayout, 120);
  }, { signal: controller.signal });
  window.addEventListener('load', computeLayout, { signal: controller.signal });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!controller.signal.aborted) computeLayout(); });
  animationFrame = requestAnimationFrame(tick);

  return () => {
    controller.abort();
    clearTimeout(resizeTimer);
    cancelAnimationFrame(animationFrame);
    observer?.disconnect();
  };
}
