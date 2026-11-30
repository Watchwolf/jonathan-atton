/* Proposition G — « Le Parcours » : moteur de la scène.
   Le défilement vertical pilote une caméra horizontale (lissée, comme un tween
   Flash). Le coureur et son chien sont dessinés à chaque image à partir d'un
   squelette : la foulée suit la vitesse de défilement. Le monde est fait de
   plans en parallaxe dont la couleur se calcule depuis le ciel du moment. */
(() => {
    'use strict';

    // Au rechargement, la course repart du départ : le navigateur ne restaure pas la position.
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Personnages : le cartoon avec le chien de la silhouette par défaut ; ?style=nom essaie un autre fichier de characters/.
    const DEFAULT_STYLE = 'cartoon-chien';
    const STYLE_NAME = (new URLSearchParams(window.location.search).get('style') || DEFAULT_STYLE).replace(/[^a-z0-9_-]/gi, '');
    let STYLE = null;
    const $ = (s) => document.querySelector(s);
    const canvas = $('#world');
    const ctx = canvas.getContext('2d');
    const track = $('#track');
    const hero = $('#top');
    const helpEl = $('#helpSign'), helpBtn = $('#helpBtn'), helpPop = $('#helpPop');
    const yearEl = $('#year');
    const stopsEl = $('#stops');
    const dotEl = $('#dot');
    const doneRect = $('#doneRect');
    const elevPath = $('#elev');
    const elevDone = $('#elevDone');
    const callEl = $('#call');
    const rootStyle = document.documentElement.style;

    /* ---------------- Outils ---------------- */
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, t) => a + (b - a) * t;
    const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
    const hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
    const TAU = Math.PI * 2;

    /* ---------------- Le monde (en unités monde) ---------------- */
    const START_ARCH = -90;
    const FINISH = 17100;
    const END = 17250;
    const LAKE = [13250, 14150];
    const SHORE = LAKE[0] - 120;
    const BIKE = [14330, 15500];
    const DIVE = LAKE[0] + 30;          // Jonathan plonge : le triathlon (nage, vélo, course) se fait sans le chien
    const FIN_DOG = END + 64;           // le chien attend Jonathan à l'arrivée, pour la fête
    const LAST_KM = FINISH - 1050;      // la flamme rouge du dernier kilomètre
    const SCROLL_K = 0.85;     // pixels de défilement par unité (× u)
    const DOG_GAP = 96;
    const HELP_X = 170;                 // panneau d'aide, quelques mètres après la ligne de départ

    const COL = {
        red: hex('#d8262f'), blue: hex('#2457c5'), yellow: hex('#f2b705'), green: hex('#17824a'),
        leash: hex('#ff6a1a'), white: [255, 255, 255], far: hex('#dfe4ef'), warm: hex('#ffd27a')
    };
    const INK = hex('#15122b');

    // Le ciel suit la journée de course : aube en 2009, nuit à l'arrivée.
    const SKY = [
        { x: -400, top: '#221d4b', mid: '#6b4a8c', bot: '#f2a07b' },
        { x: 3300, top: '#394f9a', mid: '#c07a9a', bot: '#ffcf8f' },
        { x: 5750, top: '#3f78c4', mid: '#8fb7e3', bot: '#ffe2b8' },
        { x: 8350, top: '#2e7cd6', mid: '#79b6ee', bot: '#dff1fb' },
        { x: 10900, top: '#3570c0', mid: '#8fb1d6', bot: '#ffe0a0' },
        { x: 13000, top: '#3d3a85', mid: '#d4628a', bot: '#ffb35c' },
        { x: 14700, top: '#1f2156', mid: '#5c3a7d', bot: '#e0725f' },
        { x: 15900, top: '#151638', mid: '#3a2c66', bot: '#9c506c' },
        { x: 17100, top: '#0b0c26', mid: '#1b1a4a', bot: '#33285e' }
    ].map((k) => ({ x: k.x, top: hex(k.top), mid: hex(k.mid), bot: hex(k.bot) }));

    function skyAt(X) {
        let i = 0;
        while (i < SKY.length - 2 && X > SKY[i + 1].x) i++;
        const a = SKY[i], b = SKY[i + 1];
        const t = smooth(a.x, b.x, X);
        return { top: mix(a.top, b.top, t), mid: mix(a.mid, b.mid, t), bot: mix(a.bot, b.bot, t) };
    }

    /* ---------------- État ---------------- */
    let W = 0, H = 0, DPR = 1, u = 1, RX = 0, GB = 0, HUD_H = 64;
    let cam = 0, camT = 0, vel = 0, acc = 0, tt = 0, last = performance.now();
    let phase = 0, sBlend = 0, facing = 1, mode = 'run';
    // Le chien de l'arrivée : position (monde), foulée, sens, saut, profondeur, part de la fête.
    const fin = { x: FIN_DOG, ph: 0, t: 0, p: 0, dir: -1, s: 0, hop: 0, back: 0, air: false };
    let introOff = -330, ready = reduce ? 0 : 1, introStarted = false;
    cam = introOff;
    let currentLabel = '', currentColor = '';
    const parts = [];
    const look = { dogHead: null };

    const signs = Array.from(document.querySelectorAll('.sign')).map((el) => ({
        el, x: +el.dataset.x, label: el.dataset.label, mark: el.dataset.mark, color: el.dataset.color,
        w: 0, h: 0, on: false, shown: false, sc: reduce ? 1 : 0, scV: 0, ang: 0, angV: 0, px: 0, by: 0, left: 0
    }));
    signs.forEach((s) => { s.el.style.transformOrigin = '0 0'; });

    const stars = Array.from({ length: 140 }, (_, i) => ({ x: hash(i, 3), y: hash(i, 4) * 0.62, r: 0.6 + hash(i, 5) * 1.3, p: hash(i, 6) * TAU }));
    const clouds = Array.from({ length: 16 }, (_, i) => ({ L: 420 + i * 230 + hash(i, 7) * 150, y: 0.08 + hash(i, 8) * 0.26, s: 0.6 + hash(i, 9) * 0.8 }));

    /* ---------------- Géométrie du sol ---------------- */
    const lakeK = (X) => smooth(LAKE[0] - 140, LAKE[0] + 40, X) * (1 - smooth(LAKE[1] - 40, LAKE[1] + 140, X));
    const groundY = (X) => GB + u * (8 * Math.sin(X * 0.0017 + 0.4) + 4.5 * Math.sin(X * 0.0059 + 1.3)) + lakeK(X) * 92 * u;
    const waterY = (X) => GB + 14 * u + Math.sin(X * 0.045 + tt * 2.2) * 2.2 * u;
    const sxOf = (X, f = 1) => RX + (X - cam) * f * u;
    const screenToL = (sx, f) => cam * f + (sx - RX) / u;

    function modeAt(X) {
        if (X > LAKE[0] + 30 && X < LAKE[1] - 30) return 'swim';
        if (X >= BIKE[0] && X < BIKE[1]) return 'bike';
        return 'run';
    }

    /* ---------------- Mise en page ---------------- */
    function resize() {
        const p = cam;
        W = window.innerWidth; H = window.innerHeight;
        DPR = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        u = clamp(Math.min(H / 900, W / 820), 0.5, 1.25);
        RX = W < 760 ? W * 0.24 : W * 0.3;
        GB = H * 0.8;
        HUD_H = W < 760 ? 58 : 64;
        track.style.height = Math.round(END * u * SCROLL_K + H) + 'px';
        signs.forEach((s) => { s.w = s.el.offsetWidth; s.h = s.el.offsetHeight; });
        buildProfile();
        camT = clamp(window.scrollY / (u * SCROLL_K), 0, END);
        cam = p;
    }

    /* ---------------- Navigation ---------------- */
    const stopX = (s) => clamp(s.x - 320, 0, END);
    function goTo(X, instant) {
        window.scrollTo({ top: X * u * SCROLL_K, behavior: instant || reduce ? 'auto' : 'smooth' });
    }

    function elevAt(X) {
        return 0.52 + 0.2 * Math.sin(X * 0.00062 + 0.8) + 0.13 * Math.sin(X * 0.0019 + 2.1) + 0.06 * Math.sin(X * 0.0051) - lakeK(X) * 0.35;
    }
    const elevSvgY = (X) => 38 - elevAt(X) * 30;

    function buildProfile() {
        let d = 'M0 40';
        for (let i = 0; i <= 200; i++) {
            const X = (i / 200) * END;
            d += ` L${(i / 200) * 1000} ${elevSvgY(X).toFixed(2)}`;
        }
        d += ' L1000 40 Z';
        elevPath.setAttribute('d', d);
        elevDone.setAttribute('d', d);
        if (!stopsEl.childElementCount) {
            const start = document.createElement('button');
            start.type = 'button'; start.className = 'stop'; start.dataset.x = '0';
            start.innerHTML = '<i class="mark mark-pennant" aria-hidden="true"></i><span>Départ</span>';
            start.style.left = '0%';
            start.addEventListener('click', () => goTo(0));
            stopsEl.appendChild(start);
            signs.forEach((s) => {
                const b = document.createElement('button');
                b.type = 'button'; b.className = 'stop';
                b.style.left = (stopX(s) / END) * 100 + '%';
                b.innerHTML = `<i class="mark mark-${s.mark}" style="--m: var(--${s.color})" aria-hidden="true"></i><span>${s.label}</span>`;
                b.setAttribute('aria-label', `Aller à l'étape ${s.label}`);
                b.addEventListener('click', () => goTo(stopX(s)));
                s.stop = b;
                stopsEl.appendChild(b);
            });
        }
    }

    document.querySelectorAll('[data-goto]').forEach((a) => {
        a.addEventListener('click', (e) => {
            e.preventDefault();
            const g = a.dataset.goto;
            if (g === 'contact') goTo(END);
            else goTo(+g || 0);
        });
    });
    // Au clavier, un lien qui prend le focus amène son panneau à l'écran.
    $('#signs').addEventListener('focusin', (e) => {
        const el = e.target.closest('.sign');
        const s = signs.find((x) => x.el === el);
        if (s) goTo(stopX(s), true);
    });
    window.addEventListener('keydown', (e) => {
        if (e.target.closest && e.target.closest('input, textarea')) return;
        if (e.key === 'ArrowRight') { window.scrollBy({ top: 220 * u, behavior: 'smooth' }); e.preventDefault(); }
        if (e.key === 'ArrowLeft') { window.scrollBy({ top: -220 * u, behavior: 'smooth' }); e.preventDefault(); }
        startIntro();
    });
    window.addEventListener('scroll', () => {
        camT = clamp(window.scrollY / (u * SCROLL_K), 0, END);
        if (window.scrollY > 4) startIntro(true);
    }, { passive: true });
    window.addEventListener('resize', resize);

    /* ---------------- Départ : « À vos marques… » ---------------- */
    let introT = 0, introRunning = false;
    function startIntro(fast) {
        if (introStarted) return;
        introStarted = true;
        if (reduce) { introOff = 0; return; } // sans animation : la ligne est passée d'un coup
        introRunning = true;
        introT = fast ? 0.9 : 0;
    }
    function runCall() {
        if (reduce) return;
        callEl.classList.add('is-on');
        window.setTimeout(() => startIntro(), 1500);
        window.setTimeout(() => { callEl.style.display = 'none'; }, 2500);
    }

    /* ---------------- Particules ---------------- */
    function spawn(n, X, y, o) {
        if (reduce) return;
        for (let i = 0; i < n; i++) {
            const a = (o.angle ?? -Math.PI / 2) + (Math.random() - 0.5) * (o.spread ?? Math.PI);
            const sp = (o.speed ?? 60) * (0.4 + Math.random() * 0.8);
            parts.push({
                X, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g ?? 0,
                life: (o.life ?? 0.7) * (0.6 + Math.random() * 0.6), max: 0, r: (o.r ?? 3) * (0.6 + Math.random() * 0.8),
                col: o.col, screen: !!o.screen, glow: !!o.glow
            });
            parts[parts.length - 1].max = parts[parts.length - 1].life;
        }
    }
    function stepParts(dt) {
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            p.life -= dt;
            if (p.life <= 0) { parts.splice(i, 1); continue; }
            p.vy += p.g * dt;
            p.X += (p.screen ? p.vx : p.vx / u) * dt;
            p.y += p.vy * dt;
        }
    }
    function drawParts(glowPass) {
        for (const p of parts) {
            if (p.glow !== glowPass) continue;
            const x = p.screen ? p.X : sxOf(p.X);
            const a = clamp(p.life / p.max, 0, 1);
            ctx.fillStyle = rgba(p.col, a * (p.glow ? 1 : 0.8));
            ctx.beginPath(); ctx.arc(x, p.y, p.r * u * (p.glow ? 1 : 0.5 + a * 0.5), 0, TAU); ctx.fill();
        }
    }
    function poof(X, y) {
        spawn(16, X, y, { spread: TAU, speed: 120 * u, life: 0.55, r: 6, col: [255, 255, 255], g: -40 });
    }

    // À l'arrivée, le chien attend Jonathan ; quand il passe la ligne, il lui tourne autour en
    // sautant de joie. C'est animé par le temps : la fête continue quand on ne défile plus.
    function finishDog(dt) {
        const target = smooth(FINISH + 10, FINISH + 110, cam);
        fin.p += (target - fin.p) * (1 - Math.pow(0.03, dt));
        if (target === 0 && fin.p < 0.003) { fin.p = 0; fin.t = 0; } else fin.t += dt;
        const th = 1.7 * fin.t + 1.0, sn = Math.sin(th), cs = Math.cos(th); // départ : il file vers Jonathan
        const loopX = reduce ? cam + 70 : cam + 22 + 78 * cs;
        const x = FIN_DOG + (loopX - FIN_DOG) * fin.p;
        const vx = (x - fin.x) / Math.max(dt, 0.001), sp = Math.abs(vx);
        fin.x = x;
        fin.ph += (sp / 125) * TAU * dt; // pattes posées : 125 unités de sol par foulée de chien
        fin.s = clamp(sp / 90, 0, 1);
        if (reduce || (sp < 12 && fin.p < 0.05)) fin.dir = cam < fin.x ? -1 : 1; // à l'arrêt, il regarde Jonathan
        else if (sp >= 12) fin.dir = vx > 0 ? 1 : -1;
        // Saut de joie à chaque demi-tour (il change de sens en l'air) ; il passe derrière
        // Jonathan en allant vers la droite, devant lui en revenant.
        const k = sn / 0.35;
        fin.hop = reduce ? 0 : (Math.abs(k) < 1 ? (1 - k * k) * 24 : 0) * fin.p;
        fin.back = reduce ? 0 : clamp(-sn * 3, -1, 1) * fin.p;
        const air = fin.hop > 1.5;
        if (fin.air && !air && fin.p > 0.5) {
            const c = [COL.yellow, COL.red, [120, 170, 255], COL.leash, [90, 220, 150]][(fin.t * 7 | 0) % 5];
            spawn(7, fin.x, groundY(fin.x) - 4 * u, { angle: -Math.PI / 2, spread: 2.2, speed: 110 * u, life: 0.7, r: 3, col: c, g: 260 * u });
        }
        fin.air = air;
    }

    /* ---------------- Dessin : utilitaires ---------------- */
    function rr(x, y, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
    }
    function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
    function line(pts, w, col) {
        ctx.strokeStyle = col; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
    }
    // Un membre de pictogramme : contour à l'encre, puis remplissage.
    function part(pts, w, col, ink, o) { line(pts, w + o * 2, ink); line(pts, w, col); }
    function ball(x, y, r, col, ink, o) {
        ctx.fillStyle = ink; circle(x, y, r + o); ctx.fill();
        ctx.fillStyle = col; circle(x, y, r); ctx.fill();
    }
    function limb(ox, oy, a, b, l1, l2) {
        const x1 = ox + Math.sin(a) * l1, y1 = oy + Math.cos(a) * l1;
        const a2 = a + b;
        return [{ x: ox, y: oy }, { x: x1, y: y1 }, { x: x1 + Math.sin(a2) * l2, y: y1 + Math.cos(a2) * l2 }];
    }
    function ik(a, b, l1, l2, dir) {
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
        const ang = Math.atan2(dy, dx);
        const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
        return { x: a.x + Math.cos(ang + dir * A) * l1, y: a.y + Math.sin(ang + dir * A) * l1 };
    }
    function setFont(weight, size, stretch) {
        ctx.font = `${weight} ${size}px Archivo, sans-serif`;
        if ('fontStretch' in ctx) ctx.fontStretch = stretch || 'normal';
    }

    /* ---------------- Personnages ---------------- */
    // Le style (characters/<nom>.js) dessine ; on isole son état de dessin.
    function draw(fn, o) {
        ctx.save();
        const r = fn(ctx, o);
        ctx.restore();
        return r;
    }
    function defaultLeash(c, a, b, o) {
        const sag = (9 - o.s * 6) * o.U + Math.sin(o.t * 7) * 1.4 * o.U;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + sag;
        c.lineCap = 'round';
        c.lineWidth = 4.6 * o.U; c.strokeStyle = o.pal.ink;
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, b.x, b.y); c.stroke();
        c.lineWidth = 2.5 * o.U; c.strokeStyle = rgba(COL.leash);
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, b.x, b.y); c.stroke();
    }
    function drawLeash(a, b, o) {
        ctx.save();
        (STYLE.leash || defaultLeash)(ctx, a, b, o);
        ctx.restore();
    }

    /* ---------------- Décor ---------------- */
    const FAR = { f: 0.1, amp: 88, freq: 0.0034, seed: 1.7 };
    const MID = { f: 0.3, amp: 34, freq: 0.0062, seed: 4.2 };
    const NEAR = { f: 0.6, amp: 18, freq: 0.0093, seed: 2.6 };

    function ridgeY(L, base, R) {
        const a = Math.sin(L * R.freq + R.seed), b = Math.sin(L * R.freq * 2.71 + R.seed * 1.9), c = Math.sin(L * R.freq * 6.3 + R.seed * 3.1);
        return base - R.amp * u * (0.62 + 0.38 * (0.62 * a + 0.28 * b + 0.1 * c));
    }
    function fillRidge(R, base, col) {
        ctx.fillStyle = rgba(col);
        ctx.beginPath(); ctx.moveTo(-4, H);
        for (let sx = -4; sx <= W + 12; sx += 10) ctx.lineTo(sx, ridgeY(screenToL(sx, R.f), base, R));
        ctx.lineTo(W + 12, H); ctx.closePath(); ctx.fill();
    }
    function pines(R, base, col, spacing, hMin, hVar, seed) {
        const L0 = screenToL(-40, R.f), L1 = screenToL(W + 40, R.f);
        ctx.fillStyle = rgba(col); ctx.beginPath();
        for (let i = Math.floor(L0 / spacing); i <= Math.ceil(L1 / spacing); i++) {
            if (hash(i, seed) < 0.2) continue;
            const L = (i + hash(i, seed + 1) * 0.7) * spacing;
            const sx = RX + (L - cam * R.f) * u;
            const gy = ridgeY(L, base, R) + 4 * u;
            const h = (hMin + hash(i, seed + 2) * hVar) * u, w = h * 0.46;
            ctx.moveTo(sx, gy - h); ctx.lineTo(sx + w * 0.34, gy - h * 0.45); ctx.lineTo(sx - w * 0.34, gy - h * 0.45); ctx.closePath();
            ctx.moveTo(sx, gy - h * 0.72); ctx.lineTo(sx + w * 0.5, gy); ctx.lineTo(sx - w * 0.5, gy); ctx.closePath();
        }
        ctx.fill();
    }
    function roundTrees(R, base, col, spacing, skip) {
        const L0 = screenToL(-80, R.f), L1 = screenToL(W + 80, R.f);
        ctx.fillStyle = rgba(col);
        for (let i = Math.floor(L0 / spacing); i <= Math.ceil(L1 / spacing); i++) {
            if (hash(i, 21) < 0.45) continue;
            const L = (i + hash(i, 22) * 0.6) * spacing;
            if (skip(L / R.f)) continue;
            const sx = RX + (L - cam * R.f) * u;
            const gy = ridgeY(L, base, R) + 3 * u;
            const r = (16 + hash(i, 23) * 14) * u;
            ctx.fillRect(sx - 2.5 * u, gy - r * 1.6, 5 * u, r * 1.6);
            circle(sx, gy - r * 1.9, r); ctx.fill();
            circle(sx - r * 0.55, gy - r * 1.55, r * 0.7); ctx.fill();
            circle(sx + r * 0.6, gy - r * 1.6, r * 0.75); ctx.fill();
        }
    }

    // Repères du Club Vosgien peints sur les poteaux.
    function mark(type, colKey, x, y, s) {
        const c = rgba(COL[colKey] || COL.red);
        ctx.fillStyle = '#fff';
        rr(x - 9 * s, y - 7 * s, 18 * s, 14 * s, 1.5 * s); ctx.fill();
        ctx.fillStyle = c; ctx.strokeStyle = c;
        if (type === 'bib') {
            ctx.fillStyle = rgba(INK);
            for (const [dx, dy] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, 1.1 * s, 0, TAU); ctx.fill(); }
            ctx.fillRect(x - 4 * s, y - 1.6 * s, 8 * s, 3.2 * s);
        } else if (type === 'checker') {
            ctx.fillStyle = rgba(INK);
            for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) ctx.fillRect(x - 8 * s + i * 4 * s, y - 6 * s + j * 4 * s, 4 * s, 4 * s);
        }
        else if (type === 'rect') ctx.fillRect(x - 7 * s, y - 3 * s, 14 * s, 6 * s);
        else if (type === 'disc') { circle(x, y, 4.5 * s); ctx.fill(); }
        else if (type === 'ring') { ctx.lineWidth = 2.2 * s; circle(x, y, 3.6 * s); ctx.stroke(); }
        else if (type === 'tri') { ctx.beginPath(); ctx.moveTo(x, y - 5 * s); ctx.lineTo(x + 5.5 * s, y + 4.5 * s); ctx.lineTo(x - 5.5 * s, y + 4.5 * s); ctx.fill(); }
        else if (type === 'cross') { ctx.fillRect(x - 1.6 * s, y - 5 * s, 3.2 * s, 10 * s); ctx.fillRect(x - 5 * s, y - 1.6 * s, 10 * s, 3.2 * s); }
        else if (type === 'chev') { ctx.lineWidth = 2.6 * s; ctx.beginPath(); ctx.moveTo(x - 5 * s, y - 3 * s); ctx.lineTo(x, y + 2.5 * s); ctx.lineTo(x + 5 * s, y - 3 * s); ctx.stroke(); }
    }

    function windows(x0, y0, cols, rows, cw, ch, gx, gy, pal, seed) {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const lit = hash(r * 17 + c, seed) < 0.58;
                ctx.fillStyle = lit ? pal.lit : pal.off;
                ctx.fillRect(x0 + c * (cw + gx), y0 + r * (ch + gy), cw, ch);
            }
        }
    }

    // Enseigne lumineuse au nom de l'employeur, posée sur son bâtiment.
    function enseigne(text, x, y, maxW, size, pal, accent) {
        setFont(800, size, 'expanded');
        let fs = size, tw = ctx.measureText(text).width;
        if (tw > maxW) { fs = size * maxW / tw; setFont(800, fs, 'expanded'); tw = ctx.measureText(text).width; }
        const ph = fs * 1.75, pw = tw + fs * 1.3;
        ctx.fillStyle = 'rgba(13,11,28,.84)'; rr(x - pw / 2, y - ph / 2, pw, ph, 3 * u); ctx.fill();
        ctx.fillStyle = rgba(accent); ctx.fillRect(x - pw / 2 + 2 * u, y + ph / 2 - 2.5 * u, pw - 4 * u, 2 * u);
        ctx.fillStyle = '#fff4dc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y - fs * 0.06);
    }
    function drawUniversity(sx, by, col, pal) {
        const w = 230 * u, h = 88 * u;
        ctx.fillStyle = col;
        ctx.fillRect(sx - w / 2 - 16 * u, by - 10 * u, w + 32 * u, 14 * u);
        ctx.fillRect(sx - w / 2 - 7 * u, by - 18 * u, w + 14 * u, 10 * u);
        ctx.fillRect(sx - w / 2, by - 18 * u - h, w, h);
        ctx.fillRect(sx - w / 2 - 10 * u, by - 32 * u - h, w + 20 * u, 15 * u);
        ctx.beginPath(); ctx.moveTo(sx - w / 2 - 10 * u, by - 31 * u - h); ctx.lineTo(sx, by - 78 * u - h); ctx.lineTo(sx + w / 2 + 10 * u, by - 31 * u - h); ctx.fill();
        ctx.fillRect(sx - 1.5 * u, by - 118 * u - h, 3 * u, 42 * u);
        ctx.fillStyle = rgba(COL.green); ctx.fillRect(sx + 1.5 * u, by - 118 * u - h, 22 * u, 13 * u);
        ctx.fillStyle = pal.lit;
        for (let i = 0; i < 6; i++) ctx.fillRect(sx - w / 2 + 16 * u + i * (w - 32 * u) / 5.2 + 8 * u, by - 10 * u - h, 15 * u, h - 14 * u);
    }
    function drawTower(sx, by, col, pal, glow) {
        const w = 84 * u, h = 270 * u;
        ctx.fillStyle = col;
        ctx.fillRect(sx - w / 2, by - h, w, h);
        ctx.fillRect(sx - w * 0.36, by - h - 26 * u, w * 0.72, 27 * u);
        ctx.fillRect(sx - 2 * u, by - h - 72 * u, 4 * u, 48 * u);
        windows(sx - w / 2 + 9 * u, by - h + 14 * u, 4, 17, 11 * u, 8 * u, 7 * u, 6.5 * u, pal, 3);
        setFont(800, 30 * u, 'expanded');
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = glow > 0.2 ? rgba(COL.warm) : pal.lit;
        ctx.fillText('€', sx, by - h - 2 * u);
    }
    function drawOffice(sx, by, col, pal) {
        const w = 170 * u, h = 132 * u;
        ctx.fillStyle = col;
        ctx.fillRect(sx - w / 2, by - h, w, h);
        ctx.fillRect(sx + w / 2 - 4 * u, by - h * 0.62, 60 * u, h * 0.62);
        windows(sx - w / 2 + 12 * u, by - h + 14 * u, 7, 6, 13 * u, 10 * u, 8.5 * u, 8 * u, pal, 5);
        // Cadenas sur le toit : le RGPD.
        const px = sx - 30 * u, py = by - h - 6 * u;
        ctx.strokeStyle = col; ctx.lineWidth = 6 * u;
        ctx.beginPath(); ctx.arc(px, py - 26 * u, 10 * u, Math.PI, 0); ctx.lineTo(px + 10 * u, py - 18 * u); ctx.moveTo(px - 10 * u, py - 26 * u); ctx.lineTo(px - 10 * u, py - 18 * u); ctx.stroke();
        ctx.fillStyle = col; rr(px - 17 * u, py - 20 * u, 34 * u, 26 * u, 3 * u); ctx.fill();
        ctx.fillStyle = pal.lit; circle(px, py - 9 * u, 3.6 * u); ctx.fill();
    }
    function drawBoard(sx, by, col, k) {
        ctx.fillStyle = col;
        ctx.fillRect(sx - 60 * u, by - 70 * u, 6 * u, 70 * u);
        ctx.fillRect(sx + 54 * u, by - 70 * u, 6 * u, 70 * u);
        rr(sx - 96 * u, by - 168 * u, 192 * u, 100 * u, 6 * u); ctx.fill();
        ctx.fillStyle = '#0d0b1c'; rr(sx - 88 * u, by - 160 * u, 176 * u, 84 * u, 3 * u); ctx.fill();
        const n = Math.round(20000 * k / 100) * 100;
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        setFont(850, 31 * u, 'expanded');
        ctx.fillStyle = rgba(COL.yellow);
        ctx.fillText(n.toLocaleString('fr-FR') + '+', sx, by - 117 * u);
        setFont(600, 13 * u, 'normal');
        ctx.fillStyle = '#fff';
        ctx.fillText('utilisateurs', sx, by - 94 * u);
    }
    function drawFlags(sx, by, colPole) {
        const cols = [COL.blue, COL.leash, COL.white, COL.blue, COL.leash];
        for (let i = 0; i < 5; i++) {
            const x = sx + (i - 2) * 46 * u, sway = Math.sin(tt * 2.3 + i) * 5 * u;
            ctx.fillStyle = colPole; ctx.fillRect(x - 1.5 * u, by - 132 * u, 3 * u, 132 * u);
            ctx.fillStyle = rgba(cols[i]);
            ctx.beginPath();
            ctx.moveTo(x, by - 130 * u);
            ctx.quadraticCurveTo(x + 30 * u + sway, by - 128 * u, x + 22 * u + sway, by - 70 * u);
            ctx.lineTo(x, by - 46 * u); ctx.closePath(); ctx.fill();
        }
    }
    function drawLab(sx, by, col, pal) {
        const w = 200 * u, h = 100 * u;
        ctx.fillStyle = col;
        ctx.fillRect(sx - w / 2, by - h, w, h);
        ctx.fillStyle = pal.lit;
        for (let i = 0; i < 5; i++) { circle(sx - w / 2 + 26 * u + i * 37 * u, by - h + 38 * u, 11 * u); ctx.fill(); }
        // Le microscope géant sur le toit.
        const mx = sx + 18 * u, my = by - h;
        ctx.fillStyle = col; ctx.strokeStyle = col;
        rr(mx - 50 * u, my - 14 * u, 100 * u, 15 * u, 4 * u); ctx.fill();
        ctx.lineWidth = 15 * u;
        ctx.beginPath(); ctx.moveTo(mx + 30 * u, my - 12 * u); ctx.quadraticCurveTo(mx + 52 * u, my - 70 * u, mx + 24 * u, my - 112 * u); ctx.stroke();
        ctx.fillRect(mx - 34 * u, my - 58 * u, 68 * u, 9 * u);
        ctx.lineWidth = 17 * u; line([{ x: mx - 2 * u, y: my - 70 * u }, { x: mx + 24 * u, y: my - 140 * u }], 17 * u, col);
        line([{ x: mx + 24 * u, y: my - 140 * u }, { x: mx + 32 * u, y: my - 160 * u }], 10 * u, col);
        line([{ x: mx - 2 * u, y: my - 70 * u }, { x: mx - 4 * u, y: my - 62 * u }], 9 * u, col);
        const pulse = 0.5 + 0.5 * Math.sin(tt * 4);
        ctx.fillStyle = `rgba(120,230,255,${0.5 + pulse * 0.5})`; circle(mx - 4 * u, my - 52 * u, (3 + pulse * 3) * u); ctx.fill();
    }
    function drawAntenna(sx, by, col) {
        ctx.strokeStyle = col; ctx.lineWidth = 4 * u;
        ctx.beginPath();
        ctx.moveTo(sx - 26 * u, by); ctx.lineTo(sx - 4 * u, by - 230 * u);
        ctx.moveTo(sx + 26 * u, by); ctx.lineTo(sx + 4 * u, by - 230 * u);
        for (let i = 0; i < 9; i++) {
            const y1 = by - i * 25 * u, y2 = by - (i + 1) * 25 * u;
            const w1 = 26 * u - (22 * u * i) / 9, w2 = 26 * u - (22 * u * (i + 1)) / 9;
            ctx.moveTo(sx - w1, y1); ctx.lineTo(sx + w2, y2);
            ctx.moveTo(sx + w1, y1); ctx.lineTo(sx - w2, y2);
        }
        ctx.stroke();
        const blink = (Math.sin(tt * 3) > 0.3) ? 1 : 0.25;
        ctx.fillStyle = `rgba(255,70,60,${blink})`; circle(sx, by - 236 * u, 5 * u); ctx.fill();
        for (let i = 0; i < 3; i++) {
            const r = ((tt * 40 + i * 30) % 90) * u;
            ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - r / (90 * u))})`; ctx.lineWidth = 2 * u;
            ctx.beginPath(); ctx.arc(sx, by - 236 * u, r, -2.4, -0.7); ctx.stroke();
        }
    }
    function drawGlass(sx, by, col, pal) {
        const w = 150 * u, h = 214 * u;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(sx - w / 2, by); ctx.lineTo(sx - w / 2, by - h + 34 * u); ctx.lineTo(sx + w / 2, by - h); ctx.lineTo(sx + w / 2, by); ctx.fill();
        ctx.fillStyle = pal.lit;
        for (let i = 0; i < 11; i++) {
            const y = by - 18 * u - i * 17 * u;
            ctx.fillRect(sx - w / 2 + 10 * u, y - 6 * u, w - 20 * u, 6 * u);
        }
        const bob = Math.sin(tt * 1.4) * 5 * u;
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        const cx = sx + 10 * u, cy = by - h - 54 * u + bob;
        circle(cx - 22 * u, cy + 6 * u, 15 * u); ctx.fill();
        circle(cx, cy - 4 * u, 21 * u); ctx.fill();
        circle(cx + 23 * u, cy + 6 * u, 14 * u); ctx.fill();
        rr(cx - 36 * u, cy + 4 * u, 72 * u, 17 * u, 8 * u); ctx.fill();
    }
    function drawTent(sx, gy, col) {
        ctx.fillStyle = col;
        ctx.fillRect(sx - 66 * u, gy - 74 * u, 5 * u, 76 * u);
        ctx.fillRect(sx + 61 * u, gy - 74 * u, 5 * u, 76 * u);
        rr(sx - 52 * u, gy - 36 * u, 104 * u, 7 * u, 2 * u); ctx.fill();
        ctx.fillRect(sx - 46 * u, gy - 30 * u, 4 * u, 31 * u); ctx.fillRect(sx + 42 * u, gy - 30 * u, 4 * u, 31 * u);
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        for (let i = 0; i < 6; i++) ctx.fillRect(sx - 44 * u + i * 16 * u, gy - 46 * u, 8 * u, 10 * u);
        ctx.fillStyle = rgba(COL.yellow);
        ctx.beginPath(); ctx.moveTo(sx - 80 * u, gy - 72 * u); ctx.lineTo(sx - 48 * u, gy - 100 * u); ctx.lineTo(sx + 48 * u, gy - 100 * u); ctx.lineTo(sx + 80 * u, gy - 72 * u); ctx.closePath(); ctx.fill();
        ctx.fillRect(sx - 80 * u, gy - 73 * u, 160 * u, 15 * u);
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 4; i++) {
            ctx.beginPath(); ctx.moveTo(sx - 48 * u + i * 32 * u, gy - 100 * u); ctx.lineTo(sx - 36 * u + i * 32 * u, gy - 100 * u);
            ctx.lineTo(sx - 52 * u + i * 40 * u + 8 * u, gy - 72 * u); ctx.lineTo(sx - 64 * u + i * 40 * u + 8 * u, gy - 72 * u); ctx.fill();
        }
        ctx.fillStyle = rgba(INK);
        setFont(800, 11 * u, 'expanded'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('RAVITO', sx, gy - 65 * u);
    }
    function drawArch(sx, gy, label, col) {
        const pw = 24 * u, h = 196 * u, span = 230 * u;
        const dark = rgba(mix(col, INK, 0.3));
        ctx.fillStyle = dark;
        rr(sx - span / 2 - pw / 2, gy - h, pw, h + 6 * u, pw / 2); ctx.fill();
        rr(sx + span / 2 - pw / 2, gy - h, pw, h + 6 * u, pw / 2); ctx.fill();
        ctx.fillStyle = rgba(col);
        rr(sx - span / 2 - pw / 2 - 4 * u, gy - h - 22 * u, span + pw + 8 * u, 48 * u, 24 * u); ctx.fill();
        ctx.fillStyle = '#fff';
        setFont(850, 21 * u, 'expanded'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, sx, gy - h + 2 * u);
    }
    function drawCrowd(X0, X1, gy, col, seed) {
        const f = 0.94;
        ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 5 * u;
        for (let i = 0; ; i++) {
            const X = X0 + i * 34 + hash(i, seed) * 14;
            if (X > X1) break;
            const sx = sxOf(X, f);
            if (sx < -30 || sx > W + 30) continue;
            const hgt = (36 + hash(i, seed + 1) * 14) * u;
            const by = gy + 8 * u;
            rr(sx - 8 * u, by - hgt + 9 * u, 16 * u, hgt, 7 * u); ctx.fill();
            circle(sx, by - hgt, 7 * u); ctx.fill();
            const near = Math.abs(sx - RX) < 300 * u;
            const up = near ? 1 : 0.15;
            const a = 0.35 + up * (0.3 + 0.25 * Math.sin(tt * 9 + i * 1.7));
            ctx.beginPath();
            ctx.moveTo(sx - 6 * u, by - hgt + 14 * u); ctx.lineTo(sx - 6 * u - Math.sin(a) * 18 * u, by - hgt + 14 * u - Math.cos(a) * 18 * u * up - 6 * u * (1 - up));
            ctx.moveTo(sx + 6 * u, by - hgt + 14 * u); ctx.lineTo(sx + 6 * u + Math.sin(a) * 18 * u, by - hgt + 14 * u - Math.cos(a) * 18 * u * up - 6 * u * (1 - up));
            ctx.stroke();
        }
    }
    // Parc à vélos de la transition T2 : une barre sur deux pieds, des vélos rangés.
    function drawRack(sx, gy, col) {
        ctx.fillStyle = col; ctx.strokeStyle = col;
        ctx.fillRect(sx - 122 * u, gy - 50 * u, 6 * u, 52 * u);
        ctx.fillRect(sx + 116 * u, gy - 50 * u, 6 * u, 52 * u);
        ctx.fillRect(sx - 126 * u, gy - 54 * u, 252 * u, 6 * u);
        ctx.lineWidth = 3 * u;
        for (let i = 0; i < 3; i++) {
            const bx = sx - 74 * u + i * 74 * u, R = 14 * u, wy = gy - R - 1 * u;
            ctx.beginPath(); ctx.arc(bx - 23 * u, wy, R, 0, TAU); ctx.stroke();
            ctx.beginPath(); ctx.arc(bx + 23 * u, wy, R, 0, TAU); ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(bx - 23 * u, wy); ctx.lineTo(bx - 2 * u, wy - 2 * u); ctx.lineTo(bx - 8 * u, gy - 47 * u); ctx.closePath();
            ctx.moveTo(bx - 2 * u, wy - 2 * u); ctx.lineTo(bx + 15 * u, gy - 44 * u); ctx.lineTo(bx - 8 * u, gy - 47 * u);
            ctx.moveTo(bx + 15 * u, gy - 44 * u); ctx.lineTo(bx + 23 * u, wy);
            ctx.moveTo(bx + 15 * u, gy - 44 * u); ctx.lineTo(bx + 19 * u, gy - 52 * u);
            ctx.stroke();
            ctx.fillRect(bx - 16 * u, gy - 51 * u, 14 * u, 4 * u);
        }
    }
    // « 1 km » : la flamme rouge du dernier kilomètre.
    function drawFlamme(sx, gy, col) {
        const h = 156 * u, span = 190 * u;
        ctx.fillStyle = col;
        ctx.fillRect(sx - span / 2 - 3 * u, gy - h, 6 * u, h + 4 * u);
        ctx.fillRect(sx + span / 2 - 3 * u, gy - h, 6 * u, h + 4 * u);
        ctx.fillRect(sx - span / 2, gy - h, span, 6 * u);
        const sway = Math.sin(tt * 2.4) * 5 * u;
        ctx.fillStyle = rgba(COL.red);
        ctx.beginPath();
        ctx.moveTo(sx - 48 * u, gy - h + 6 * u); ctx.lineTo(sx + 48 * u, gy - h + 6 * u); ctx.lineTo(sx + sway, gy - h + 70 * u);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; setFont(850, 13 * u, 'expanded');
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('1 KM', sx + sway * 0.25, gy - h + 24 * u);
    }
    function drawSmallFlag(sx, gy, label, col) {
        ctx.fillStyle = '#fff'; ctx.fillRect(sx - 1.5 * u, gy - 92 * u, 3 * u, 92 * u);
        ctx.fillStyle = rgba(col); rr(sx + 1.5 * u, gy - 92 * u, 42 * u, 26 * u, 2 * u); ctx.fill();
        ctx.fillStyle = '#fff'; setFont(850, 13 * u, 'expanded'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, sx + 22 * u, gy - 78 * u);
    }
    function satellite(x, y, a) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = rgba(COL.blue); ctx.fillRect(-32 * u, -5 * u, 20 * u, 10 * u); ctx.fillRect(12 * u, -5 * u, 20 * u, 10 * u);
        ctx.fillStyle = '#fff'; rr(-10 * u, -9 * u, 20 * u, 18 * u, 3 * u); ctx.fill();
        ctx.fillRect(-12 * u, -1 * u, 24 * u, 2 * u);
        ctx.restore();
    }

    /* ---------------- Une image ---------------- */
    function drawWorld(dt) {
        const sky = skyAt(cam);
        const far = mix(mix(sky.mid, sky.bot, 0.55), INK, 0.22);
        const midC = mix(far, INK, 0.45);
        const nearC = mix(far, INK, 0.66);
        const groundC = mix(far, INK, 0.84);
        const inkC = rgba(mix(far, INK, 0.95));
        const night = smooth(14200, 16900, cam);
        const glow = Math.max(night, (1 - smooth(500, 2800, cam)) * 0.75);
        const reflect = mix(sky.mid, COL.white, 0.25);
        const pal = { lit: rgba(mix(reflect, COL.warm, glow), 0.55 + 0.4 * glow), off: rgba(mix(reflect, nearC, 0.5 + 0.5 * glow), 0.5) };

        // Ciel
        const g = ctx.createLinearGradient(0, 0, 0, H * 0.78);
        g.addColorStop(0, rgba(sky.top)); g.addColorStop(0.55, rgba(sky.mid)); g.addColorStop(1, rgba(sky.bot));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

        // Étoiles
        const starA = Math.max(night, (1 - smooth(-200, 1600, cam)) * 0.6);
        if (starA > 0.01) {
            for (const s of stars) {
                const a = starA * (0.55 + 0.45 * Math.sin(tt * 2 + s.p));
                ctx.fillStyle = `rgba(255,255,255,${a})`;
                ctx.fillRect(((s.x * W * 1.2 - cam * 0.01 * u) % (W * 1.2) + W * 1.2) % (W * 1.2) - W * 0.1, s.y * H, s.r * u, s.r * u);
            }
        }

        // Soleil puis lune
        const q = clamp((cam - 400) / (13900 - 400), 0, 1);
        const elev = Math.sin(Math.PI * q);
        if (q > 0 && q < 1) {
            const sxS = W * (0.16 + 0.68 * q), syS = H * 0.62 - elev * H * 0.46;
            const sc = mix([255, 170, 110], [255, 246, 224], elev);
            const rg = ctx.createRadialGradient(sxS, syS, 0, sxS, syS, 190 * u);
            rg.addColorStop(0, rgba(sc, 0.55)); rg.addColorStop(1, rgba(sc, 0));
            ctx.fillStyle = rg; ctx.fillRect(sxS - 190 * u, syS - 190 * u, 380 * u, 380 * u);
            ctx.fillStyle = rgba(sc); circle(sxS, syS, 34 * u); ctx.fill();
        }
        if (night > 0.02) {
            const mx = W * 0.8, my = H * (0.42 - 0.24 * night);
            ctx.fillStyle = `rgba(255,248,230,${night})`; circle(mx, my, 26 * u); ctx.fill();
            ctx.fillStyle = rgba(sky.top, night); circle(mx + 11 * u, my - 6 * u, 23 * u); ctx.fill();
        }

        // Nuages
        const cloudC = mix(mix(sky.bot, COL.white, 0.55), sky.mid, night * 0.8);
        ctx.fillStyle = rgba(cloudC, 0.78 - night * 0.4);
        for (const c of clouds) {
            const sx = RX + (c.L - cam * 0.07) * u + ((tt * 5) % 4000) * u * 0.2;
            const r = 26 * u * c.s;
            if (sx < -200 * u || sx > W + 200 * u) continue;
            const y = H * c.y;
            circle(sx, y, r); ctx.fill();
            circle(sx + r * 1.1, y + r * 0.25, r * 0.8); ctx.fill();
            circle(sx - r * 1.05, y + r * 0.3, r * 0.7); ctx.fill();
            rr(sx - r * 1.7, y + r * 0.2, r * 3.6, r * 0.75, r * 0.37); ctx.fill();
        }

        // Satellites (CaniGPS)
        const gps = smooth(8300, 8800, cam) * (1 - smooth(9900, 10300, cam));
        const sats = [{ x: sxOf(9250, 0.12), y: H * 0.15 }, { x: sxOf(9750, 0.12), y: H * 0.23 }];
        if (gps > 0.01) sats.forEach((s, i) => satellite(s.x, s.y + Math.sin(tt + i) * 4 * u, 0.2 * Math.sin(tt * 0.6 + i)));

        // Montagnes, forêt, collines
        fillRidge(FAR, H * 0.6, far);
        const midBase = H * 0.665;
        fillRidge(MID, midBase, midC);
        pines(MID, midBase, midC, 21, 24, 26, 30);
        const nearBase = H * 0.725;
        const landmarks = [
            { X: 3950, f: drawUniversity, name: 'UNIVERSITÉ DE NANCY', dx: 0, dy: 112.5, mw: 214, fs: 10, c: COL.green },
            { X: 5150, f: drawTower, name: 'Crédit Mutuel CIC', dx: 0, dy: 46, mw: 130, fs: 12, c: COL.blue },
            { X: 6400, f: drawOffice, name: 'ActeCil', dx: 40, dy: 150, mw: 96, fs: 15, c: COL.red },
            { X: 8250, f: drawBoard, name: 'canicompet.com', dx: 0, dy: 184, mw: 180, fs: 13, c: COL.blue },
            { X: 7350, f: drawFlags },
            { X: 9150, f: drawLab, name: 'eurofins', dx: 0, dy: 20, mw: 160, fs: 15, c: COL.green },
            { X: 9850, f: drawAntenna, name: 'CaniGPS', dx: 0, dy: 30, mw: 96, fs: 13, c: COL.yellow },
            { X: 10850, f: drawGlass, name: 'TVH Consulting', dx: 0, dy: 42, mw: 136, fs: 13, c: COL.red }
        ];
        const nearCol = rgba(nearC);
        fillRidge(NEAR, nearBase, nearC);
        roundTrees(NEAR, nearBase, nearC, 120, (X) => landmarks.some((l) => Math.abs(l.X - X) < 300));
        for (const l of landmarks) {
            const sx = sxOf(l.X, NEAR.f);
            if (sx < -320 * u || sx > W + 320 * u) continue;
            const by = ridgeY(l.X * NEAR.f, nearBase, NEAR) + 6 * u;
            if (l.f === drawBoard) drawBoard(sx, by, nearCol, smooth(6500, 7700, cam));
            else if (l.f === drawFlags) drawFlags(sx, by, nearCol);
            else if (l.f === drawTower) drawTower(sx, by, nearCol, pal, glow);
            else l.f(sx, by, nearCol, pal);
            if (l.name) enseigne(l.name, sx + l.dx * u, by - l.dy * u, l.mw * u, l.fs * u, pal, l.c);
        }

        // Public
        const crowdC = rgba(mix(nearC, groundC, 0.55));
        drawCrowd(-760, 260, GB, crowdC, 40);
        drawCrowd(6850, 7500, GB, crowdC, 41);
        drawCrowd(FINISH - 1120, FINISH - 720, GB, crowdC, 43);
        drawCrowd(FINISH - 560, FINISH + 900, GB, crowdC, 42);

        // Lac (fond)
        const lx0 = sxOf(LAKE[0] - 160), lx1 = sxOf(LAKE[1] + 160);
        const waterC = mix(mix(sky.mid, sky.bot, 0.35), INK, 0.35);
        const waterPoly = () => {
            ctx.beginPath();
            const a = Math.max(-10, lx0), b = Math.min(W + 10, lx1);
            ctx.moveTo(a, waterY(screenToL(a, 1)));
            for (let sx = a; sx <= b; sx += 8) ctx.lineTo(sx, waterY(screenToL(sx, 1)));
            for (let sx = b; sx >= a; sx -= 8) { const X = screenToL(sx, 1); ctx.lineTo(sx, Math.max(waterY(X), groundY(X)) + 1); }
            ctx.closePath();
        };
        const lakeOn = lx1 > -10 && lx0 < W + 10;
        if (lakeOn) {
            ctx.fillStyle = rgba(waterC); waterPoly(); ctx.fill();
            ctx.strokeStyle = rgba(mix(sky.bot, COL.white, 0.4), 0.7); ctx.lineWidth = 2 * u;
            for (let i = 0; i < 6; i++) {
                const X = LAKE[0] + 60 + i * 140 + Math.sin(tt + i) * 10;
                const sx = sxOf(X);
                if (sx < -40 || sx > W + 40) continue;
                const y = waterY(X) + 10 * u + (i % 3) * 9 * u;
                ctx.beginPath(); ctx.moveTo(sx - 16 * u, y); ctx.lineTo(sx + 16 * u, y); ctx.stroke();
            }
        }

        // Sol
        ctx.fillStyle = rgba(groundC);
        ctx.beginPath(); ctx.moveTo(-4, H);
        for (let sx = -4; sx <= W + 10; sx += 8) ctx.lineTo(sx, groundY(screenToL(sx, 1)));
        ctx.lineTo(W + 10, H); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = rgba(mix(groundC, sky.bot, 0.32)); ctx.lineWidth = 2 * u;
        ctx.beginPath();
        for (let sx = -4; sx <= W + 10; sx += 8) {
            const X = screenToL(sx, 1), y = groundY(X);
            if (sx === -4) ctx.moveTo(sx, y); else ctx.lineTo(sx, y);
        }
        ctx.stroke();

        // Arches, ravito, transitions
        const archDef = [
            { X: START_ARCH, label: 'DÉPART', col: COL.blue },
            { X: 7050 + 330, label: 'CANICOMPET', col: COL.blue },
            { X: FINISH, label: 'ARRIVÉE', col: COL.red }
        ];
        for (const a of archDef) {
            const sx = sxOf(a.X);
            if (sx > -200 * u && sx < W + 200 * u) drawArch(sx, groundY(a.X), a.label, a.col);
        }
        const tentX = 2450 + 320, tsx = sxOf(tentX);
        if (tsx > -120 * u && tsx < W + 120 * u) drawTent(tsx, groundY(tentX), rgba(groundC));
        [[BIKE[0] - 40, 'T1'], [BIKE[1] - 20, 'T2']].forEach(([X, l]) => {
            const sx = sxOf(X);
            if (sx > -60 && sx < W + 60) drawSmallFlag(sx, groundY(X), l, COL.blue);
        });
        const rackX = BIKE[1] + 70, rsx = sxOf(rackX);
        if (rsx > -170 * u && rsx < W + 170 * u) drawRack(rsx, groundY(rackX), rgba(mix(groundC, sky.bot, 0.3)));
        const fsx = sxOf(LAST_KM);
        if (fsx > -160 * u && fsx < W + 160 * u) drawFlamme(fsx, groundY(LAST_KM), rgba(mix(groundC, sky.bot, 0.5)));

        // Poteaux des panneaux
        for (const s of signs) {
            if (!s.on) continue;
            const gy = groundY(s.x);
            ctx.fillStyle = rgba(groundC);
            rr(s.px - 4 * u, s.by - 6, 8 * u, gy - s.by + 10 * u, 2 * u); ctx.fill();
            mark(s.mark, s.color, s.px, gy - 34 * u, u * 0.95);
        }
        if (help.on) drawHelpBoard();

        drawParts(false);

        // Le coureur, son chien (et l'équipe, chez ActeCil). Le dessin vient du style choisi.
        const dir = facing;
        const gyR = groundY(cam);
        const cheer = smooth(FINISH + 10, FINISH + 110, cam) * clamp(1 - sBlend * 2.5, 0, 1);
        const base = { dir, t: tt, ready: 0, cheer: 0, lift: 0, variant: 0, U: u, s: sBlend, pal: { ink: inkC, sky, ground: groundC, night } };
        look.dogHead = null;

        // Le chien court avec Jonathan jusqu'au lac. Le triathlon (nage, vélo, course) se fait sans
        // lui : il attend sur la rive que Jonathan plonge, repart au trot vers le départ (1,6 fois
        // la vitesse de la caméra) et sort de l'écran ; on le retrouve à l'arrivée pour la fête.
        const dState = cam + DOG_GAP < SHORE ? 'run' : cam <= DIVE ? 'shore' : 'gone';
        if (dState === 'shore') {
            look.dogHead = draw(STYLE.dog, { ...base, x: sxOf(SHORE), gy: groundY(SHORE), ph: 0, s: 0, dir: 1 }).head;
        } else if (dState === 'gone') {
            const X = SHORE - (cam - DIVE) * 1.6, sx = sxOf(X);
            if (sx > -120 * u) draw(STYLE.dog, { ...base, x: sx, gy: groundY(X), ph: phase * 1.728, dir: -dir });
        }
        finishDog(dt);
        const dsx = sxOf(fin.x), finOn = dsx > -150 * u && dsx < W + 150 * u;
        const drawFinDog = () => {
            look.dogHead = draw(STYLE.dog, {
                ...base, x: dsx, gy: groundY(fin.x) - fin.back * 5 * u, lift: fin.hop * u, // saut : pattes repliées, ombre au sol
                ph: fin.ph, s: fin.s, dir: fin.dir, U: u * (1 - 0.06 * fin.back)
            }).head;
        };

        if (mode === 'swim') {
            const sw = draw(STYLE.swimmer, { ...base, x: RX, gy: waterY(cam) + 4 * u, ph: phase * 0.55 });
            if (!reduce && sBlend > 0.2 && Math.random() < sBlend * 0.5) spawn(2, cam + (sw.hand.x - RX) / u, waterY(cam), { speed: 70 * u, life: 0.5, r: 3, col: [255, 255, 255], g: 260 * u });
        } else if (mode === 'bike') {
            // Le vélo du triathlon : sans chien, donc sans antenne ni laisse.
            draw(STYLE.cyclist, { ...base, x: RX, gy: gyR, ph: phase * 0.8, antenna: false });
        } else {
            const team = smooth(5450, 5800, cam) * (1 - smooth(6750, 7050, cam));
            if (team > 0.001) {
                for (let i = 2; i >= 0; i--) {
                    const off = (78 + i * 64) * u + (1 - team) * 520 * u;
                    const tX = cam - dir * off / u;
                    draw(STYLE.runner, { ...base, x: RX - dir * off, gy: groundY(tX), ph: phase + 1.3 + i * 0.9, U: u * 0.86, variant: i + 1 });
                }
            }
            if (finOn && fin.back > 0) drawFinDog(); // derrière Jonathan
            const rn = draw(STYLE.runner, { ...base, x: RX, gy: gyR, ph: phase, ready, cheer, lift: cheer * Math.max(0, Math.sin(tt * 7)) * 9 * u });
            if (finOn && fin.back <= 0) drawFinDog(); // devant lui
            if (dState === 'run') {
                const dX = cam + dir * DOG_GAP;
                const dg = draw(STYLE.dog, { ...base, x: sxOf(dX), gy: groundY(dX), ph: phase * 1.08 + 0.4 });
                drawLeash(rn.waist, dg.harness, base);
                look.dogHead = dg.head;
            }
            if (!reduce && sBlend > 0.35 && Math.random() < sBlend * 0.6) {
                spawn(1, cam - dir * 6, gyR - 2 * u, { angle: dir > 0 ? -2.6 : -0.5, spread: 0.8, speed: 70 * u, life: 0.6, r: 5, col: mix(groundC, sky.bot, 0.45), g: 40 });
            }
        }

        // Lac (devant) : ce qui est sous l'eau est voilé.
        if (lakeOn) { ctx.fillStyle = rgba(waterC, 0.62); waterPoly(); ctx.fill(); }

        // Signal GPS : le chien est suivi par satellite.
        if (gps > 0.01 && look.dogHead) {
            const d = look.dogHead;
            ctx.setLineDash([4 * u, 7 * u]); ctx.lineDashOffset = -tt * 30;
            ctx.strokeStyle = `rgba(255,255,255,${0.55 * gps})`; ctx.lineWidth = 1.6 * u;
            sats.forEach((s) => { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(d.x, d.y - 30 * u); ctx.stroke(); });
            ctx.setLineDash([]);
            const py = d.y - 34 * u + Math.sin(tt * 4) * 3 * u;
            const pr = ((tt * 1.2) % 1);
            ctx.strokeStyle = `rgba(216,38,47,${(1 - pr) * gps})`; ctx.lineWidth = 2 * u;
            ctx.beginPath(); ctx.ellipse(d.x, d.y + 22 * u, 10 * u + pr * 30 * u, 3 * u + pr * 8 * u, 0, 0, TAU); ctx.stroke();
            ctx.fillStyle = rgba(COL.red, gps);
            ctx.beginPath(); ctx.arc(d.x, py - 10 * u, 9 * u, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(d.x, py + 6 * u); ctx.closePath(); ctx.fill();
            ctx.fillStyle = `rgba(255,255,255,${gps})`; circle(d.x, py - 10 * u, 3.4 * u); ctx.fill();
        }

        // Feu d'artifice à l'arrivée
        if (!reduce && cam > FINISH - 700 && Math.random() < dt * 3.2) {
            const fx = W * (0.3 + Math.random() * 0.65), fy = H * (0.12 + Math.random() * 0.28);
            const palette = [COL.red, COL.yellow, [120, 170, 255], COL.leash, COL.white, [90, 220, 150]];
            const c = palette[(Math.random() * palette.length) | 0];
            spawn(60, fx, fy, { spread: TAU, speed: 230 * u, life: 1.5, r: 2.8, col: c, g: 70 * u, screen: true, glow: true });
            spawn(14, fx, fy, { spread: TAU, speed: 90 * u, life: 0.9, r: 3.4, col: COL.white, g: 30 * u, screen: true, glow: true });
        }
        ctx.globalCompositeOperation = 'lighter';
        drawParts(true);
        ctx.globalCompositeOperation = 'source-over';
    }

    /* ---------------- Panneaux (DOM) ---------------- */
    function updateSigns(dt) {
        for (const s of signs) {
            const px = sxOf(s.x);
            const vis = px > -s.w * 0.95 && px < W + s.w * 0.95;
            // Hors de l'écran, le panneau n'est pas caché : il attend à sa place, le long du parcours.
            // Les moteurs de recherche (et les lecteurs d'écran) lisent ainsi tout le CV, sans que
            // rien ne change pour le visiteur.
            if (!s.shown) { s.shown = true; s.el.style.visibility = 'visible'; }
            if (!vis) {
                s.on = false; s.sc = 1; s.scV = 0; s.ang = 0; s.angV = 0;
                s.px = px; s.by = groundY(s.x) - 142 * u; s.left = px - s.w / 2;
                continue;
            }
            if (!s.on) { s.on = true; if (!reduce) { s.sc = 0; s.scV = 0; } }
            if (!reduce) {
                s.scV += ((1 - s.sc) * 170 - s.scV * 12) * dt;
                s.sc += s.scV * dt;
                s.angV += (-s.ang * 70 - s.angV * 5.5 + acc * u * 0.00045) * dt;
                s.ang = clamp(s.ang + s.angV * dt, -0.2, 0.2);
            }
            const gy = groundY(s.x);
            // Sur téléphone, le panneau est planté plus haut (poteau plus long) pour dégager le coureur.
            let by = gy - 142 * u - (W < 760 ? H * 0.09 : 0);
            const minBy = HUD_H + 10 + s.h;
            if (by < minBy) by = minBy;
            s.px = px; s.by = by;
            const lo = s.w / 2 + 12, hi = W - s.w / 2 - 12;
            let cx = px;
            if (lo < hi) {
                const c = clamp(px, lo, hi), d = px - c, mo = s.w * 0.3;
                cx = Math.abs(d) <= mo ? c : px - Math.sign(d) * mo;
            } else cx = W / 2;
            s.left = cx - s.w / 2;
        }
    }
    // Panneau d'aide : planté au sol à HELP_X ; la planche reste dans l'écran tant que son poteau y est.
    const help = { on: false, px: 0, gy: 0, left: 0, top: 0 };
    function updateHelp() {
        const px = sxOf(HELP_X), w = helpEl.offsetWidth, h = helpEl.offsetHeight;
        const vis = px > -w && px < W + w;
        if (!vis) {
            if (help.on) { help.on = false; helpEl.style.visibility = 'hidden'; setHelp(false); }
            return;
        }
        if (!help.on) { help.on = true; helpEl.style.visibility = 'visible'; }
        help.px = px; help.gy = groundY(HELP_X);
        let left = px - 22;                                   // poteau sous le début de la planche
        if (left > W - w - 8) left = Math.max(W - w - 8, px - w + 34);
        if (left < 8) left = Math.min(8, px - 14);
        help.left = left;
        help.top = help.gy - 74 * u - h;
        helpEl.style.transform = `translate3d(${help.left.toFixed(1)}px,${help.top.toFixed(1)}px,0)`;
    }
    // Planche en bois dessinée dans le paysage (derrière les personnages), à l'emplacement
    // de l'élément #helpSign, qui ne garde que le bouton d'aide, transparent et cliquable.
    function drawHelpBoard() {
        const x = help.left, y = help.top, w = helpEl.offsetWidth, h = helpEl.offsetHeight;
        ctx.fillStyle = '#5c3a20';
        rr(help.px - 4 * u, y + 10, 8 * u, help.gy - y - 4 * u, 2 * u); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + 6, y); ctx.lineTo(x + w - 18, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w - 18, y + h);
        ctx.lineTo(x + 6, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - 6); ctx.lineTo(x, y + 6); ctx.quadraticCurveTo(x, y, x + 6, y);
        ctx.closePath();
        ctx.fillStyle = '#8a5a36'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#5c3a20'; ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + 3, y + h - 7, w - 24, 4);
        // molette
        const wx = x + 17, wy = y + h / 2 - 16;
        ctx.lineWidth = 2; ctx.strokeStyle = '#fff8ec'; rr(wx, wy, 20, 32, 10); ctx.stroke();
        const k = (tt / 1.4) % 1, dy = Math.min(k / 0.7, 1) * 10;
        ctx.fillStyle = `rgba(255,248,236,${reduce ? 1 : 1 - Math.min(k / 0.7, 1)})`;
        rr(wx + 8, wy + 6 + (reduce ? 0 : dy), 4, 7, 2); ctx.fill();
        // texte, sur deux lignes ajustées à la place disponible
        const tx = wx + 32, room = x + w - 52 - tx;
        let fs = W < 760 ? 13 : 14;
        setFont(700, fs, 'normal');
        const l1 = 'Faites défiler pour', l2 = 'prendre le départ';
        const mw = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width);
        if (mw > room) { fs *= room / mw; setFont(700, fs, 'normal'); }
        ctx.fillStyle = '#fff8ec'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(l1, tx, y + h / 2 - fs * 0.62); ctx.fillText(l2, tx, y + h / 2 + fs * 0.62);
        // bouton « ? »
        const open = !helpPop.hidden, bx = x + w - 36, by = y + h / 2;
        ctx.fillStyle = open ? rgba(COL.yellow) : '#fff8ec'; circle(bx, by, 14); ctx.fill();
        setFont(850, 16, 'normal'); ctx.textAlign = 'center';
        ctx.fillStyle = open ? rgba(INK) : '#5c3a20'; ctx.fillText('?', bx, by + 1);
    }
    function setHelp(open) {
        helpBtn.setAttribute('aria-expanded', String(open));
        helpPop.hidden = !open;
    }
    helpBtn.addEventListener('click', (e) => { e.stopPropagation(); setHelp(helpPop.hidden); });
    document.addEventListener('click', (e) => { if (!helpPop.hidden && !helpEl.contains(e.target)) setHelp(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !helpPop.hidden) { setHelp(false); helpBtn.focus(); } });

    function applySigns() {
        for (const s of signs) {
            if (!s.shown) continue;
            const pivot = s.px - s.left;
            s.el.style.transform = `translate3d(${s.px.toFixed(1)}px,${s.by.toFixed(1)}px,0) rotate(${s.ang.toFixed(4)}rad) scale(${Math.max(0.001, s.sc).toFixed(4)}) translate(${(-pivot).toFixed(1)}px,${(-s.h).toFixed(1)}px)`;
        }
    }

    /* ---------------- HUD ---------------- */
    function updateHud() {
        let cur = null;
        for (const s of signs) if (s.x - 560 <= cam) cur = s;
        const label = cur ? cur.label : 'Départ';
        if (label !== currentLabel) {
            currentLabel = label;
            yearEl.textContent = label;
            yearEl.classList.remove('flip'); void yearEl.offsetWidth; yearEl.classList.add('flip');
            signs.forEach((s) => s.stop && s.stop.classList.toggle('is-here', s === cur));
            stopsEl.firstElementChild.classList.toggle('is-here', !cur);
        }
        const color = cur ? cur.color : 'blue';
        if (color !== currentColor) { currentColor = color; rootStyle.setProperty('--accent', `var(--${color})`); }
        const p = clamp(cam / END, 0, 1);
        doneRect.setAttribute('width', (p * 1000).toFixed(1));
        const w = stopsEl.clientWidth;
        dotEl.style.transform = `translate(${(p * w).toFixed(1)}px, ${(elevSvgY(cam) - 29).toFixed(1)}px)`;
        hero.style.transform = `translate3d(${(-Math.max(0, cam) * 0.5 * u).toFixed(1)}px,0,0)`;
        const ho = 1 - smooth(450, 950, cam);
        hero.style.opacity = ho.toFixed(3);
        hero.style.visibility = ho < 0.01 ? 'hidden' : 'visible';
    }

    /* ---------------- Boucle ---------------- */
    function frame(now) {
        const dt = clamp((now - last) / 1000, 0.001, 0.05);
        last = now;
        update(dt);
        window.requestAnimationFrame(frame);
    }
    function update(dt) {
        tt += dt;

        if (introRunning) {
            introT += dt;
            const k = smooth(0, 1.7, introT);
            introOff = -330 * (1 - k * (2 - k));
            ready = Math.max(0, 1 - introT * 3);
            if (introT > 1.7) { introRunning = false; introOff = 0; ready = 0; }
        }

        const target = camT + introOff;
        const k = reduce ? 1 : 1 - Math.pow(0.0012, dt);
        const prev = cam;
        cam += (target - cam) * k;
        if (Math.abs(target - cam) < 0.02) cam = target;
        const v = (cam - prev) / dt;
        acc = clamp((v - vel) / dt, -60000, 60000);
        vel = v;
        const spd = Math.abs(vel);
        const sp = clamp(spd / 620, 0, 1);
        sBlend += (sp - sBlend) * (1 - Math.pow(sp > sBlend ? 0.0005 : 0.03, dt));
        if (vel > 20) facing = 1; else if (vel < -20) facing = -1;
        phase += Math.min(spd / 135, 3.3) * TAU * dt;

        const m = modeAt(cam);
        if (m !== mode) {
            if (m === 'swim' || mode === 'swim') spawn(26, cam, waterY(cam), { spread: 1.6, speed: 170 * u, life: 0.8, r: 4, col: [255, 255, 255], g: 420 * u });
            else poof(cam, groundY(cam) - 40 * u);
            mode = m;
        }

        stepParts(dt);
        updateSigns(dt);
        updateHelp();
        drawWorld(dt);
        applySigns();
        updateHud();
    }

    /* ---------------- Lancement ---------------- */
    resize();
    const go = () => {
        STYLE = (window.GStyles && (window.GStyles[STYLE_NAME] || window.GStyles[DEFAULT_STYLE])) || null;
        if (!STYLE) return;
        resize();
        runCall();
        // Ancres des anciennes adresses (#parcours, #ia, #contact…) : on court directement jusqu'au panneau.
        const hs = location.hash && signs.find((x) => x.el.id && '#' + x.el.id === location.hash);
        if (hs) { startIntro(true); goTo(hs.el.id === 'contact' ? END : stopX(hs), true); }
        last = performance.now();
        window.requestAnimationFrame(frame);
    };
    const styleReady = new Promise((res) => {
        if (window.GStyles && window.GStyles[STYLE_NAME]) { res(); return; }
        const el = document.createElement('script');
        el.src = 'characters/' + STYLE_NAME + '.js?v=20261130k'; // version : évite un ancien fichier en cache
        el.onload = el.onerror = () => res();
        document.head.appendChild(el);
    });
    const fontsReady = document.fonts && document.fonts.load
        ? Promise.race([
            Promise.all([document.fonts.load('850 20px Archivo'), document.fonts.load('400 15px Archivo')]),
            new Promise((r) => setTimeout(r, 1500))
        ])
        : Promise.resolve();
    Promise.all([fontsReady.catch(() => {}), styleReady]).then(go, go);
})();
