/* Quatre scènes au défilement : le plateau tournant de la carte, les volets du lieu,
   la nappe du brunch et la descente vers le restaurant. */
'use strict';
window.JardinSections = function ({ calme, decouper }) {
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const racine = document.documentElement;
  const borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const lisse = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const debout = () => innerWidth <= 800 && innerHeight > innerWidth;
  const auto = () => (calme.matches ? 'auto' : 'smooth');
  const haut = e => e.getBoundingClientRect().top + scrollY;
  const enAvance = [], garde = [];
  const charger = u => new Promise(ok => { const i = new Image(); garde.push(i); i.onload = () => (i.decode ? i.decode().then(ok, ok) : ok()); i.onerror = ok; i.src = u; });
  const image = src => { const i = new Image(); i.src = src; return i; };

  // une boucle d'images qui ne tourne que lorsque la section est à l'écran
  function boucle(zone, dessiner, marge) {
    let vivant = false, b = 0, av = 0, t = 0;
    const tour = now => { b = 0; const dt = borne((now - av) / 1000, .001, .1); av = now; t += dt; dessiner(dt, t); if (vivant) b = requestAnimationFrame(tour); };
    new IntersectionObserver(e => { vivant = e[e.length - 1].isIntersecting; if (vivant && !b) { av = performance.now(); b = requestAnimationFrame(tour); } }, { rootMargin: marge || '0px' }).observe(zone);
  }
  function mesurer(cv, dpr, apres) {
    const f = () => { const q = cv.getBoundingClientRect(); if (q.width < 2) return; const k = Math.min(devicePixelRatio || 1, dpr); cv.width = Math.round(q.width * k); cv.height = Math.round(q.height * k); apres(cv.width, cv.height, k); };
    new ResizeObserver(f).observe(cv); f();
  }

  /* ---------- La carte : un plateau tournant, sept assiettes, tous les plats ---------- */
  (function carte() {
    const sec = $('#carte'), service = $('#service'), plats = $$('.assiette', service), boites = plats.map(a => a.firstElementChild), panneaux = $$('.panneau', service), liens = $$('#rubriques a'), couches = $$('.couleurs i'), bois = $('.bois', service), N = plats.length, PAS = 360 / N;
    const nav = $('#rubriques'), menu = $('.menu', service), film = $('video', service);
    let lignes = [], tops = [], actif = -1, val = null, vit = 0;
    panneaux.forEach(p => decouper($('h3', p)));
    const ranger = () => {
      const pos = e => { let y = 0; while (e && e !== menu) { y += e.offsetTop; e = e.offsetParent; } return y; };
      tops = panneaux.map(pos); lignes = $$('li,h3,.note', menu).map(el => ({ el, y: pos(el), h: el.offsetHeight, t: el.tagName === 'H3', on: null }));
    };
    new ResizeObserver(ranger).observe(menu); ranger();
    function activer(i) {
      if (i === actif) return; actif = i; sec.dataset.r = panneaux[i].dataset.r;
      couches.forEach((c, k) => c.classList.toggle('la', k <= i));
      liens.forEach((l, k) => { if (k === i) { l.setAttribute('aria-current', 'true'); if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: l.offsetLeft - nav.clientWidth / 2 + l.offsetWidth / 2, behavior: auto() }); } else l.removeAttribute('aria-current'); });
      film.classList.toggle('vue', plats[i].contains(film)); document.dispatchEvent(new Event('rubrique'));
    }
    function dessiner(dt) {
      const H = innerHeight, y0 = menu.getBoundingClientRect().top, d = debout();
      let v = 0; for (let i = 1; i < N; i++) v += lisse(H * (d ? .95 : .92), H * (d ? .55 : .34), y0 + tops[i]);
      const pre = val === null ? v : val; val = calme.matches ? Math.round(v) : pre + (v - pre) * (1 - Math.exp(-dt * 8)); vit += ((val - pre) / dt - vit) * .15;
      activer(Math.round(val));
      const base = d ? 90 : 0, sens = d ? 1 : -1;
      plats.forEach((a, i) => {
        const ec = i - val, ang = base - sens * ec * -PAS, k = 1 - borne(Math.abs(ec), 0, 1), e = k * k * (3 - 2 * k);
        a.style.transform = `rotate(${ang.toFixed(2)}deg) translateX(var(--rayon)) rotate(${-base}deg) scale(${(.5 + .5 * e).toFixed(3)})`;
        a.style.zIndex = Math.round(e * 10);
        boites[i].style.transform = `rotate(${(borne(vit, -4, 4) * 5 * e).toFixed(2)}deg)`;
      });
      bois.style.transform = `rotate(${(sens * val * PAS).toFixed(2)}deg)`;
      if (calme.matches) return;
      const bas = d ? H * .47 : 118, fin = d ? H * .54 : 172, vw = innerWidth;
      for (const l of lignes) {
        const y = y0 + l.y, vu = y < H * 1.05 && y + l.h > 0; if (!vu) { if (l.on !== 0) { l.on = 0; l.el.style.opacity = 0; } continue; } l.on = 1;
        const p = lisse(H * 1.02, H * .74, y), q = lisse(bas - l.h * .4, fin - l.h * .4, y);
        if (l.t) { l.el.classList.toggle('vu', y < H * .86); l.el.style.opacity = q; continue; }
        const c = 1 - borne(Math.abs(y + l.h / 2 - H * (d ? .72 : .5)) / (H * .2), 0, 1), e = c * c * (3 - 2 * c);
        l.el.style.opacity = (p * q).toFixed(3);
        l.el.style.transform = `translate3d(${((1 - p) * vw * .09 + e * (d ? 0 : 14)).toFixed(1)}px,${((1 - p) * 34).toFixed(1)}px,0) rotate(${((1 - p) * 3).toFixed(2)}deg)`;
        l.el.style.setProperty('--fil', p.toFixed(3)); l.el.style.setProperty('--feu', e.toFixed(3));
      }
    }
    liens.forEach((l, i) => l.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: haut(menu) + tops[i] - innerHeight * (debout() ? .5 : .2), behavior: auto() }); history.replaceState(null, '', l.getAttribute('href')); }));
    $$('a[href="#p-planches"]:not(#rubriques a)').forEach(l => l.addEventListener('click', e => { e.preventDefault(); liens[2].click(); }));
    $$('.assiette img', service).forEach(i => enAvance.push(() => { i.loading = 'eager'; return i.complete ? 0 : new Promise(ok => { i.onload = i.onerror = ok; }); }));
    dessiner(.016, 0); boucle(sec, dessiner, '20% 0px');
  })();

  /* ---------- Le lieu : des volets qui pivotent, photo nette au repos ---------- */
  if (!calme.matches) (function lieu() {
    const tour = $('#tour'), scene = $('#salle3d'), cadre = $('#volets'), geant = $('#geant'), notice = $('#notice'), etapes = $('#etapes'), cv = $('#poussiere'), x = cv.getContext('2d');
    const lis = $$('#visite li'), noms = ['terrasse', 'salle2', 'salon', 'billard', 'avion'], MOTS = ['Terrasse', 'Feuillage', 'Lucioles', 'Billard', 'Décollage'], COURT = ['Terrasse', 'Salle', 'Salons', 'Billard', 'Avion'];
    const POINT = [[.5, .55], [.55, .6], [.74, .55], [.55, .55], [.44, .5]], GRAINS = ['#ffffff', '#e6f28a', '#ffd873', '#ffffff', '#ffffff'], n = noms.length;
    tour.hidden = false; racine.classList.add('tour3d');
    const src = noms.map(k => `img/l-${k}.webp`), leger = noms.map(k => `img/l-${k}-p.webp`), pretes = [];
    const textes = lis.map(li => [$('.legende b', li).textContent, $('.legende span', li).textContent]);
    const pas = () => (tour.offsetHeight - innerHeight) / (n - .45);
    const boutons = COURT.map((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = m; b.addEventListener('click', () => scrollTo({ top: haut(tour) + pas() * (i + (i ? .04 : 0)), behavior: 'smooth' })); etapes.append(b); return b; });
    const mots = MOTS.map(m => { const s = document.createElement('span'); s.textContent = m; geant.append(s); return s; });
    // la photo entière au repos, les lames pendant le passage
    const pleine = document.createElement('div'), pleineIm = document.createElement('div'); pleine.className = 'pleine'; pleine.append(pleineIm);
    let lames = [], W = 0, H = 0, tailles = [];
    function fabriquer() {
      const q = [cadre.clientWidth, cadre.clientHeight], nb = innerWidth > 800 ? 8 : 5; if (q[0] < 2) return; [W, H] = q;
      tailles = POINT.map(([px, py]) => { const w = Math.max(W, H * 16 / 9), h = w * 9 / 16; return { w, h, x: -(w - W) * px, y: -(h - H) * py }; });
      if (lames.length !== nb) { cadre.replaceChildren(pleine); lames = Array.from({ length: nb }, () => { const l = document.createElement('div'), a = document.createElement('i'), b = document.createElement('i'); l.className = 'lame'; l.append(a, b); cadre.append(l); return { l, a, b }; }); }
      lames.forEach((o, i) => { const g = Math.round(W * i / nb), d = Math.round(W * (i + 1) / nb); o.g = g; o.L = d - g; o.l.style.left = g + 'px'; o.l.style.width = o.L + 'px'; o.k = -1; });
      paire = '';
    }
    let paire = '';
    const ajuster = () => { const base = parseFloat(getComputedStyle(geant).fontSize); mots.forEach(m => { m.style.fontSize = ''; const r = document.createRange(); r.selectNodeContents(m); const l = r.getBoundingClientRect().width; if (l > 1) m.style.fontSize = Math.min(base, base * innerWidth * .93 / l) + 'px'; }); };
    if (document.fonts) document.fonts.load('100px Tenor').then(ajuster); addEventListener('resize', ajuster);
    const habiller = (el, i, g) => { const t = tailles[i]; el.style.backgroundImage = `url(${pretes[i] ? src[i] : leger[i]})`; el.style.backgroundSize = `${t.w}px ${t.h}px`; el.style.backgroundPosition = `${t.x - g}px ${t.y}px`; };
    new ResizeObserver(fabriquer).observe(cadre); fabriquer();
    let gw = 1, gh = 1, G = []; mesurer(cv, 1.5, (w, h) => { gw = w; gh = h; G = Array.from({ length: innerWidth > 800 ? 46 : 24 }, () => ({ x: Math.random(), y: Math.random(), r: .5 + Math.random() * 1.6, v: .01 + Math.random() * .03, f: Math.random() * 6 })); });
    let val = null, actif = -2, coul = -1, mx = 0, my = 0, cx = 0, cy = 0, vit = 0;
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
    const ecrire = i => {
      if (i === actif) return; actif = i; notice.classList.remove('vu'); if (i < 0) return;
      const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = textes[i][0]; p.textContent = textes[i][1]; notice.replaceChildren(h, p); decouper(h); void notice.offsetWidth; notice.classList.add('vu');
    };
    function dessiner(dt, t) {
      if (!lames.length) return;
      const c = borne(-tour.getBoundingClientRect().top / pas(), 0, n - .45), pre = val === null ? c : val; val = Math.abs(c - pre) > 1.6 ? c : pre + (c - pre) * (1 - Math.exp(-dt * 8)); vit += ((val - pre) / dt - vit) * .12;
      cx += (mx - cx) * (1 - Math.exp(-dt * 4)); cy += (my - cy) * (1 - Math.exp(-dt * 4));
      const a = Math.min(Math.floor(val), n - 1), f = val - a, k = a === n - 1 ? 0 : borne((f - .36) / .64, 0, 1), b = Math.min(a + 1, n - 1), proche = k > .5 ? b : a, entree = lisse(1, .15, tour.getBoundingClientRect().top / innerHeight);
      cadre.style.transform = `perspective(1600px) translate3d(0,${((1 - entree) * 16).toFixed(1)}vh,0) rotateX(${(-cy * 2.6 + (1 - entree) * 24).toFixed(2)}deg) rotateY(${(cx * 4 + borne(vit, -2, 2) * 2).toFixed(2)}deg)`;
      if (paire !== a + '/' + b) { paire = a + '/' + b; lames.forEach(o => { habiller(o.a, a, o.g); habiller(o.b, b, o.g); }); habiller(pleineIm, a, 0); }
      const bouge = k > 0 && k < 1; cadre.classList.toggle('bouge', bouge);
      if (bouge) lames.forEach((o, i) => { const s = i / (lames.length - 1), q = lisse(s * .42, s * .42 + .58, k), si = Math.sin(Math.PI * q); o.l.style.transform = `translateZ(${(-si * 90).toFixed(1)}px) rotateY(${(-180 * q).toFixed(2)}deg)`; o.a.style.filter = o.b.style.filter = si > .02 ? `brightness(${(1 - si * .55).toFixed(2)})` : 'none'; });
      else pleineIm.style.transform = `scale(${(1.0 + .05 * f).toFixed(4)}) translate(${(-cx * 6 * f).toFixed(1)}px,${(-cy * 4 * f).toFixed(1)}px)`;
      const pos = a + lisse(.12, .88, k); mots.forEach((m, i) => { const d = i - pos, vu = Math.abs(d) < 1; m.style.visibility = vu ? 'visible' : 'hidden'; if (vu) m.style.transform = `translate3d(${(d * 112 + (a === i ? (.2 - f) * 5 : 0)).toFixed(2)}vw,0,0)`; });
      if (coul !== proche) { coul = proche; scene.dataset.lieu = noms[proche]; boutons.forEach((x2, j) => { if (j === proche) x2.setAttribute('aria-current', 'step'); else x2.removeAttribute('aria-current'); }); }
      ecrire(k > .22 && k < .72 ? -1 : proche);
      x.clearRect(0, 0, gw, gh); x.fillStyle = GRAINS[proche]; const luc = proche === 2 ? 1 : .42;
      G.forEach(g => { g.y -= g.v * dt * (1 + Math.abs(vit) * 6); if (g.y < -.02) { g.y = 1.02; g.x = Math.random(); } const px = (g.x + .02 * Math.sin(t * .6 + g.f) + cx * .008 * g.r) * gw, r = g.r * gw / 900 * (1 + luc); x.globalAlpha = (.25 + .75 * Math.abs(Math.sin(t * .9 + g.f))) * luc; x.beginPath(); x.arc(px, g.y * gh, r, 0, 6.283); x.fill(); if (luc === 1) { x.globalAlpha *= .16; x.beginPath(); x.arc(px, g.y * gh, r * 5, 0, 6.283); x.fill(); } });
      x.globalAlpha = 1;
    }
    // d'abord les versions légères, puis les grandes, une par une
    enAvance.push(...leger.map(u => () => charger(u)), ...src.map((u, i) => () => charger(u).then(() => { pretes[i] = true; paire = ''; })));
    boucle(tour, dessiner, '10% 0px');
  })();

  /* ---------- Le brunch : six lettres pleines de plats, puis la piscine monte ---------- */
  if (!calme.matches) (function brunch() {
    const zone = $('#brunch'), film = $('#film-brunch'), cv = $('#toile-brunch'), x = cv.getContext('2d', { alpha: false }), dim = $('.dimanche', zone), nappe = $('.nappe', zone), GRAS = 'Albert,"Segoe UI",sans-serif';
    if (innerWidth <= 800) film.dataset.film = 'brunch-m';
    zone.classList.add('anime');
    const poster = $('.image img', zone); poster.loading = 'eager';
    const calque = document.createElement('canvas'), y = calque.getContext('2d'), eau = document.createElement('canvas'), w = eau.getContext('2d', { alpha: false }), bassin = new Image();
    let W = 1, H = 1, K = 1, C = [], tl = 100, bulles = [];
    const remplirEau = () => { if (!bassin.naturalWidth) return; const p = debout(), s = Math.max(W / bassin.naturalWidth, H / bassin.naturalHeight) * 1.02, a = bassin.naturalWidth * s, b = bassin.naturalHeight * s; eau.width = W; eau.height = H; w.imageSmoothingQuality = 'high'; w.drawImage(bassin, -(a - W) * (p ? .62 : .5), -(b - H) * .6, a, b); };
    function placer() {
      const p = debout(), nc = p ? 3 : 6, nl = p ? 2 : 1, hautL = p ? H * .24 : H * .3, basL = H * (p ? .89 : .93), hl = (basL - hautL) / nl;
      y.font = `900 100px ${GRAS}`; const large = Math.max(...'BRUNCH'.split('').map(l => y.measureText(l).width)); tl = 100 * (W / nc) * .93 / large;
      y.font = `900 ${tl}px ${GRAS}`; const m = y.measureText('H'), cap = m.actualBoundingBoxAscent || tl * .7;
      C = [...'BRUNCH'].map((l, i) => { const c = i % nc, r = Math.floor(i / nc); return { l, i, x: W * c / nc, L: W / nc, y: H * r / nl, h: H / nl, cx: W * (c + .5) / nc, by: hautL + hl * (r + 1) - (p ? hl * .04 : 0), ey: hl * (p ? .9 : 1) / cap, cap }; });
      bulles = Array.from({ length: p ? 26 : 50 }, () => ({ x: Math.random(), y: Math.random(), r: (1 + Math.random() * 5) * K, v: .05 + Math.random() * .13 }));
    }
    const taille = (a, b, k) => { W = a; H = b; K = k; calque.width = W; calque.height = H; placer(); remplirEau(); };
    mesurer(cv, 1.35, taille); if (document.fonts) document.fonts.load('900 100px Albert').then(placer);
    const guet = new IntersectionObserver(e => { if (e[0].isIntersecting) { guet.disconnect(); bassin.src = petitEcran() ? 'img/piscine-m.webp' : 'img/piscine.webp'; bassin.onload = remplirEau; } }, { rootMargin: '200% 0px' }); guet.observe(zone);
    function petitEcran() { return Math.min(screen.width, innerWidth) < 820; }
    let val = null;
    const surface = (px, t, amp) => (Math.sin(px / W * 7 + t * 1.5) * .5 + Math.sin(px / W * 15 - t * 2.1) * .28 + Math.sin(px / W * 3.1 + t * .8) * .6) * amp;
    function dessiner(dt, t) {
      const q = zone.getBoundingClientRect(), course = q.height - innerHeight, c = -q.top / course; val = val === null || Math.abs(c - val) > .4 ? c : val + (c - val) * (1 - Math.exp(-dt * 9));
      const p = borne(val, 0, 1), arrive = lisse(.95, .1, q.top / innerHeight), src = film.readyState >= 2 && film.videoWidth ? film : poster.complete && poster.naturalWidth ? poster : null, sw = src ? (src.videoWidth || src.naturalWidth) : 0, sh = src ? (src.videoHeight || src.naturalHeight) : 0;
      const niv = H * (1.06 - 1.2 * lisse(.54, .8, p)), amp = H * .022 * (.35 + lisse(.5, .6, p) - lisse(.74, .84, p) * .9);
      if (niv > -H * .1) {
        // masque : la lettre, plus un pan qui s'élargit
        y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, W, H); y.fillStyle = '#000'; y.textAlign = 'center'; y.font = `900 ${tl}px ${GRAS}`;
        C.forEach(o => {
          const k = lisse(o.i * .035, .62 + o.i * .035, borne((p - .1) / .3, 0, 1) * 1.0), mt = lisse(o.i * .07, .55 + o.i * .07, arrive);
          if (k < 1) { y.save(); y.translate(o.cx, o.by + (1 - mt) * H * .75); y.scale(1 + k * .12, o.ey * (.35 + .65 * mt)); y.fillText(o.l, 0, 0); y.restore(); }
          if (k > 0) { const a = o.L * lisse(0, .85, k) + 1, b = o.h * lisse(.05, 1, k) + 1, my = (o.by - o.cap * o.ey / 2) * (1 - k) + (o.y + o.h / 2) * k, r = (1 - k) * a * .5; y.beginPath(); if (y.roundRect) y.roundRect(o.cx - a / 2, my - b / 2, a, b, r); else y.rect(o.cx - a / 2, my - b / 2, a, b); y.fill(); }
        });
        y.globalCompositeOperation = 'source-atop';
        if (src) C.forEach(o => { const s = Math.max(o.L / (sw / 6), o.h / sh) * (1.0 + .06 * lisse(.35, .6, p)), a = o.L / s, b = o.h / s, der = (o.i % 2 ? 1 : -1) * (p - .3) * .12, sy = borne((sh - b) * (.62 + der), 0, sh - b), sx = sw / 6 * o.i + (sw / 6 - a) / 2; y.drawImage(src, sx + .5, sy, a - 1, b, o.x, o.y, o.L + 1, o.h + 1); });
        x.fillStyle = '#ffc72e'; x.fillRect(0, 0, W, H);
        x.drawImage(calque, 0, 0);
      }
      // l'eau monte, les lettres flottent dessus
      if (niv < H * 1.05) {
        const lettres = [...'PISCINE'], po = debout(), tp = Math.min(W / (po ? 6.3 : 7.2), H * .3), flot = (av, op) => { x.font = `900 ${tp}px ${GRAS}`; x.textAlign = 'center'; x.fillStyle = '#fff'; x.globalAlpha = op; lettres.forEach((l, i) => { const px = W * (i + .62) / 7.24, py = niv + surface(px, t, amp), pente = (surface(px + 20, t, amp) - surface(px - 20, t, amp)) / 40; x.save(); x.translate(px, py + tp * .2 + Math.sin(t * 1.7 + i * 1.3) * tp * .05); x.rotate(pente * 1.4 + Math.sin(t * 1.1 + i) * .06); x.fillText(l, 0, 0); x.restore(); }); x.globalAlpha = 1; };
        flot(0, 1);
        x.save(); x.beginPath(); x.moveTo(0, H + 2); for (let px = 0; px <= W + 12; px += 12) x.lineTo(px, niv + surface(px, t, amp)); x.lineTo(W, H + 2); x.closePath(); x.clip();
        const calmeEau = lisse(.72, .9, p), pasB = Math.max(3, Math.round(H / 170)), y0 = Math.max(0, Math.floor(niv - amp * 2));
        if (eau.width === W) { for (let yy = y0 - y0 % pasB; yy < H; yy += pasB) { const u = yy / H, dans = lisse(.56, .75, u), a = (1 - calmeEau) * 11 * K + dans * (1 + 5 * u) * K; x.drawImage(eau, 0, yy, W, pasB, Math.sin(yy * .045 / K + t * 2.3) * a - a, yy, W + 2 * a, pasB); } } else { x.fillStyle = '#1277b8'; x.fillRect(0, y0, W, H); }
        x.fillStyle = `rgba(8,86,140,${(.28 * (1 - calmeEau)).toFixed(3)})`; x.fillRect(0, y0, W, H);
        if (calmeEau < 1) { flot(1, .34 * (1 - calmeEau)); x.strokeStyle = '#fff'; bulles.forEach(b => { b.y -= b.v * dt; if (b.y < 0) { b.y = 1; b.x = Math.random(); } const py = niv + (H - niv) * b.y; x.globalAlpha = .55 * (1 - calmeEau) * b.y; x.lineWidth = K; x.beginPath(); x.arc((b.x + .01 * Math.sin(t * 3 + b.r)) * W, py, b.r, 0, 6.283); x.stroke(); }); x.globalAlpha = 1; }
        x.restore();
        for (const [d, l, o] of [[0, 5, .95], [9, 2, .5]]) { x.strokeStyle = `rgba(255,255,255,${o})`; x.lineWidth = l * K; x.beginPath(); for (let px = -12; px <= W + 12; px += 12) x.lineTo(px, niv + d * K + surface(px, t, amp)); x.stroke(); }
        const f = lisse(.8, .92, p); if (f > 0) { const g = po ? x.createLinearGradient(0, H * .2, 0, H * .75) : x.createLinearGradient(0, 0, W * .72, 0); if (po) { g.addColorStop(0, 'rgba(2,22,40,0)'); g.addColorStop(1, 'rgba(2,22,40,.93)'); } else { g.addColorStop(0, 'rgba(2,22,40,.9)'); g.addColorStop(.55, 'rgba(2,22,40,.62)'); g.addColorStop(1, 'rgba(2,22,40,0)'); } x.globalAlpha = f; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
      }
      dim.style.opacity = (arrive * (1 - lisse(.1, .2, p))).toFixed(3); dim.style.transform = `translateY(${(-lisse(.08, .24, p) * 60).toFixed(1)}px)`;
      zone.classList.toggle('fin', p > .82); nappe.classList.toggle('complet', p > .02 && p < .6);
    }
    boucle(zone, dessiner, '5% 0px');
  })();

  /* ---------- Infos et accès : la descente de nuit sur Ouaga 2000 ---------- */
  (function venir() {
    const sec = $('#infos'), fiches = $('.fiches', sec), cv = $('#plan'), x = cv.getContext('2d', { alpha: false }), P = window.PLAN; if (!P) return;
    const logo = image('img/embleme.png'), LISTE = P.r.map(q => { const n = (q.length - 1) / 2, a = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) a[i] = q[i + 1]; let L = 0; const cum = [0]; for (let i = 1; i < n; i++) cum.push(L += Math.hypot(a[i * 2] - a[i * 2 - 2], a[i * 2 + 1] - a[i * 2 - 1])); return { c: q[0], a, n, L, cum }; });
    const cl = [0, 1, 2, 3].map(c => LISTE.filter(r => r.c === c)), voies = LISTE.filter(r => r.c < 3 && r.L > 150);
    let W = 1, H = 1, K = 1, val = null, mx = 0, cx = 0, cam = {}; const autos = Array.from({ length: innerWidth > 800 ? 170 : 90 }, () => ({ v: voies[Math.floor(Math.random() * voies.length)], d: Math.random(), s: (Math.random() < .5 ? -1 : 1) * (9 + Math.random() * 9), r: Math.random() < .5 }));
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mx = e.clientX / innerWidth * 2 - 1; }, { passive: true });
    const pr = (X, Y, Z) => { const a = X * cam.cy - Y * cam.sy, b = X * cam.sy + Y * cam.cy, yy = b * cam.ct - Z * cam.st, zz = cam.d + b * cam.st * 1 - 0 + -Z * cam.ct * 1; return zz < cam.pres ? null : [cam.x + a * cam.f / zz, cam.y - (b * cam.ct + Z * cam.st) * cam.f / zz, zz, yy]; };
    function tracer(L) {
      x.beginPath(); const { cy, sy, ct, st, d, f, pres } = cam;
      for (const r of L) { const a = r.a; let u0 = 0, b0 = 0, z0 = 0; for (let i = 0; i < r.n; i++) { const X = a[i * 2], Y = a[i * 2 + 1], u = X * cy - Y * sy, b = X * sy + Y * cy, z = d + b * st, la = z >= pres, av = i && z0 >= pres; if (i && la !== av) { const k = (pres - z0) / (z - z0), px = cam.x + (u0 + (u - u0) * k) * f / pres, py = cam.y - (b0 + (b - b0) * k) * ct * f / pres; if (la) x.moveTo(px, py); else x.lineTo(px, py); } if (la) { const px = cam.x + u * f / z, py = cam.y - b * ct * f / z; if (i) x.lineTo(px, py); else x.moveTo(px, py); } u0 = u; b0 = b; z0 = z; } }
    }
    const point = (r, d) => { let i = 1; while (i < r.n - 1 && r.cum[i] < d) i++; const k = (d - r.cum[i - 1]) / ((r.cum[i] - r.cum[i - 1]) || 1), a = r.a; return [a[i * 2 - 2] + (a[i * 2] - a[i * 2 - 2]) * k, a[i * 2 - 1] + (a[i * 2 + 1] - a[i * 2 - 1]) * k]; };
    function dessiner(dt, t) {
      const q = sec.getBoundingClientRect(), po = innerWidth <= 800, c = calme.matches ? 1 : borne((innerHeight * .75 - q.top) / (innerHeight * 2.05), 0, 1); val = val === null ? c : val + (c - val) * (1 - Math.exp(-dt * 5)); cx += (mx - cx) * (1 - Math.exp(-dt * 3));
      const p = val, e = lisse(0, 1, p), dist = 5200 * Math.pow(330 / 5200, e), incl = .5 + .62 * lisse(.25, 1, p), lacet = 1.99 + 1.75 * e + .05 * cx + t * .008 * e;
      cam = { cy: Math.cos(lacet), sy: Math.sin(lacet), ct: Math.cos(incl), st: Math.sin(incl), d: dist, f: Math.max(H, W * .62) * 1.05, x: W * (.5 + (po ? 0 : .2) * lisse(.3, .85, p)), y: H * (.72 + (po ? -.4 : -.08) * lisse(.15, .9, p)) }; cam.pres = dist * .12;
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d2b2a'); g.addColorStop(.4, '#081a14'); g.addColorStop(1, '#050d09'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.lineCap = x.lineJoin = 'round';
      const ech = cam.f / dist, larg = m => Math.max(m * ech, .55 * K);
      x.globalCompositeOperation = 'lighter';
      tracer(cl[3]); x.strokeStyle = `rgba(92,150,110,${(.36 + .2 * e).toFixed(2)})`; x.lineWidth = larg(3.4); x.stroke();
      tracer(cl[2]); x.strokeStyle = 'rgba(203,217,79,.42)'; x.lineWidth = larg(6); x.stroke();
      tracer(cl[1]); x.strokeStyle = 'rgba(255,170,50,.12)'; x.lineWidth = larg(34); x.stroke(); x.strokeStyle = 'rgba(255,190,80,.62)'; x.lineWidth = larg(8); x.stroke();
      tracer(cl[0]); x.strokeStyle = 'rgba(255,199,46,.17)'; x.lineWidth = larg(46); x.stroke(); x.strokeStyle = '#ffc72e'; x.lineWidth = larg(9); x.stroke();
      // brume au loin
      { const v = x.createLinearGradient(0, 0, 0, H * .5), k = lisse(.35, .85, p); v.addColorStop(0, `rgba(7,22,17,${k.toFixed(3)})`); v.addColorStop(.28, `rgba(7,22,17,${(.93 * k).toFixed(3)})`); v.addColorStop(1, 'rgba(7,22,17,0)'); x.globalCompositeOperation = 'source-over'; x.fillStyle = v; x.fillRect(0, 0, W, H * .5); x.globalCompositeOperation = 'lighter'; }
      // circulation
      for (const a of autos) { a.d += a.s * dt * 1.6 / a.v.L; if (a.d < 0) a.d += 1; if (a.d > 1) a.d -= 1; const m = point(a.v, a.d * a.v.L), s = pr(m[0], m[1], 0); if (!s) continue; const r = borne(3.2 * cam.f / s[2], 1.1 * K, 5 * K); x.fillStyle = a.r ? '#ff5a3c' : '#fff3cf'; x.globalAlpha = .95; x.beginPath(); x.arc(s[0], s[1], r * .6, 0, 6.283); x.fill(); x.globalAlpha = .16; x.beginPath(); x.arc(s[0], s[1], r * 2.6, 0, 6.283); x.fill(); }
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
      // bâtiments voisins, hauteur stylisée
      const mont = lisse(.55, .95, p);
      if (mont > 0) { const B = P.b.map((b, i) => { let mxx = 0, myy = 0; for (let k = 0; k < b.length; k += 2) { mxx += b[k]; myy += b[k + 1]; } const n = b.length / 2; return { b, n, z: (mxx / n * cam.sy + myy / n * cam.cy), h: (5 + i * 7 % 5) * mont }; }).sort((u, v) => v.z - u.z);
        for (const { b, n, h } of B) { const S = [], T = []; let ok = true; for (let k = 0; k < n; k++) { const s = pr(b[k * 2], b[k * 2 + 1], 0), u = pr(b[k * 2], b[k * 2 + 1], h); if (!s || !u) { ok = false; break; } S.push(s); T.push(u); } if (!ok) continue;
          x.globalAlpha = mont; for (let k = 0; k < n; k++) { const l = (k + 1) % n; x.fillStyle = k % 2 ? '#0c2b20' : '#103627'; x.beginPath(); x.moveTo(S[k][0], S[k][1]); x.lineTo(S[l][0], S[l][1]); x.lineTo(T[l][0], T[l][1]); x.lineTo(T[k][0], T[k][1]); x.fill(); }
          x.fillStyle = '#1b5140'; x.strokeStyle = '#4f9a72'; x.lineWidth = K * .8; x.beginPath(); T.forEach((s, k) => (k ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]))); x.closePath(); x.fill(); x.stroke(); } x.globalAlpha = 1; }
      // le Garden : ondes, faisceau, emblème
      const o = pr(0, 0, 0); x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const k = (t * .35 + i / 3) % 1, R = (14 + 90 * k) * (1 + (1 - e) * 5); x.strokeStyle = `rgba(203,217,79,${(.75 * (1 - k)).toFixed(3)})`; x.lineWidth = 2.4 * K; x.beginPath(); for (let a = 0; a <= 40; a++) { const s = pr(Math.cos(a / 40 * 6.283) * R, Math.sin(a / 40 * 6.283) * R, 0); if (s) x.lineTo(s[0], s[1]); } x.stroke(); }
      const hh = H * (.1 + .13 * e), rr = (20 + 20 * e) * K, f = x.createLinearGradient(0, o[1], 0, o[1] - hh); f.addColorStop(0, 'rgba(255,214,90,.95)'); f.addColorStop(1, 'rgba(255,214,90,.12)'); x.fillStyle = f; x.beginPath(); x.moveTo(o[0] - 1.5 * K, o[1]); x.lineTo(o[0] - rr * .5, o[1] - hh); x.lineTo(o[0] + rr * .5, o[1] - hh); x.lineTo(o[0] + 1.5 * K, o[1]); x.fill();
      const ha = x.createRadialGradient(o[0], o[1], 0, o[0], o[1], rr * 3.4); ha.addColorStop(0, 'rgba(255,220,120,.55)'); ha.addColorStop(1, 'rgba(255,220,120,0)'); x.fillStyle = ha; x.beginPath(); x.arc(o[0], o[1], rr * 3.4, 0, 6.283); x.fill(); x.globalCompositeOperation = 'source-over';
      const my = o[1] - hh - rr + Math.sin(t * 1.6) * 5 * K; if (logo.naturalWidth) { x.fillStyle = '#ffc72e'; x.beginPath(); x.arc(o[0], my, rr * 1.12, 0, 6.283); x.fill(); x.drawImage(logo, o[0] - rr, my - rr, rr * 2, rr * 2); }
      if (po) { const v = x.createLinearGradient(0, H * .3, 0, H * .62); v.addColorStop(0, 'rgba(5,13,9,0)'); v.addColorStop(1, `rgba(5,13,9,${(.9 * lisse(.45, .8, p)).toFixed(3)})`); x.fillStyle = v; x.fillRect(0, H * .3, W, H); const lu = lisse(.5, .16, fiches.getBoundingClientRect().top / innerHeight); if (lu > 0) { x.fillStyle = `rgba(5,13,9,${(.82 * lu).toFixed(3)})`; x.fillRect(0, 0, W, H); } }
      else { const v = x.createLinearGradient(0, 0, W * .62, 0); v.addColorStop(0, `rgba(5,13,9,${(.94 * lisse(.35, .75, p)).toFixed(3)})`); v.addColorStop(.6, `rgba(5,13,9,${(.7 * lisse(.35, .75, p)).toFixed(3)})`); v.addColorStop(1, 'rgba(5,13,9,0)'); x.fillStyle = v; x.fillRect(0, 0, W * .62, H); }
    }
    mesurer(cv, 1.5, (a, b, k) => { W = a; H = b; K = k; if (calme.matches) dessiner(.016, 0); });
    if (calme.matches) { logo.onload = () => dessiner(.016, 0); return; }
    boucle(sec, dessiner, '5% 0px');
  })();

  // photos des sections suivantes : chargées en douceur une fois l'accueil prêt
  const suite = () => enAvance.reduce((p, f) => p.then(f), Promise.resolve());
  const partir = () => setTimeout(suite, 1200);
  if (document.readyState === 'complete') partir(); else addEventListener('load', partir, { once: true });
};
