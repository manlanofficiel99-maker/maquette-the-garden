(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const racine = document.documentElement; racine.classList.add('js');
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const lisse = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  /* ---------- La journée en relief ---------- */
  const petit = Math.min(screen.width, innerWidth) < 820;
  const im = (n, cadre, portrait) => ({ photo: `img/${n}${petit ? '-m' : ''}.webp`, relief: `img/${n}-relief.webp`, cadre, portrait });
  const DEFS = [
    im('jardin', [.5, .35], [.47, .4]), im('salle', [.5, .5], [.72, .5]), im('piscine', [.5, .6], [.68, .5]),
    im('pizza', [.5, .42], [.5, .4]), im('barjour', [.5, .5], [.42, .5]), im('barnuit', [.5, .55], [.55, .5])
  ];
  DEFS[3].objet = 'img/pizza-dessus.webp';
  const HEURES = [22.5, 30, 34, 37, 41.5, 44, 48];
  const HALO = [1, .12, .35, .8, .3, .8];
  const VOILE = [.9, .95, .9, 1, .95, 1.05];
  const journee = $('#journee'), scene = $('#scene'), toile = $('#toile'), moments = $$('.moment'), N = moments.length;
  let moteur = null;

  function decouper(h) {
    const mots = h.textContent.split(' '); h.textContent = '';
    mots.forEach((m, i) => {
      const a = document.createElement('span'), b = document.createElement('span');
      a.className = 'mot'; b.textContent = m; b.style.setProperty('--n', i); a.append(b); h.append(a, i < mots.length - 1 ? ' ' : '');
    });
  }

  // les mots géants, dessinés une fois puis placés dans la profondeur : texte, largeur, hauteur maxi, ligne de base
  const MOTS = [['THE GARDEN'], ['BONJOUR', .56, .34, .36, .24, .10], ['PLOUF', .72, .42, .52, .52], ['GIGANTESCA', .92, .34, .33, .2], ['SANTÉ', .74, .42, .46, .36], ['MINUIT', .58, .44, .36, .27, .33]];
  function motCanvas(i, M = moteur, T = toile, m = MOTS[i], n = i) {
    const r = T.getBoundingClientRect(); if (r.width < 2) return;
    const k = Math.min(1, 2048 / Math.max(r.width, r.height)) * (petit ? 1.5 : 1.25) * (i ? .8 : 1), c = document.createElement('canvas');
    const w = c.width = Math.round(r.width * k), h = c.height = Math.round(r.height * k), x = c.getContext('2d'), portrait = h > w;
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
    const lignes = i ? [m[0]] : portrait ? ['THE', 'GARDEN'] : ['THE GARDEN'], large = w * (i ? (portrait ? .9 : m[1]) : portrait ? .88 : .86), cible = lignes[lignes.length - 1];
    const police = t => { x.font = `${t}px Tenor, "Gill Sans", sans-serif`; };
    police(100); if ('letterSpacing' in x) x.letterSpacing = '2px';
    let t = 100 * large / x.measureText(cible).width; t = Math.min(t, h * (i ? m[2] : portrait ? .2 : .36));
    police(t); if ('letterSpacing' in x) x.letterSpacing = t * .02 + 'px';
    const y0 = i ? h * m[portrait ? 4 : 3] : portrait ? h * .2 : Math.max(h * .4, t * .74 + 86 * k);
    lignes.forEach((l, j) => { x.fillText(l, !portrait && m[5] ? w * m[5] : (w - x.measureText(l).width) / 2, y0 + j * t * .92); });
    M.mot(n, c);
  }
  const motsCanvas = () => MOTS.forEach((_, i) => motCanvas(i));

  // la pizza : elle arrive en tournoyant, se pose, s'ouvre, une part se lève
  function posePizza(g, t, cx, cy) {
    if (g < -.5 || g > .75) return null;
    const d = calme.matches ? 0 : 1, e = lisse(-.5, -.06, g), sortie = lisse(.45, .74, g), portrait = innerHeight > innerWidth, part = 4, face = -1.02 - ((part + .5) * Math.PI / 4 - Math.PI);
    return { x: portrait ? .47 : .655, y: (portrait ? .4 : .5) - sortie * .1 - (1 - e) * .1, r: (portrait ? .37 * innerWidth / innerHeight : .36) * (.03 + .97 * Math.pow(e, 1.1)) * (1 + sortie * .8),
      ax: -.86 + .10 * cy + .03 * Math.sin(t * .6) - (1 - e) * 1.25 * d, ay: .12 * cx + .04 * Math.sin(t * .45), az: face + .10 * Math.sin(t * .35) + .5 * (.3 - g) + (1 - e) * 9 * d, part,
      ouvre: .11 * lisse(.0, .2, g) + .25 * sortie, leve: lisse(.08, .4, g), alpha: lisse(-.48, -.4, g) };
  }

  function demarrerScene() {
    try { moteur = window.JardinScene.creer(toile, DEFS, { dprMax: petit ? 1.6 : 1.5, pas: petit ? 12 : 18 }); } catch (err) { moteur = null; console.warn(err); }
    if (!moteur) return;
    racine.classList.add('gl');
    $$('.moment h2').forEach(decouper);

    const astre = $('#astre'), cadran = $('#cadran'), heure = $('#heure'), defiler = $('#defiler');
    let val = null, cx = 0, cy = 0, mx = 0, my = 0, t = 0, avant = 0, vitesse = 0, suite = false, vivant = true, boucle = 0, ondes = [], actif = -2, lent = 0, comptes = 0, derniereOnde = 0, debut = 0;

    const cible = () => { const r = journee.getBoundingClientRect(), pas = (r.height - innerHeight) / (N - .35); return borne(-r.top / pas, 0, N - .35); };

    function textes(v) {
      const k = Math.floor(v + .14), f = v - k, on = f < (k === N - 1 ? .5 : .54) ? k : -1;
      if (on === actif) return; actif = on;
      moments.forEach((m, i) => { const a = i === on; m.classList.toggle('on', a); clearTimeout(m._t); if (a) m.classList.add('la'); else m._t = setTimeout(() => m.classList.remove('la'), 480); });
    }
    function horloge(v) {
      const i = Math.min(Math.floor(v), N - 1), f = v - i, last = i === N - 1;
      const h = HEURES[i] + (HEURES[i + 1] - HEURES[i]) * (last ? borne(f / .65, 0, 1) : f < .5 ? f * .16 : .08 + (f - .5) * 1.84);
      const mn = Math.round(h * 12) * 5, H = Math.floor(mn / 60) % 24, M = mn % 60, txt = (H === 0 && M === 0) ? 'Minuit' : H + ' h' + (M ? ' ' + String(M).padStart(2, '0') : '');
      if (heure.textContent !== txt) heure.textContent = txt;
      const hh = h % 24, jour = hh >= 6 && hh < 18.5, u = jour ? (hh - 6) / 12.5 : ((hh - 18.5 + 24) % 24) / 11.5, a = Math.PI * (1 - u);
      astre.setAttribute('transform', `translate(${(100 + 90 * Math.cos(a)).toFixed(1)} ${(62 - 56 * Math.sin(a)).toFixed(1)})`);
      cadran.classList.toggle('lune', !jour); cadran.classList.toggle('cache', v < .3);
      defiler.classList.toggle('fini', v > .05);
    }

    function image(now) {
      boucle = 0; const dt = Math.min(.1, (now - avant) / 1000 || .016); avant = now;
      const c = cible(), pre = val; val = val === null || calme.matches || Math.abs(c - val) > 1.6 ? c : val + (c - val) * (1 - Math.exp(-dt * 7));
      if (!calme.matches) t += dt;
      cx += (mx - cx) * (1 - Math.exp(-dt * 3)); cy += (my - cy) * (1 - Math.exp(-dt * 3));
      vitesse += (((pre === null ? 0 : val - pre) / dt) - vitesse) * .2;
      const a = Math.min(Math.floor(val), N - 1), f = val - a, fin = a === N - 1, k = fin ? 0 : borne((f - .44) / .56, 0, 1);
      moteur.demander(a); if (calme.matches && a < N) moteur.lancer('f:5'); moteur.demander(a + 1);
      if (debut && !suite) { suite = true; DEFS.reduce((p, _, i) => p.then(() => moteur.demander(i)).catch(() => {}), Promise.resolve()); }
      if (!debut && (moteur.pret(0) || a)) debut = now;
      const ouv = calme.matches || a ? 1 : debut ? borne((now - debut) / 4200, 0, 1) : 0;
      const onde2 = Math.sin(Math.PI * k), BORNES = [[.2, .85], [.44, .56], [.12, 1], [.46, .54], [.05, 1]][a] || [0, 1];
      ondes = ondes.filter(o => t - o.t < 4);
      const d = calme.matches ? 0 : 1;
      const ok = moteur.dessiner({ a, tr: k > 0 ? (calme.matches ? 5 : a) : -1, k, mix: calme.matches ? lisse(0, 1, k) : lisse(BORNES[0], BORNES[1], k), p: borne(f / .75, 0, 1), t, ouv,
        cx: cx + d * .45 * Math.sin(t * .22), cy: cy + d * .4 * Math.sin(t * .17 + 1), pizza: posePizza(val - 3, t, cx, cy),
        halo: HALO[a] + ((HALO[a + 1] || HALO[a]) - HALO[a]) * k, vel: d * vitesse, flou: d * [.2, .02, .07, .02, .1, 0][a] * onde2 * onde2, voile: (VOILE[a] + ((VOILE[a + 1] || VOILE[a]) - VOILE[a]) * k) * (1 - .8 * onde2), ondes });
      if (ok && !racine.classList.contains('pret')) racine.classList.add('pret');
      textes(val); horloge(val);
      // baisse la finesse si l'appareil peine
      if (ok && document.visibilityState === 'visible') { comptes++; if (dt > .03 && dt < .09) lent++; if (comptes >= 50) { if (lent > 25) moteur.reduire(); comptes = lent = 0; } }
      relancer();
    }
    function relancer() { if (vivant && !boucle) boucle = requestAnimationFrame(image); }
    new IntersectionObserver(e => { vivant = e[0].isIntersecting; if (vivant) { avant = performance.now(); comptes = lent = 0; relancer(); } }).observe(journee);

    const viser = e => { const r = toile.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    const onde = (x, y, f) => { if (actif === 2 && !calme.matches) { ondes.push({ x, y, t, f }); if (ondes.length > 8) ondes.shift(); } };
    addEventListener('pointermove', e => {
      const [x, y] = viser(e); if (e.pointerType === 'mouse') { mx = borne(x * 2 - 1, -1, 1); my = borne(y * 2 - 1, -1, 1); }
      if (t - derniereOnde > .16) { derniereOnde = t; onde(x, y, .5); }
    }, { passive: true });
    scene.addEventListener('pointerdown', e => { const [x, y] = viser(e); onde(x, y, 1.2); }, { passive: true });

    let rt = 0;
    const redim = () => { moteur.taille(); clearTimeout(rt); rt = setTimeout(motsCanvas, 120); };
    new ResizeObserver(redim).observe(toile);
    toile.addEventListener('webglcontextlost', e => { e.preventDefault(); vivant = false; racine.classList.remove('gl', 'pret'); });
    moteur.taille(); motCanvas(0);
    if (document.fonts) document.fonts.load('100px Tenor').then(motsCanvas);
    moteur.demander(0).then(relancer).catch(() => { vivant = false; racine.classList.remove('gl', 'pret'); });
    relancer();

    // les liens du menu mènent au bon moment de la journée
    $$('a[href^="#"]').forEach(l => {
      const i = moments.findIndex(m => '#' + m.id === l.getAttribute('href')); if (i < 0) return;
      l.addEventListener('click', e => { if (!racine.classList.contains('gl')) return; e.preventDefault(); const pas = (journee.offsetHeight - innerHeight) / (N - .35); scrollTo({ top: journee.offsetTop + pas * (i + (i ? .12 : 0)), behavior: calme.matches ? 'auto' : 'smooth' }); });
    });
  }
  if (window.JardinScene) demarrerScene();

  /* ---------- Menu ---------- */
  const tete = $('#tete'), burger = $('#burger'), menu = $('#menu');
  const ouvrir = o => {
    racine.classList.toggle('menu-ouvert', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Fermer le menu' : 'Ouvrir le menu');
    if (o) setTimeout(() => $('a', menu).focus(), 60);
  };
  burger.addEventListener('click', () => ouvrir(burger.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', e => { if (e.target.closest('a')) ouvrir(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && racine.classList.contains('menu-ouvert')) { ouvrir(false); burger.focus(); } });
  tete.addEventListener('focusout', e => { if (racine.classList.contains('menu-ouvert') && e.relatedTarget && !tete.contains(e.relatedTarget)) ouvrir(false); });
  matchMedia('(min-width:1081px)').addEventListener('change', () => ouvrir(false));

  const zones = [['#journee', '#matin'], ['#chef', ''], ['#carte', '#carte'], ['#lieu', '#lieu'], ['#evenements', '#evenements'], ['#avis', ''], ['#reserver', '#infos']];
  const derive = $$('[data-derive]');
  function defilement() {
    const y = innerHeight * .4; let h = '';
    zones.forEach(([z, l]) => { if ($(z).getBoundingClientRect().top < y) h = l; });
    if (h === '#matin' && scrollY < innerHeight * .8) h = '';
    $$('a', menu).forEach(a => { if (a.getAttribute('href') === h) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    tete.classList.toggle('pose', $('#chef').getBoundingClientRect().top < innerHeight * .22);
    if (!calme.matches) derive.forEach(i => { const r = i.parentElement.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) i.style.transform = `translateY(${(((r.top + r.height / 2) / innerHeight - .5) * -13).toFixed(2)}%)`; });
  }
  /* ---------- Rideau de feuilles entre la journée et la carte ---------- */
  const rideau = $('#rideau'), feuilles = $$('img', rideau).map((el, i) => {
    const col = i * 3 % 5, lig = i * 7 % 4, x = i > 19 ? i - 20 : (col + .5) / 5, y = i > 19 ? .1 : (lig + .5) / 4, h = n => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5; return v - Math.floor(v); };
    return { el, x: x + (h(1) - .5) * .1, y: y + (h(2) - .5) * .1, a: (h(3) - .5) * 150 + (x < .5 ? 70 : -70), d: .22 * h(4), e: .92 + .3 * h(5), sens: x + (h(6) - .5) * .3 < .5 ? -1 : 1 };
  });
  let rideauVu = null;
  function tirerRideau() {
    const q = $('#chef').getBoundingClientRect().top / innerHeight, vu = !calme.matches && q < 1.5 && q > -.42;
    if (vu !== rideauVu) { rideauVu = vu; rideau.classList.toggle('la', vu); }
    if (!vu) return;
    const ferme = borne((1.5 - q) / .8, 0, 1), ouvre = borne((.66 - q) / .6, 0, 1), w = innerWidth, h = innerHeight;
    rideau.style.setProperty('--fond', (lisse(.62, .9, ferme) * (1 - lisse(.06, .3, ouvre))).toFixed(3));
    feuilles.forEach(f => {
      const a = lisse(f.d, f.d + .78, ferme), b = lisse(f.d, f.d + .78, ouvre), loin = (1 - a) + b, dx = f.sens * loin * Math.max(w * .95, h * .85), dy = (1 - a) * h * .75 - b * h * .55;
      f.el.style.transform = `translate3d(${(f.x * w + dx).toFixed(1)}px,${(f.y * h + dy).toFixed(1)}px,0) translate(-50%,-42%) rotate(${(f.a + f.sens * loin * 85).toFixed(1)}deg) scale(${(f.e * (1 + b * .5)).toFixed(3)})`;
    });
  }

  const ouverture = $('#ouverture'), enseigne = $$('#enseigne span');
  function scenographie() {
    tirerRideau(); jouerChef();
    if (calme.matches) return;
    const r = ouverture.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) { const k = 1 - borne((innerHeight * .95 - r.top) / (innerHeight * .75), 0, 1); ouverture.style.clipPath = `inset(${(k * 16).toFixed(2)}% ${(k * 24).toFixed(2)}% round ${(k * 260).toFixed(0)}px)`; }
    const e = enseigne[0].parentElement.getBoundingClientRect(), q = borne((innerHeight - e.top) / Math.max(e.height * 1.1, 1), 0, 1);
    enseigne.forEach((l, i) => l.classList.toggle('allume', q > (i + 1) / (enseigne.length + 1)));
  }
  let att = 0; addEventListener('scroll', () => { if (!att) att = requestAnimationFrame(() => { att = 0; defilement(); scenographie(); }); }, { passive: true }); requestAnimationFrame(() => { defilement(); scenographie(); });
  addEventListener('resize', scenographie);

  // relief des photos sous la souris
  if (matchMedia('(hover:hover) and (pointer:fine)').matches && !calme.matches) $$('[data-relief]').forEach(z => {
    z.addEventListener('pointermove', e => { const r = z.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; z.style.setProperty('--rx', (-y * 9).toFixed(2) + 'deg'); z.style.setProperty('--ry', (x * 11).toFixed(2) + 'deg'); z.style.setProperty('--dx', (-x * 26).toFixed(1) + 'px'); z.style.setProperty('--dy', (-y * 20).toFixed(1) + 'px'); });
    z.addEventListener('pointerleave', () => ['--rx', '--ry', '--dx', '--dy'].forEach(p => z.style.removeProperty(p)));
  });

  /* ---------- Carte ---------- */
  const onglets = $$('[role=tab]');
  $$('.panneau').forEach(p => $$('li', p).forEach((l, i) => l.style.setProperty('--n', i)));
  function choisir(o, focus) {
    onglets.forEach(b => { const s = b === o; b.setAttribute('aria-selected', s); b.tabIndex = s ? 0 : -1; $('#' + b.getAttribute('aria-controls')).classList.toggle('vue', s); });
    $$('#photos [data-photo]').forEach(i => i.classList.toggle('vue', i.dataset.photo === o.dataset.photo));
    document.dispatchEvent(new Event('rubrique'));
    if (focus) o.focus({ preventScroll: true });
    const l = o.parentElement; if (l.scrollWidth > l.clientWidth) l.scrollTo({ left: o.offsetLeft - l.clientWidth / 2 + o.offsetWidth / 2, behavior: calme.matches ? 'auto' : 'smooth' });
  }
  onglets.forEach((o, i) => {
    o.addEventListener('click', () => choisir(o));
    o.addEventListener('keydown', e => { const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: onglets.length - 1 }[e.key]; if (k === undefined) return; e.preventDefault(); choisir(onglets[(k + onglets.length) % onglets.length], true); });
  });
  choisir(onglets[0]);

  /* ---------- Visite ---------- */
  const pieces = $$('#visite li');
  const entrer = li => pieces.forEach(p => { const o = p === li; p.classList.toggle('ouvert', o); $('button', p).setAttribute('aria-expanded', o); });
  pieces.forEach(li => { $('button', li).addEventListener('click', () => entrer(li)); li.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && innerWidth > 800) entrer(li); }); });

  /* ---------- Apparitions ---------- */
  $$('.intro h2,.brunch h2,.fetes h2,.deux h2,.recit h2,.soiree h2,blockquote p').forEach(decouper);
  const cibles = $$('.intro,.onglets,.table,.visite,.brunch .texte,.fetes>*,.temoin>*,.chiffres>*,.deux>*,.soiree>*');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    cibles.forEach(c => { c.classList.add('montre'); io.observe(c); });
  }

  /* ---------- Vidéos : chargées et lues seulement quand on les voit ---------- */
  const films = $$('video[data-film]'), pause = $('#pause'); let arret = calme.matches;
  const lire = v => { if (arret || !v._vu || (v.dataset.photo && !v.classList.contains('vue'))) v.pause(); else { if (!v.src) v.src = 'video/' + v.dataset.film + '.mp4'; const p = v.play(); if (p) p.catch(() => {}); } };
  if ('IntersectionObserver' in window) {
    const oeil = new IntersectionObserver(es => es.forEach(e => { e.target._vu = e.isIntersecting; lire(e.target); }), { rootMargin: '40% 0px' });
    films.forEach(v => { v.muted = true; oeil.observe(v); });
  }
  document.addEventListener('rubrique', () => films.forEach(lire));
  const etatPause = () => { pause.textContent = arret ? 'Lire les vidéos' : 'Mettre en pause'; pause.setAttribute('aria-pressed', arret); };
  pause.addEventListener('click', () => { arret = !arret; etatPause(); films.forEach(lire); }); etatPause();

  /* ---------- Le Roi : la vidéo grandit jusqu'à remplir l'écran ---------- */
  const chef = $('#chef'), plateau = $('.plateau', chef), [f1, f3, f2] = $$('.film', chef), roi = $$('.roi span', chef), recit = $('.recit', chef);
  function jouerChef() {
    const c = chef.getBoundingClientRect(); if (c.bottom < -50 || c.top > innerHeight * 1.2) return;
    const p = calme.matches ? 1 : borne(-c.top / (c.height - innerHeight), 0, 1), large = innerWidth > 800, a = lisse(.04, .42, p), i = 1 - a;
    f2.style.clipPath = `inset(${(i * (large ? 21 : 24)).toFixed(2)}% ${(i * (large ? 9 : 19)).toFixed(2)}% ${(i * (large ? 9 : 22)).toFixed(2)}% round ${(i * 300).toFixed(0)}px ${(i * 300).toFixed(0)}px ${(i * 18).toFixed(0)}px ${(i * 18).toFixed(0)}px)`;
    if (large) {
      f1.style.transform = `translateY(${((1 - lisse(.12, .5, p)) * 104).toFixed(2)}%)`; f3.style.transform = `translateY(${(-(1 - lisse(.18, .56, p)) * 104).toFixed(2)}%)`;
    } else {
      const k1 = lisse(.42, .6, p), k3 = lisse(.66, .84, p); f1.style.clipPath = `inset(${((1 - k1) * 100).toFixed(2)}% 0 0)`; f3.style.clipPath = `inset(${((1 - k3) * 100).toFixed(2)}% 0 0)`;
    }
    roi.forEach((m, n) => { m.style.transform = `translateX(${((n ? 1 : -1) * lisse(.02, .5, p) * 60).toFixed(1)}vw)`; });
    const vu = p > (large ? .5 : .3); recit.classList.toggle('vu', vu); plateau.classList.toggle('complet', vu);
  }

  /* ---------- Le tour des lieux, en relief ---------- */
  const tour = $('#tour');
  function visiter3D() {
    const T = $('#toile2'), lieuxLi = $$('#visite li'), noms = ['terrasse', 'salle2', 'salon', 'billard', 'avion'], n = noms.length;
    const reg = { terrasse: [[.5, .55], [.42, .6], .86], salle2: [[.5, .62], [.5, .6], .16], salon: [[.5, .5], [.45, .5], .42], billard: [[.5, .55], [.45, .55], .52], avion: [[.5, .62], [.6, .6], .66] };
    const D = noms.map(x => ({ photo: `img/l-${x}${petit ? '-m' : ''}.webp`, relief: `img/l-${x}-relief.webp`, cadre: reg[x][0], portrait: reg[x][1], td: reg[x][2], id: x === 'salon' ? 7 : 6, tr: 6 }));
    const mots = [['TERRASSE', .86, .3, .41, .26], ['FEUILLAGE', .84, .3, .37, .25], ['LUCIOLES', .86, .3, .36, .24], ['BILLARD', .8, .32, .42, .27], ['DÉCOLLAGE', .86, .3, .40, .26]];
    let M = null; tour.hidden = false; racine.classList.add('tour3d');
    const abandon = () => { M = null; tour.hidden = true; racine.classList.remove('tour3d'); };
    try { M = window.JardinScene.creer(T, D, { dprMax: petit ? 1.5 : 1.4, pas: petit ? 11 : 16 }); } catch (err) { M = null; }
    if (!M) return abandon();
    const notice = $('#notice'), etapes = $('#etapes');
    const pas = () => (tour.offsetHeight - innerHeight) / (n - .5);
    const boutons = lieuxLi.map((li, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = ['Terrasse', 'Salle', 'Salons', 'Billard', 'Avion'][i]; b.addEventListener('click', () => scrollTo({ top: tour.getBoundingClientRect().top + scrollY + pas() * (i + .06), behavior: 'smooth' })); etapes.append(b); return b; });
    const textes = lieuxLi.map(li => [$('.legende b', li).textContent, $('.legende span', li).textContent]);
    let actif = -1, val = null, av = 0, t = 0, vivant = false, b = 0, mx = 0, my = 0, cx = 0, cy = 0, vit = 0;
    const ecrire = i => { if (i === actif) return; actif = i; notice.classList.remove('vu'); boutons.forEach((x, j) => { if (j === i) x.setAttribute('aria-current', 'step'); else x.removeAttribute('aria-current'); }); if (i < 0) return;
      const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = textes[i][0]; p.textContent = textes[i][1]; notice.replaceChildren(h, p); decouper(h); void notice.offsetWidth; notice.classList.add('vu'); };
    const dessinMots = () => { if (M) mots.forEach((m, i) => motCanvas(9, M, T, m, i)); };
    function image(now) {
      b = 0; if (!M) return; const dt = Math.min(.1, (now - av) / 1000 || .016); av = now; t += dt;
      const c = borne(-tour.getBoundingClientRect().top / pas(), 0, n - .5), pre = val; val = val === null || Math.abs(c - val) > 1.6 ? c : val + (c - val) * (1 - Math.exp(-dt * 7)); vit += ((pre === null ? 0 : (val - pre) / dt) - vit) * .2;
      cx += (mx - cx) * (1 - Math.exp(-dt * 3)); cy += (my - cy) * (1 - Math.exp(-dt * 3));
      const a = Math.min(Math.floor(val), n - 1), f = val - a, k = a === n - 1 ? 0 : borne((f - .4) / .6, 0, 1), o = Math.sin(Math.PI * k), nuit = i => (i === 2 ? 1 : .22);
      try { M.dessiner({ a, tr: k > 0 ? 6 : -1, k, mix: lisse(0, 1, k), p: borne(f / .7, 0, 1), t, ouv: 1, cx: cx + .5 * Math.sin(t * .24), cy: cy + .4 * Math.sin(t * .18), pizza: null, vel: vit, flou: .13 * o * o, halo: nuit(a) + (nuit(a + 1) - nuit(a)) * k, voile: .95 * (1 - .5 * o), ondes: [] }); } catch (err) { return abandon(); }
      ecrire(f > .52 && f < .82 && a < n - 1 ? -1 : f >= .82 ? Math.min(a + 1, n - 1) : a);
      if (vivant) b = requestAnimationFrame(image);
    }
    const lancer = () => { if (vivant && !b) { av = performance.now(); b = requestAnimationFrame(image); } };
    new IntersectionObserver(e => { vivant = e[0].isIntersecting; lancer(); }).observe(tour);
    T.addEventListener('webglcontextlost', e => { e.preventDefault(); abandon(); });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = borne(e.clientX / innerWidth * 2 - 1, -1, 1); my = borne(e.clientY / innerHeight * 2 - 1, -1, 1); } }, { passive: true });
    let rt = 0; new ResizeObserver(() => { if (!M) return; M.taille(); clearTimeout(rt); rt = setTimeout(dessinMots, 120); }).observe(T);
    M.taille(); dessinMots();
    D.reduce((p, _, i) => p.then(() => M && M.demander(i)), Promise.resolve()).catch(abandon);
  }
  if (racine.classList.contains('gl') && !calme.matches) {
    // la place est réservée tout de suite, le moteur ne démarre qu'à l'approche
    tour.hidden = false; racine.classList.add('tour3d');
    const guet = new IntersectionObserver(e => { if (e[0].isIntersecting) { guet.disconnect(); visiter3D(); } }, { rootMargin: '180% 0px' }); guet.observe(tour);
  }

  /* ---------- Réveillon : compte à rebours et feux d'artifice ---------- */
  const reveillon = $('#reveillon'), DEBUT = Date.UTC(2026, 11, 31, 21), FIN = Date.UTC(2027, 0, 1, 6);
  if (Date.now() > FIN) reveillon.remove(); else {
    const cases = $$('#rebours dd'), ecrireN = (e, v) => { if (e.textContent !== v) { e.textContent = v; if (!calme.matches && e.animate) e.animate([{ transform: 'translateY(-35%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); } };
    const tic = () => { const d = Math.max(0, DEBUT - Date.now()) / 1000; [Math.floor(d / 86400), Math.floor(d / 3600) % 24, Math.floor(d / 60) % 60, Math.floor(d) % 60].forEach((v, i) => ecrireN(cases[i], String(v).padStart(2, '0'))); };
    tic(); setInterval(tic, 1000);
    const cv = $('#feux'), x = cv.getContext('2d'), G = []; let W = 0, H = 0, ok = false, b = 0, av = 0, proch = 0, fus = [];
    const OR = ['#ffd873', '#ffb32e', '#fff3cf', '#ff7a3c', '#cbd94f'];
    const eclater = (px, py, n, v) => { const c = OR[Math.floor(Math.random() * OR.length)], c2 = OR[Math.floor(Math.random() * OR.length)]; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, z = v * Math.sqrt(Math.random()) * (i % 3 ? 1 : .55); G.push({ x: px, y: py, ax: px, ay: py, vx: Math.cos(a) * z, vy: Math.sin(a) * z, l: 1, d: .42 + Math.random() * .4, c: i % 3 ? c : c2 }); } };
    const boucle = now => {
      b = 0; const dt = Math.min(.04, (now - av) / 1000 || .016); av = now;
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = `rgba(0,0,0,${1 - Math.pow(.02, dt * 1.6)})`; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
      if (now > proch && G.length < 900) { proch = now + 380 + Math.random() * 620; { const l = innerWidth > 800; fus.push({ x: W * (l ? .05 + Math.random() * .43 : .1 + Math.random() * .8), y: H * (l ? 1 : .42), but: H * (l ? .12 + Math.random() * .5 : .05 + Math.random() * .2), v: H * .95 }); } }
      fus = fus.filter(f => { const y0 = f.y; f.y -= f.v * dt; f.v *= 1 - .5 * dt; x.strokeStyle = '#ffdf9a'; x.lineWidth = W / 700; x.beginPath(); x.moveTo(f.x, y0 + 6); x.lineTo(f.x, f.y); x.stroke(); if (f.y > f.but) return true; eclater(f.x, f.y, W < 700 ? 90 : 170, Math.min(W, H) * .5); return false; });
      for (let i = G.length - 1; i >= 0; i--) { const g = G[i]; g.ax = g.x; g.ay = g.y; g.vx *= 1 - 1.5 * dt; g.vy = g.vy * (1 - 1.5 * dt) + H * .13 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.l -= dt * g.d; if (g.l <= 0) { G.splice(i, 1); continue; } x.globalAlpha = g.l * (g.l < .4 ? .4 + Math.random() * .6 : 1); x.strokeStyle = g.c; x.lineWidth = W / 760 * (.6 + g.l); x.beginPath(); x.moveTo(g.ax, g.ay); x.lineTo(g.x, g.y); x.stroke(); }
      x.globalAlpha = 1; if (ok) b = requestAnimationFrame(boucle);
    };
    const mesurer = () => { const q = cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 1.5); W = cv.width = Math.round(q.width * k); H = cv.height = Math.round(q.height * k); };
    if (!calme.matches) { new ResizeObserver(mesurer).observe(cv); new IntersectionObserver(e => { ok = e[0].isIntersecting; if (ok && !b) { av = performance.now(); if (W) (innerWidth > 800 ? [[.12, .3], [.42, .2], [.3, .62]] : [[.8, .1], [.25, .08], [.7, .24]]).forEach(([u, v]) => eclater(W * u, H * v, W < 700 ? 80 : 150, Math.min(W, H) * .5)); b = requestAnimationFrame(boucle); } }).observe(cv);
      reveillon.addEventListener('pointerdown', e => { if (e.target.closest('a')) return; const q = cv.getBoundingClientRect(), k = W / q.width; eclater((e.clientX - q.left) * k, (e.clientY - q.top) * k, 170, Math.min(W, H) * .6); }); }
  }

  /* ---------- Chiffres qui montent ---------- */
  if ('IntersectionObserver' in window && !calme.matches) {
    const compteur = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; compteur.unobserve(e.target); const el = e.target, fin = +el.dataset.n, d = +el.dataset.d || 0, u = el.dataset.u || '', t0 = performance.now();
      const av = n => { const k = Math.min(1, (n - t0) / 1900), v = fin * (1 - Math.pow(1 - k, 4)); el.textContent = v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/[\u202f\s]/g, '\u00a0') + u; if (k < 1) requestAnimationFrame(av); }; requestAnimationFrame(av); }), { threshold: .4 });
    $$('[data-n]').forEach(e => compteur.observe(e));
  }

  $$('[data-onglet]').forEach(l => l.addEventListener('click', () => choisir($('#o-' + l.dataset.onglet))));

  /* ---------- Ouvert ou fermé : heure de Ouagadougou (UTC) ---------- */
  const n = new Date(), j = n.getUTCDay(), hm = n.getUTCHours() + n.getUTCMinutes() / 60, ferme = [5, 6, 0].includes(j) ? 24 : 23, ouvert = hm >= 6 && hm < ferme;
  const etat = $('#etat'); etat.classList.toggle('ferme', !ouvert);
  $('span', etat).textContent = ouvert ? `Ouvert maintenant, jusqu’à ${ferme === 24 ? 'minuit' : '23 h'}` : hm < 6 ? 'Fermé, ouvre à 6 h' : 'Fermé, ouvre demain à 6 h';
  $$('tr[data-j]').forEach(r => r.classList.toggle('jour', r.dataset.j.split(' ').includes(String(j))));

  /* ---------- Réservation ---------- */
  const f = $('#resa'), nom = $('#nom'), date = $('#date'), creneau = $('#creneau'), nb = $('#nb'), mot = $('#mot'), astuce = $('#astuce'), retour = $('#retour');
  const iso = d => d.toISOString().slice(0, 10), auj = iso(n);
  date.min = auj; date.value = auj;
  const jourDe = () => date.value ? new Date(date.value + 'T12:00:00Z').getUTCDay() : -1;
  const billet = () => {
    const v = parseInt(nb.value, 10) || 0; $('#t-qui').textContent = (nom.value.trim() ? nom.value.trim() + ', ' : 'Table ') + (nom.value.trim() ? 'table pour ' : 'pour ') + (v || '…');
    $('#t-quand').textContent = date.value ? new Date(date.value + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : 'Choisissez une date';
    $('#t-heure').textContent = creneau.options[creneau.selectedIndex].textContent;
  };
  const conseils = () => { billet(); const v = +nb.value; astuce.textContent = date.value === '2026-12-31' && creneau.value >= '19:00' ? 'Réveillon du 31 décembre : pass à 50 000 FCFA par adulte, 30 000 par enfant, 90 000 pour un couple en prévente.' : v >= 25 ? 'Dès 25 personnes, les menus buffet se confirment 48 heures avant.' : jourDe() === 0 && creneau.value >= '12:00' && creneau.value <= '15:00' ? 'C’est l’heure du brunch : buffet et piscine, 10 000 FCFA par adulte, 6 000 par enfant.' : ''; };
  const erreur = (c, m) => { $('#' + c.id + '-e').textContent = m; if (m) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid'); return !m; };
  $$('[data-pas]').forEach(b => b.addEventListener('click', () => { nb.value = borne((parseInt(nb.value, 10) || 0) + +b.dataset.pas, 1, 200); erreur(nb, ''); conseils(); }));
  [date, creneau, nb].forEach(c => c.addEventListener('change', conseils));
  [nom, date, nb].forEach(c => c.addEventListener('input', () => erreur(c, '')));
  $$('[data-dimanche]').forEach(b => b.addEventListener('click', () => { const d = new Date(auj + 'T12:00:00Z'), plus = (7 - d.getUTCDay()) % 7; d.setUTCDate(d.getUTCDate() + (plus === 0 && hm > 15 ? 7 : plus)); date.value = iso(d); creneau.value = '12:30'; erreur(date, ''); conseils(); }));
  nom.addEventListener('input', billet); nb.addEventListener('input', billet); billet();
  $$('[data-reveillon]').forEach(b => b.addEventListener('click', () => { date.value = '2026-12-31'; creneau.value = '21:00'; erreur(date, ''); conseils(); }));
  f.addEventListener('submit', e => {
    e.preventDefault(); retour.textContent = '';
    const v = parseInt(nb.value, 10), passe = date.value === auj && +creneau.value.slice(0, 2) + creneau.value.slice(3) / 60 <= hm;
    const ok = [erreur(nom, nom.value.trim() ? '' : 'Indiquez votre nom.'),
      erreur(date, !date.value ? 'Choisissez une date.' : date.value < auj ? 'Cette date est passée.' : passe ? 'Cette heure est déjà passée aujourd’hui.' : ''),
      erreur(nb, v >= 1 && v <= 200 ? '' : 'Indiquez entre 1 et 200 personnes.')];
    if (ok.includes(false)) { $('[aria-invalid=true]', f).focus(); return; }
    const jour = new Date(date.value + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    const m = `[Essai depuis la proposition de site, ne pas traiter]\nBonjour The Garden, je souhaite réserver une table.\nNom : ${nom.value.trim()}\nDate : ${jour} à ${creneau.value.replace(':', ' h ')}\nPersonnes : ${v}${mot.value.trim() ? '\nPrécision : ' + mot.value.trim() : ''}`;
    const a = document.createElement('a'); a.href = 'https://wa.me/22661161515?text=' + encodeURIComponent(m); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.click();
    retour.textContent = 'Votre message est prêt dans WhatsApp : il reste à l’envoyer. Rien ne s’ouvre ? Appelez le +226 61 16 15 15.';
  });
})();
