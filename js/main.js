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
  function motCanvas(i) {
    const r = toile.getBoundingClientRect(); if (r.width < 2) return;
    const k = Math.min(1, 2048 / Math.max(r.width, r.height)) * (petit ? 1.5 : 1.25) * (i ? .8 : 1), c = document.createElement('canvas');
    const w = c.width = Math.round(r.width * k), h = c.height = Math.round(r.height * k), x = c.getContext('2d'), portrait = h > w, m = MOTS[i];
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
    const lignes = i ? [m[0]] : portrait ? ['THE', 'GARDEN'] : ['THE GARDEN'], large = w * (i ? (portrait ? .9 : m[1]) : portrait ? .88 : .86), cible = lignes[lignes.length - 1];
    const police = t => { x.font = `${t}px Tenor, "Gill Sans", sans-serif`; };
    police(100); if ('letterSpacing' in x) x.letterSpacing = '2px';
    let t = 100 * large / x.measureText(cible).width; t = Math.min(t, h * (i ? m[2] : portrait ? .2 : .36));
    police(t); if ('letterSpacing' in x) x.letterSpacing = t * .02 + 'px';
    const y0 = i ? h * m[portrait ? 4 : 3] : portrait ? h * .2 : Math.max(h * .4, t * .74 + 86 * k);
    lignes.forEach((l, j) => { x.fillText(l, !portrait && m[5] ? w * m[5] : (w - x.measureText(l).width) / 2, y0 + j * t * .92); });
    moteur.mot(i, c);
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

  const zones = [['#journee', '#matin'], ['#carte', '#carte'], ['#lieu', '#lieu'], ['#evenements', '#evenements'], ['#avis', ''], ['#reserver', '#infos']];
  const derive = $$('[data-derive]');
  function defilement() {
    const y = innerHeight * .4; let h = '';
    zones.forEach(([z, l]) => { if ($(z).getBoundingClientRect().top < y) h = l; });
    if (h === '#matin' && scrollY < innerHeight * .8) h = '';
    $$('a', menu).forEach(a => { if (a.getAttribute('href') === h) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    tete.classList.toggle('pose', $('#carte').getBoundingClientRect().top < innerHeight * .22);
    if (!calme.matches) derive.forEach(i => { const r = i.parentElement.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) i.style.transform = `translateY(${(((r.top + r.height / 2) / innerHeight - .5) * -13).toFixed(2)}%)`; });
  }
  /* ---------- Rideau de feuilles entre la journée et la carte ---------- */
  const rideau = $('#rideau'), feuilles = $$('img', rideau).map((el, i) => {
    const col = i * 3 % 5, lig = i * 7 % 4, x = i > 19 ? i - 20 : (col + .5) / 5, y = i > 19 ? .1 : (lig + .5) / 4, h = n => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5; return v - Math.floor(v); };
    return { el, x: x + (h(1) - .5) * .1, y: y + (h(2) - .5) * .1, a: (h(3) - .5) * 150 + (x < .5 ? 70 : -70), d: .22 * h(4), e: .92 + .3 * h(5), sens: x + (h(6) - .5) * .3 < .5 ? -1 : 1 };
  });
  let rideauVu = null;
  function tirerRideau() {
    const q = $('#carte').getBoundingClientRect().top / innerHeight, vu = !calme.matches && q < 1.5 && q > -.42;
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
    tirerRideau();
    if (calme.matches) return;
    const r = ouverture.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) { const k = 1 - borne((innerHeight * .95 - r.top) / (innerHeight * .75), 0, 1); ouverture.style.clipPath = `inset(${(k * 16).toFixed(2)}% ${(k * 24).toFixed(2)}% round ${(k * 260).toFixed(0)}px)`; }
    const e = enseigne[0].parentElement.getBoundingClientRect(), q = borne((innerHeight - e.top) / Math.max(e.height * 1.1, 1), 0, 1);
    enseigne.forEach((l, i) => l.classList.toggle('allume', q > (i + 1) / (enseigne.length + 1)));
  }
  let att = 0; addEventListener('scroll', () => { if (!att) att = requestAnimationFrame(() => { att = 0; defilement(); scenographie(); }); }, { passive: true }); defilement(); scenographie();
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
    $$('#photos img').forEach(i => i.classList.toggle('vue', i.dataset.photo === o.dataset.photo));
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
  $$('.intro h2,.brunch h2,.fetes h2,.deux h2,blockquote p').forEach(decouper);
  const cibles = $$('.intro,.onglets,.table,.visite,.brunch .texte,.fetes>*,.avis .cadre>*,.deux>*');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    cibles.forEach(c => { c.classList.add('montre'); io.observe(c); });
  }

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
  const conseils = () => { const v = +nb.value; astuce.textContent = v >= 25 ? 'Dès 25 personnes, les menus buffet se confirment 48 heures avant.' : jourDe() === 0 && creneau.value >= '12:00' && creneau.value <= '15:00' ? 'C’est l’heure du brunch : buffet et piscine, 10 000 FCFA par adulte, 6 000 par enfant.' : ''; };
  const erreur = (c, m) => { $('#' + c.id + '-e').textContent = m; if (m) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid'); return !m; };
  $$('[data-pas]').forEach(b => b.addEventListener('click', () => { nb.value = borne((parseInt(nb.value, 10) || 0) + +b.dataset.pas, 1, 200); erreur(nb, ''); conseils(); }));
  [date, creneau, nb].forEach(c => c.addEventListener('change', conseils));
  [nom, date, nb].forEach(c => c.addEventListener('input', () => erreur(c, '')));
  $$('[data-dimanche]').forEach(b => b.addEventListener('click', () => { const d = new Date(auj + 'T12:00:00Z'), plus = (7 - d.getUTCDay()) % 7; d.setUTCDate(d.getUTCDate() + (plus === 0 && hm > 15 ? 7 : plus)); date.value = iso(d); creneau.value = '12:30'; erreur(date, ''); conseils(); }));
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
