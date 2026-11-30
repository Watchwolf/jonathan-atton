/* Piste G — style de personnages « cartoon-chien » : le cartoon (dessin animé Flash des
   années 2000) avec le chien du style « silhouette ».
   Contrat : voir current.js (window.GStyles[nom] = { runner, dog, cyclist, swimmer, leash }).

   Dessin : cernes sombres à épaisseur variable (fins côté lumière, épais en bas-arrière),
   aplats + une seule teinte d'ombre (cel shading) teintée par le ciel du moment, membres
   éloignés plus sombres, liseré de lune dès le crépuscule, visages expressifs.

   - Coureur, cycliste, nageur : ceux du cartoon (le « modèle » préféré), corrigés : balancier
     des bras reculé et coude moins modulé (le gant éloigné ne cache plus la bouche), tête qui
     rebondit d'environ 6 U par pas au lieu de 10, liseré aussi sur les cuisses, mollets et
     bras, casquette portée à l'envers comme sur la photo (visière sur la nuque, ouverture à
     sangle au-dessus du front). Pied d'appui planté (il recule à 135·U par cycle) à toute
     vitesse : en fin de défilement, les pieds rejoignent le repos par deux petits pas. Repos
     détendu (pieds écartés, talon arrière levé), saut de joie pointes tendues, talon plus haut
     au passage à pleine vitesse. Au ralenti, la fin du vol rase le sol (le coureur ne flotte
     pas quand le défilement s'arrête en pleine foulée) ; quand il repart, les jambes entrent
     dans la foulée en 0.15 s au lieu d'un saut. Les coéquipiers (dessinés à U × 0.86) ont leur
     propre longueur de foulée : leurs pieds restent plantés. Ressemblance (photo) : panneau
     noir sur tout le devant du maillot, dossard 142 sur la ceinture de canicross, barbe de
     trois jours foncée (favori, sous la pommette, moustache), casquette posée haut sur le front
     (le sourcil reste lisible), semelles claires ; le gant proche passe devant la laisse.
     Cycliste : pied à terre à l'arrêt, roues à 6 rayons qui se fondent en un voile barré d'arcs
     de vitesse quand elles tournent vite, antenne de caniVTT seulement si un chien tire le vélo
     (o.antenna). Nageur : bras en cinématique directe (clés d'angles : le coude ne change
     jamais de côté), retour aérien coude haut, la main passe vite sous le coude puis file
     devant au-dessus de la tête (le bras fait un « 7 », jamais un bâton levé).
   - Chien : squelette, proportions et galop du style « silhouette » (pointer maigre, longues
     pattes, poitrine profonde, ventre levretté, colonne qui se voûte puis s'étire, galop
     rotatoire à double suspension, pattes vraiment posées), redessiné en cartoon : une seule
     masse cernée pour le corps, le cou, la cuisse et le bras proches, pattes en moufle à
     semelle plate, tête de pointer noire à liste blanche, longues oreilles, langue, queue
     qui remue, harnais en X bleu clair avec l'anneau de retour où s'accroche la laisse.
     Améliorations du mouvement : la descente du corps (patte posée hors d'atteinte) est
     tabulée et lissée (le dos ne tremble plus à l'appui des antérieurs), les pattes quittent
     le sol et s'y posent à la vitesse du sol, sans racler ni glisser, à toute vitesse (en fin
     de course, chaque patte rejoint le repos par un petit pas) ; la hauteur des vols diminue
     avec la vitesse (au ralenti, le chien ne plane plus roulé en boule) ; en saut (lift), les
     pattes se replient sous le ventre. Tête un peu plus grosse, œil rond et sourcil relevé
     (l'air ravi), longues oreilles brun-noir qui se détachent du masque, suivent la tête avec
     un temps de retard et battent au vent au galop.
   - Laisse : orange, éclairée par le ciel comme le reste (elle ne brille pas la nuit).
   Traits de vitesse qui glissent en continu (aucun saut d'une image à l'autre).
   Les tracés fixes (têtes, casquette, chaussures, torse et leurs aplats déjà découpés, cernes
   en aplat) sont des Path2D construits une fois au chargement ; les contours du chien vivent
   dans des tampons réutilisés (aucune allocation par image hormis les points renvoyés). */
(() => {
    'use strict';

    const TAU = Math.PI * 2, PI = Math.PI;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, t) => a + (b - a) * t;
    const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const fract = (x) => x - Math.floor(x);

    /* =============================== Couleurs =============================== */
    const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const rgb = (r, g, b) => 'rgb(' + (r < 0 ? 0 : r > 255 ? 255 : r | 0) + ',' + (g < 0 ? 0 : g > 255 ? 255 : g | 0) + ',' + (b < 0 ? 0 : b > 255 ? 255 : b | 0) + ')';
    // Matières : [couleur éclairée, couleur d'ombre] sous une lumière neutre.
    const MAT = {};
    const defMat = (o) => { for (const k in o) MAT[k] = [hex(o[k][0]), hex(o[k][1])]; };
    defMat({
        skin: ['#f6caa6', '#d99878'], stub: ['#9a8584', '#7a6667'],   // barbe de trois jours foncée (gris-brun froid), comme sur la photo
        white: ['#fbfbf7', '#c2cde0'], eye: ['#ffffff', '#dfe6f2'],
        top: ['#2e65dd', '#1b3d9d'], panel: ['#272a35', '#15161d'], shorts: ['#2a62d6', '#183b96'],
        sock: ['#3474e8', '#1f4aa8'], shoe: ['#ff7b22', '#d24f1a'], sole: ['#f2ede2', '#bdb4a4'],
        glove: ['#272830', '#131319'], belt: ['#2f323d', '#1b1c24'],
        // coéquipiers
        skin2: ['#e3a983', '#bf7d5c'], skin3: ['#f8d3b8', '#dba68a'], skin4: ['#99603f', '#764429'],
        red: ['#e23a3f', '#a8222d'], cream: ['#f4efe4', '#c9c3bd'], black: ['#2b2c34', '#17171d'],
        yellow: ['#ffc21a', '#d8901a'], teal: ['#17a3a0', '#0e716f'], green: ['#25a35a', '#14703c'],
        lime: ['#bfe63a', '#86a82a'], grey: ['#6f7684', '#4b505c'], shoeW: ['#f3f4f6', '#b9c0cc'],
        shoeP: ['#ff5fa2', '#cc3b78'], shoeY: ['#ffd23a', '#d79e1c'], hairB: ['#5b3a24', '#3f2718'],
        hairA: ['#b4562a', '#86391b'], hairK: ['#23201f', '#121010'],
        // chien
        dogW: ['#fbfaf6', '#c4cddd'], dogB: ['#26262f', '#131318'], harness: ['#7ccdff', '#3e93d6'],
        dogE: ['#4d4148', '#2e262b'],   // oreilles : brun-noir plus clair que le masque, elles s'en détachent
        tongue: ['#ff7fa1', '#d9507a'], mouth: ['#6b1f33', '#4b1424'], nose: ['#1c1a22', '#0e0d12'],
        // vélo, nage
        frame: ['#ff7b22', '#c9471a'], tire: ['#2c2b33', '#1a191f'], metal: ['#d7dde6', '#8e98a8'],
        dark: ['#33343d', '#1d1e25'], suit: ['#24252e', '#121218'], suitB: ['#3f8ff0', '#2459b8'],
        lens: ['#ff9a3c', '#c8611f'],
        leash: ['#ff6a1a', '#c64812']   // laisse orange : éclairée par le ciel comme le reste (plus de néon la nuit)
    });

    // Une palette par ciel (clé quantifiée) ; les couleurs se calculent à la demande.
    const pals = new Map();
    function palette(pal) {
        const t = pal.sky.top, b = pal.sky.bot, n = clamp(pal.night || 0, 0, 1);
        const key = ((((t[0] >> 3) << 10) | ((t[1] >> 3) << 5) | (t[2] >> 3)) * 32768 + (((b[0] >> 3) << 10) | ((b[1] >> 3) << 5) | (b[2] >> 3))) * 64 + Math.round(n * 63);
        let P = pals.get(key);
        if (P) return P;
        if (pals.size > 24) pals.clear();
        // Lumière principale : blanc teinté par l'horizon le jour, lune bleutée la nuit.
        const kl = [lerp(1, b[0] / 255, 0.34), lerp(1, b[1] / 255, 0.34), lerp(1, b[2] / 255, 0.34)];
        const moon = [0.74, 0.8, 1];
        for (let i = 0; i < 3; i++) kl[i] = lerp(kl[i], moon[i], n);
        const am = Math.max(t[0], t[1], t[2], 1);
        P = { kl, amb: [t[0] / am, t[1] / am, t[2] / am], n, m: Object.create(null), rim: rgb(lerp(b[0], 255, 0.55), lerp(b[1], 255, 0.55), lerp(b[2], 255, 0.6)) };
        pals.set(key, P);
        return P;
    }
    // { l: éclairé, s: ombre, f: membre éloigné }
    function col(P, name) {
        const c = P.m[name];
        if (c !== undefined) return c;
        const src = MAT[name] || MAT.white, L = src[0], S = src[1], n = P.n;
        const dl = 1 - 0.2 * n, ds = 1 - 0.34 * n;
        const l = [0, 0, 0], s = [0, 0, 0];
        for (let i = 0; i < 3; i++) {
            l[i] = L[i] * lerp(1, P.kl[i], 0.62) * dl;
            s[i] = S[i] * lerp(1, P.amb[i], 0.3) * ds;
        }
        const o = {
            l: rgb(l[0], l[1], l[2]), s: rgb(s[0], s[1], s[2]),
            f: rgb(lerp(s[0], l[0], 0.42) * 0.95, lerp(s[1], l[1], 0.42) * 0.95, lerp(s[2], l[2], 0.42) * 0.97)
        };
        P.m[name] = o;
        return o;
    }

    /* =============================== Tracés =============================== */
    // Cerne : gélules grossies de W0 et décalées de (DX, DY) vers le bas-arrière,
    // donc trait fin côté lumière et épais côté ombre (unités U).
    const W0 = 1.55, DX = -0.2, DY = 0.57;
    // Pour les formes fixes (Shape) : cerne en aplat, contour gonflé de LWI/2 et décalé de
    // (DX2, DY2) vers le bas-arrière, préparé au chargement (voir inflate) ; LW : traits fins.
    const LW = 1.9, DX2 = -0.04, DY2 = 0.12, LWI = LW + 2 * Math.hypot(DX2, DY2);

    // Gélule effilée (deux cercles + tangentes) tracée en sens horaire :
    // plusieurs gélules dans un même chemin se remplissent en union (nonzero).
    function cap(ctx, ax, ay, ra, bx, by, rb) {
        const dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy);
        if (d <= Math.abs(ra - rb) + 1e-3) {
            const big = ra >= rb, x = big ? ax : bx, y = big ? ay : by, r = big ? ra : rb;
            ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); return;
        }
        const f = Math.atan2(dy, dx), al = Math.asin((ra - rb) / d);
        const n1 = f + PI / 2 - al, n2 = f - PI / 2 + al;
        ctx.moveTo(ax + Math.cos(n1) * ra, ay + Math.sin(n1) * ra);
        ctx.arc(ax, ay, ra, n1, n2 + TAU);
        ctx.arc(bx, by, rb, n2, n1);
        ctx.closePath();
    }
    // Ombre propre d'un segment : gélule fine collée au flanc « arrière » du membre.
    function capShade(ctx, ax, ay, ra, bx, by, rb, k) {
        const dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / d, ny = dx / d, m = 1 - k;
        cap(ctx, ax + nx * ra * m, ay + ny * ra * m, ra * k, bx + nx * rb * m, by + ny * rb * m, rb * k);
    }
    // Manchon : arrondi en A, coupé net en B (manche, short, chaussette).
    function band(ctx, ax, ay, ra, bx, by, rb) {
        const dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / d, ny = dx / d, f = Math.atan2(dy, dx);
        ctx.moveTo(ax + nx * ra, ay + ny * ra);
        ctx.arc(ax, ay, ra, f + PI / 2, f + 1.5 * PI);
        ctx.lineTo(bx - nx * rb, by - ny * rb);
        ctx.lineTo(bx + nx * rb, by + ny * rb);
        ctx.closePath();
    }
    function bandShade(ctx, ax, ay, ra, bx, by, rb, k) {
        const dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / d, ny = dx / d, m = 1 - k;
        band(ctx, ax + nx * ra * m, ay + ny * ra * m, ra * k, bx + nx * rb * m, by + ny * rb * m, rb * k);
    }
    function ell(ctx, x, y, rx, ry, rot) { ctx.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); }
    // Forme fixe cernée (Shape, voir plus bas), dans un repère local à l'échelle U : son cerne
    // préparé au chargement, puis son aplat.
    function inked(ctx, sh, fill, ink) { ctx.fillStyle = ink; ctx.fill(sh.ink); ctx.fillStyle = fill; ctx.fill(sh.path); }
    // Cinématique inverse à deux segments ; dir choisit le sens du pli.
    const IK = { x: 0, y: 0 };
    function ik(ax, ay, bx, by, l1, l2, dir) {
        const dx = bx - ax, dy = by - ay;
        const d = Math.min(Math.sqrt(dx * dx + dy * dy), l1 + l2 - 0.01) || 0.01;
        const ang = Math.atan2(dy, dx);
        const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
        IK.x = ax + Math.cos(ang + dir * A) * l1; IK.y = ay + Math.sin(ang + dir * A) * l1;
        return IK;
    }

    // Courbe périodique d'Hermite (tangentes de Catmull-Rom) sur des clés [q, v1, v2…].
    function track(keys) {
        const n = keys.length, dim = keys[0].length - 1;
        const q = new Float64Array(n), v = new Float64Array(n * dim), m = new Float64Array(n * dim);
        for (let i = 0; i < n; i++) { q[i] = keys[i][0]; for (let d = 0; d < dim; d++) v[i * dim + d] = keys[i][d + 1]; }
        for (let i = 0; i < n; i++) {
            const a = (i + n - 1) % n, b = (i + 1) % n;
            let dq = q[b] - q[a]; if (dq <= 0) dq += 1;
            for (let d = 0; d < dim; d++) m[i * dim + d] = (v[b * dim + d] - v[a * dim + d]) / dq;
        }
        return { n, dim, q, v, m };
    }
    function evalTrack(T, x, out) {
        x = fract(x);
        const n = T.n, dim = T.dim, q = T.q, v = T.v, m = T.m;
        let i = n - 1;
        for (let k = 0; k < n; k++) if (q[k] > x) { i = k - 1; break; }
        if (i < 0) i = n - 1;
        const j = (i + 1) % n;
        let h = q[j] - q[i]; if (h <= 0) h += 1;
        let t = x - q[i]; if (t < 0) t += 1;
        t /= h;
        const t2 = t * t, t3 = t2 * t;
        const h00 = 2 * t3 - 3 * t2 + 1, h10 = (t3 - 2 * t2 + t) * h, h01 = 3 * t2 - 2 * t3, h11 = (t3 - t2) * h;
        for (let d = 0; d < dim; d++) out[d] = h00 * v[i * dim + d] + h10 * m[i * dim + d] + h01 * v[j * dim + d] + h11 * m[j * dim + d];
        return out;
    }

    /* Formes découpées une fois au chargement : les aplats intérieurs (ombres, masques, barbe)
       sont coupés par le contour de leur forme ici, et non par un masque (clip) à chaque image.
       Contours [x0, y0, puis c1x, c1y, c2x, c2y, x, y par courbe de Bézier] échantillonnés en
       polygones ; Sutherland-Hodgman coupe un polygone quelconque par un polygone convexe. */
    function bezPoly(B, n) {
        const o = [B[0], B[1]];
        for (let i = 2; i < B.length; i += 6) {
            const x0 = B[i - 2], y0 = B[i - 1];
            for (let k = 1; k <= n; k++) {
                const t = k / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
                o.push(a * x0 + b * B[i] + c * B[i + 2] + d * B[i + 4], a * y0 + b * B[i + 1] + c * B[i + 3] + d * B[i + 5]);
            }
        }
        if (Math.abs(o[o.length - 2] - o[0]) + Math.abs(o[o.length - 1] - o[1]) < 1e-9) o.length -= 2; // contour fermé
        return o;
    }
    function ellPoly(cx, cy, rx, ry, rot) {
        const o = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0);
        for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; o.push(cx + x * c - y * s, cy + x * s + y * c); }
        return o;
    }
    function clipPoly(subj, clip) {
        let area = 0;
        for (let i = 0, n = clip.length; i < n; i += 2) { const j = (i + 2) % n; area += clip[i] * clip[j + 1] - clip[j] * clip[i + 1]; }
        const sg = area > 0 ? 1 : -1;
        let out = subj;
        for (let i = 0, n = clip.length; i < n && out.length; i += 2) {
            const ax = clip[i], ay = clip[i + 1], bx = clip[(i + 2) % n], by = clip[(i + 3) % n], inp = out;
            if (Math.abs(bx - ax) + Math.abs(by - ay) < 1e-9) continue;
            out = [];
            for (let k = 0, m = inp.length; k < m; k += 2) {
                const px = inp[k], py = inp[k + 1], qx = inp[(k + 2) % m], qy = inp[(k + 3) % m];
                const sp = sg * ((bx - ax) * (py - ay) - (by - ay) * (px - ax)), sq = sg * ((bx - ax) * (qy - ay) - (by - ay) * (qx - ax));
                if (sp >= 0) out.push(px, py);
                if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push(px + (qx - px) * t, py + (qy - py) * t); }
            }
        }
        return out;
    }
    // Un Path2D fait de plusieurs polygones (même sens de parcours : la règle nonzero les unit).
    function polysPath(list) {
        const p = new Path2D();
        for (const o of list) {
            if (o.length < 6) continue;
            p.moveTo(o[0], o[1]); for (let i = 2; i < o.length; i += 2) p.lineTo(o[i], o[i + 1]); p.closePath();
        }
        return p;
    }
    const polyPath = (o) => polysPath([o]);
    /* Cerne en aplat : contour gonflé de r et décalé de (ox, oy). Chaque sommet est poussé le long
       de la bissectrice des normales de ses deux arêtes (onglet limité à 2r) ; un petit disque
       arrondit les pointes aiguës et bouche les creux trop serrés (arête décalée retournée). Le
       remplir coûte moitié moins, à chaque image, que de tracer le contour au trait. */
    function inflate(polys, r, ox, oy) {
        const path = new Path2D();
        for (const o of polys) {
            const n = o.length / 2;
            if (n < 3) continue;
            let area = 0;
            for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += o[2 * i] * o[2 * j + 1] - o[2 * j] * o[2 * i + 1]; }
            const sg = area > 0 ? 1 : -1, Q = [], discs = [];
            for (let i = 0; i < n; i++) {
                const p = (i + n - 1) % n, q = (i + 1) % n;
                let ax = o[2 * i] - o[2 * p], ay = o[2 * i + 1] - o[2 * p + 1], bx = o[2 * q] - o[2 * i], by = o[2 * q + 1] - o[2 * i + 1];
                const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
                ax /= la; ay /= la; bx /= lb; by /= lb;
                const n1x = sg * ay, n1y = -sg * ax, n2x = sg * by, n2y = -sg * bx;
                let mx = n1x + n2x, my = n1y + n2y; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
                const ch = mx * n1x + my * n1y;
                Q.push(o[2 * i] + mx * r / Math.max(0.5, ch) + ox, o[2 * i + 1] + my * r / Math.max(0.5, ch) + oy);
                if (ch < 0.7 && (ax * by - ay * bx) * sg > 0) discs.push(o[2 * i], o[2 * i + 1]);
            }
            for (let i = 0; i < n; i++) {
                const j = (i + 1) % n;
                if ((o[2 * j] - o[2 * i]) * (Q[2 * j] - Q[2 * i]) + (o[2 * j + 1] - o[2 * i + 1]) * (Q[2 * j + 1] - Q[2 * i + 1]) < 0) discs.push(o[2 * i], o[2 * i + 1], o[2 * j], o[2 * j + 1]);
            }
            path.moveTo(Q[0], Q[1]); for (let i = 2; i < Q.length; i += 2) path.lineTo(Q[i], Q[i + 1]); path.closePath();
            for (let i = 0; i < discs.length; i += 2) {
                for (let k = 0; k < 10; k++) { const a = k / 10 * TAU * sg; path[k ? 'lineTo' : 'moveTo'](discs[i] + ox + Math.cos(a) * r, discs[i + 1] + oy + Math.sin(a) * r); }
                path.closePath();
            }
        }
        return path;
    }
    // Forme fixe : s'écrit comme un Path2D (moveTo, lineTo, bezierCurveTo, closePath) ; garde son
    // contour échantillonné (8 points par courbe) et en prépare le cerne à chaque fermeture.
    function Shape() { this.path = new Path2D(); this.polys = []; this.cur = null; this.x = 0; this.y = 0; this.ink = null; }
    Shape.prototype.moveTo = function (x, y) { this.path.moveTo(x, y); this.cur = [x, y]; this.polys.push(this.cur); this.x = x; this.y = y; };
    Shape.prototype.lineTo = function (x, y) { this.path.lineTo(x, y); this.cur.push(x, y); this.x = x; this.y = y; };
    Shape.prototype.bezierCurveTo = function (a, b, c, d, x, y) {
        this.path.bezierCurveTo(a, b, c, d, x, y);
        const x0 = this.x, y0 = this.y;
        for (let k = 1; k <= 8; k++) {
            const t = k / 8, u = 1 - t, A = u * u * u, B3 = 3 * u * u * t, C3 = 3 * u * t * t, D = t * t * t;
            this.cur.push(A * x0 + B3 * a + C3 * c + D * x, A * y0 + B3 * b + C3 * d + D * y);
        }
        this.x = x; this.y = y;
    };
    Shape.prototype.closePath = function () {
        this.path.closePath();
        const o = this.cur;
        if (Math.abs(o[o.length - 2] - o[0]) + Math.abs(o[o.length - 1] - o[1]) < 1e-9) o.length -= 2;
        this.ink = inflate(this.polys, LWI / 2, DX2, DY2);
    };
    // Forme à partir d'un tableau [x0, y0, puis c1x, c1y, c2x, c2y, x, y par courbe].
    function shapeB(B) {
        const sh = new Shape(); sh.moveTo(B[0], B[1]);
        for (let i = 2; i < B.length; i += 6) sh.bezierCurveTo(B[i], B[i + 1], B[i + 2], B[i + 3], B[i + 4], B[i + 5]);
        sh.closePath(); return sh;
    }

    /* =============================== Tête =============================== */
    // Repère de la tête : origine au centre du crâne, x vers l'avant, unités U.
    const HEAD_B = [-1.0, -9.7,
        4.4, -9.8, 8.3, -7.4, 8.8, -3.4,   9.0, -2.3, 9.1, -1.5, 9.5, -0.8,   10.6, 0.2, 12.4, 1.8, 11.7, 3.0,
        11.2, 3.8, 10.3, 3.7, 9.8, 4.0,   10.0, 4.6, 10.1, 5.1, 9.9, 5.6,   9.7, 6.1, 10.0, 6.5, 9.9, 7.1,
        9.9, 8.6, 8.7, 9.8, 6.5, 10.0,   3.6, 10.2, 0.9, 8.9, -1.3, 7.0,   -3.9, 6.4, -7.5, 5.0, -9.0, 1.2,
        -10.4, -2.6, -8.4, -8.1, -4.4, -9.4,   -3.3, -9.6, -2.2, -9.7, -1.0, -9.7];
    const HEAD = shapeB(HEAD_B), HPOLY = bezPoly(HEAD_B, 8);
    const inH = (clip) => polysPath([clipPoly(HPOLY, clip)]);
    // Ombre propre du crâne (nuque, dessous de la mâchoire), plus celle de la visière ou du casque.
    const H_SH = [ellPoly(-12.5, 6.5, 9.5, 12.5, -0.3), ellPoly(4, 15.8, 14, 6.2)];
    const H_SHADE = polysPath(H_SH.map((e) => clipPoly(HPOLY, e)));
    const H_SHADE_CAP = polysPath(H_SH.concat([ellPoly(-8.6, 0.2, 3.0, 1.6, 0.3)]).map((e) => clipPoly(HPOLY, e)));
    const H_SHADE_HELM = polysPath(H_SH.concat([ellPoly(9.8, -2.6, 3.6, 1.5, 0.12)]).map((e) => clipPoly(HPOLY, e)));
    // Barbe de trois jours et barbe pleine, déjà coupées par le crâne ; leur dessous plus sombre
    // (STUBS, BEARDS). La barbe de trois jours suit une lisière courbe : favori devant l'oreille
    // (rentré sous la casquette), sous la pommette, jusqu'au coin de la bouche, puis une moustache
    // au-dessus de la lèvre. Cette forme n'est pas convexe : elle est faite de bandes convexes
    // (chacune coupée par le crâne) qui se touchent et se remplissent ensemble.
    const STUB = polysPath([
        [-0.6, -3.6, 2.1, -3.6, 2.5, 0.6, 2.5, 13, -4, 13],      // favori, joue arrière
        [2.5, 0.6, 3.4, 2.7, 3.4, 13, 2.5, 13],                  // sous la pommette
        [3.4, 2.7, 4.9, 3.95, 4.9, 13, 3.4, 13],
        [4.9, 3.95, 6.4, 4.45, 6.4, 13, 4.9, 13],                // coin de la bouche
        [6.4, 4.45, 7.6, 4.15, 9.9, 3.75, 13, 3.75, 13, 13, 6.4, 13]   // moustache, menton
    ].map((c) => clipPoly(HPOLY, c)));
    const STUBS = inH(ellPoly(1.5, 13.6, 10, 5));
    const BEARD = inH([-2.6, 0.8, 10.6, 4.1, 13, 6, 13, 13, -5, 13]);
    const BEARDS = inH(ellPoly(1.5, 13.4, 10, 5));
    // Casquette blanche portée à l'envers, comme sur la photo : calotte, visière sur la nuque,
    // petite ouverture à sangle au-dessus du front. Elle est posée haut sur le front (comme sur la
    // photo) : une bande de front sépare son bord cerné du sourcil, qui reste lisible.
    const CAPD = new Shape();
    CAPD.moveTo(-9.9, -1.2);
    CAPD.bezierCurveTo(-10.6, -7.6, -5.6, -11.7, 0.6, -11.6);
    CAPD.bezierCurveTo(5.8, -11.5, 9.0, -9.7, 9.3, -6.5);
    CAPD.bezierCurveTo(5.0, -6.8, -2.6, -3.4, -9.9, -1.2);
    CAPD.closePath();
    const CAPS = new Path2D(); // ombre de la calotte (arrière)
    CAPS.moveTo(-9.9, -1.2);
    CAPS.bezierCurveTo(-10.6, -7.6, -5.6, -11.7, 0.6, -11.6);
    CAPS.bezierCurveTo(-4.2, -9.9, -6.6, -5.8, -6.0, -1.9);
    CAPS.closePath();
    const BRIM = new Shape();   // visière, sur la nuque
    BRIM.moveTo(-6.6, -3.0);
    BRIM.bezierCurveTo(-10.8, -3.4, -15.0, -2.4, -17.8, -0.2);
    BRIM.bezierCurveTo(-18.5, 0.3, -18.1, 1.2, -17.1, 1.0);
    BRIM.bezierCurveTo(-13.8, 0.4, -10.2, -0.6, -7.0, -0.8);
    BRIM.closePath();
    const CAPO = new Path2D();   // ouverture à sangle : on y voit le front
    CAPO.moveTo(5.4, -6.15);
    CAPO.bezierCurveTo(5.7, -8.5, 8.4, -8.9, 9.05, -6.52);
    CAPO.bezierCurveTo(7.8, -6.45, 6.6, -6.3, 5.4, -6.15);
    CAPO.closePath();
    // Cheveux des coéquipiers.
    const HAIR = new Shape();
    HAIR.moveTo(-9.6, 2.4);
    HAIR.bezierCurveTo(-11.2, -3.2, -8.6, -10.6, -0.6, -10.9);
    HAIR.bezierCurveTo(5.2, -11.0, 9.6, -8.2, 9.4, -3.6);
    HAIR.bezierCurveTo(8.0, -5.6, 5.2, -6.0, 3.0, -5.0);
    HAIR.bezierCurveTo(1.6, -4.4, 0.4, -2.2, -1.2, -1.6);
    HAIR.bezierCurveTo(-3.6, -0.8, -4.4, 1.8, -5.2, 3.6);
    HAIR.bezierCurveTo(-6.6, 3.8, -8.4, 3.6, -9.6, 2.4);
    HAIR.closePath();
    const CURLS = new Shape();
    CURLS.moveTo(-9.4, 2.2);
    CURLS.bezierCurveTo(-11.6, 0.6, -11.0, -3.0, -9.8, -4.0);
    CURLS.bezierCurveTo(-11.0, -6.8, -8.4, -9.6, -6.0, -9.4);
    CURLS.bezierCurveTo(-5.0, -11.6, -1.4, -12.0, 0.4, -10.6);
    CURLS.bezierCurveTo(2.4, -12.0, 6.2, -11.2, 6.6, -9.0);
    CURLS.bezierCurveTo(9.0, -8.6, 10.2, -6.2, 9.2, -4.4);
    CURLS.bezierCurveTo(7.2, -5.6, 4.4, -5.4, 2.6, -4.6);
    CURLS.bezierCurveTo(0.6, -3.6, -0.6, -2.0, -2.0, -1.4);
    CURLS.bezierCurveTo(-4.0, -0.4, -4.6, 2.0, -5.4, 3.4);
    CURLS.bezierCurveTo(-6.8, 3.6, -8.4, 3.4, -9.4, 2.2);
    CURLS.closePath();
    // Casque de vélo.
    const HELM = new Shape();
    HELM.moveTo(-10.6, 0.2);
    HELM.bezierCurveTo(-12.0, -6.6, -6.4, -12.6, 1.0, -12.6);
    HELM.bezierCurveTo(7.0, -12.6, 11.2, -8.8, 11.4, -4.2);
    HELM.lineTo(9.6, -3.2);
    HELM.bezierCurveTo(4.0, -3.0, -3.4, -2.4, -8.0, -0.6);
    HELM.closePath();
    const HELMS = new Path2D();
    HELMS.moveTo(-10.6, 0.2);
    HELMS.bezierCurveTo(-12.0, -6.6, -6.4, -12.6, 1.0, -12.6);
    HELMS.bezierCurveTo(-4.0, -10.6, -6.6, -6.0, -6.4, -1.4);
    HELMS.closePath();
    const HVIS = new Shape();
    HVIS.moveTo(8.6, -4.8);
    HVIS.bezierCurveTo(11.6, -5.4, 14.6, -4.6, 15.6, -3.0);
    HVIS.bezierCurveTo(14.0, -2.6, 11.4, -2.6, 9.2, -2.8);
    HVIS.closePath();
    const HELMI = new Path2D(); HELMI.addPath(HVIS.ink); HELMI.addPath(HELM.ink);   // cerne commun casque + visière
    // Bonnet de bain.
    const SCAP = new Shape();
    SCAP.moveTo(-9.8, 1.6);
    SCAP.bezierCurveTo(-11.2, -5.4, -6.0, -11.0, 0.4, -10.9);
    SCAP.bezierCurveTo(6.0, -10.8, 9.6, -7.2, 9.4, -2.6);
    SCAP.bezierCurveTo(4.6, -2.6, -3.0, -1.6, -9.8, 1.6);
    SCAP.closePath();

    // Visage : œil, sourcil, bouche (expressions), dans le repère de la tête.
    function face(ctx, f, P, ink, det, mouthOnly) {
        const ex = 5.7, ey = 0.3;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        // œil : amande blanche, grosse pupille, paupière supérieure épaisse
        if (mouthOnly) { /* lunettes de nage : ni œil ni sourcil */ }
        else if (f.happy > 0.5) {
            ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.moveTo(ex - 1.7, ey + 0.9); ctx.quadraticCurveTo(ex + 0.1, ey - 2.2, ex + 1.9, ey + 0.8); ctx.stroke();
        } else if (f.eye < 0.25) {
            ctx.strokeStyle = ink; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(ex - 1.8, ey + 0.4); ctx.quadraticCurveTo(ex, ey + 1.4, ex + 1.9, ey + 0.4); ctx.stroke();
        } else if (det === 0) {
            ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(ex + 0.5, ey + 0.2, 1.1, 1.7, 0, 0, TAU); ctx.fill();
        } else {
            const ry = 2.35 * f.eye, lid = Math.max(0, f.brow) * 0.55;
            ctx.fillStyle = col(P, 'eye').l; ctx.beginPath(); ctx.ellipse(ex, ey, 1.65, ry, -0.12, 0, TAU); ctx.fill();
            ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(ex + 0.62, ey + 0.35, 1.0, Math.min(1.45, ry * 0.68), 0, 0, TAU); ctx.fill();
            if (det > 1) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 0.95, ey - 0.35, 0.36, 0, TAU); ctx.fill(); }
            ctx.strokeStyle = ink; ctx.lineWidth = 0.55;
            ctx.beginPath(); ctx.ellipse(ex, ey, 1.65, ry, -0.12, 0, TAU); ctx.stroke();
            // paupière : un trait épais sur le haut, qui descend quand il se concentre
            ctx.lineWidth = 1.15;
            ctx.beginPath(); ctx.ellipse(ex, ey + lid, 1.75, ry, -0.12, PI * 1.08, PI * 1.98); ctx.stroke();
        }
        // sourcil (positif = froncé : l'avant descend), sous le bord de la casquette, pas collé à lui
        if (det > 0 && !mouthOnly) {
            const b = f.brow, by = ey - 3.25 - Math.max(0, -b) * 0.9 + Math.max(0, b) * 0.35;
            ctx.strokeStyle = ink; ctx.lineWidth = 1.45;
            ctx.beginPath(); ctx.moveTo(ex - 2.1, by + 0.1 - b * 0.15); ctx.quadraticCurveTo(ex + 0.2, by - 0.8 - b * 0.25, ex + 2.4, by + b * 1.15); ctx.stroke();
        }
        // bouche (vue de trois quarts : près de l'avant du visage)
        const sm = f.smile, op = f.open;
        const bx = 6.9, byy = 6.0 - sm * 1.05, fx = 9.55, fy = 5.95;
        if (op > 0.12) {
            const dy = 0.7 + op * 2.6, wide = sm > 0.6;
            ctx.fillStyle = ink;
            ctx.beginPath(); ctx.moveTo(bx - 0.3, byy - 0.2);
            ctx.quadraticCurveTo(8.3, wide ? 5.3 : 5.5, fx + 0.25, fy - 0.35);
            ctx.quadraticCurveTo(fx + 0.3, fy + dy * 0.95, 8.5, fy + dy + 0.2);
            ctx.quadraticCurveTo(bx - 0.1, fy + dy * 0.8, bx - 0.3, byy - 0.2); ctx.fill();
            if (det > 0) {
                ctx.fillStyle = col(P, 'mouth').l;
                ctx.beginPath(); ctx.moveTo(bx + 0.35, byy + 0.25);
                ctx.quadraticCurveTo(8.3, wide ? 5.85 : 6.0, fx - 0.35, fy + 0.15);
                ctx.quadraticCurveTo(fx - 0.35, fy + dy * 0.8, 8.45, fy + dy - 0.45);
                ctx.quadraticCurveTo(bx + 0.4, fy + dy * 0.66, bx + 0.35, byy + 0.25); ctx.fill();
                if (wide && op > 0.5) { // grand sourire : dents et langue
                    ctx.fillStyle = col(P, 'eye').l;
                    ctx.beginPath(); ctx.moveTo(bx + 0.4, byy + 0.3); ctx.quadraticCurveTo(8.3, 5.9, fx - 0.4, fy + 0.2); ctx.lineTo(fx - 0.5, fy + 0.9); ctx.quadraticCurveTo(8.3, 6.7, bx + 0.7, byy + 1.0); ctx.closePath(); ctx.fill();
                    ctx.fillStyle = col(P, 'tongue').s;
                    ctx.beginPath(); ctx.ellipse(8.3, fy + dy - 0.9, 1.25, 0.75, 0, 0, TAU); ctx.fill();
                }
            }
        } else {
            ctx.strokeStyle = ink; ctx.lineWidth = 1.1;
            ctx.beginPath(); ctx.moveTo(bx, byy); ctx.quadraticCurveTo(8.3, 6.6 + sm * 0.3, fx, fy); ctx.stroke();
            if (sm > 0.4 && det > 1) { ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(bx - 0.5, byy - 0.4); ctx.lineTo(bx + 0.1, byy + 0.3); ctx.stroke(); }
        }
    }

    // Tête complète : crâne, ombres, oreille, coiffe, visage.
    const HS = 1.07; // tête un peu plus grosse que nature (charme « dessin animé »)
    function drawHead(ctx, x, y, rot, U, P, ink, V, f, det, gear) {
        ctx.save();
        ctx.translate(x, y); ctx.rotate(rot); ctx.scale(U * HS, U * HS);
        const sk = col(P, V.skin);
        inked(ctx, HEAD, sk.l, ink);
        // ombres déjà coupées par le crâne (avec celle de la visière sur la nuque, ou du casque sur le front)
        ctx.fillStyle = sk.s; ctx.fill(gear === 'cap' ? H_SHADE_CAP : gear === 'helm' ? H_SHADE_HELM : H_SHADE);
        if (V.beard) { const h = col(P, V.hair); ctx.fillStyle = h.l; ctx.fill(BEARD); ctx.fillStyle = h.s; ctx.fill(BEARDS); }
        else if (V.stub && det > 0) { const b = col(P, 'stub'); ctx.fillStyle = b.l; ctx.fill(STUB); ctx.fillStyle = b.s; ctx.fill(STUBS); }
        // oreille
        ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(-2.0, 1.4, 2.65, 3.4, 0.18, 0, TAU); ctx.fill();
        ctx.fillStyle = sk.l; ctx.beginPath(); ctx.ellipse(-2.05, 1.3, 1.85, 2.6, 0.18, 0, TAU); ctx.fill();
        if (det > 0) {
            ctx.strokeStyle = sk.s; ctx.lineWidth = 0.9;
            ctx.beginPath(); ctx.arc(-1.9, 1.4, 1.1, -1.6, 1.6); ctx.stroke();
        }
        // coiffe
        if (gear === 'cap') {
            const w = col(P, 'white');
            inked(ctx, BRIM, w.l, ink);
            ctx.fillStyle = w.s; ctx.beginPath(); ctx.moveTo(-7.0, -0.8); ctx.bezierCurveTo(-10.2, -0.6, -13.8, 0.4, -17.1, 1.0); ctx.bezierCurveTo(-13.6, -0.5, -10.0, -1.5, -6.8, -1.8); ctx.closePath(); ctx.fill();
            inked(ctx, CAPD, w.l, ink);
            ctx.fillStyle = w.s; ctx.fill(CAPS);
            if (det > 0) { // le front sous l'arche de l'ouverture, la sangle la ferme en bas
                ctx.fillStyle = sk.l; ctx.fill(CAPO);
                ctx.strokeStyle = ink; ctx.lineWidth = 0.8; ctx.stroke(CAPO);
                ctx.strokeStyle = w.s; ctx.lineWidth = 0.9;
                ctx.beginPath(); ctx.moveTo(5.8, -6.6); ctx.lineTo(8.85, -6.95); ctx.stroke();
            }
            if (det > 1) {
                ctx.strokeStyle = w.s; ctx.lineWidth = 0.7;
                ctx.beginPath(); ctx.moveTo(1.0, -11.4); ctx.bezierCurveTo(-1.6, -9.2, -2.6, -6.2, -2.4, -2.7); ctx.stroke();   // couture
                ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(3.6, -9.5, 2.6, 0.9, -0.25, 0, TAU); ctx.fill();
                ctx.fillStyle = w.s; ctx.beginPath(); ctx.arc(0.7, -11.5, 0.8, 0, TAU); ctx.fill();                             // bouton
            }
        } else if (gear === 'helm') {
            const w = col(P, 'white'), b = col(P, 'top');
            ctx.fillStyle = ink; ctx.fill(HELMI);
            ctx.fillStyle = w.s; ctx.fill(HVIS.path); ctx.fillStyle = w.l; ctx.fill(HELM.path);
            ctx.fillStyle = w.s; ctx.fill(HELMS);
            ctx.fillStyle = b.l;
            ctx.beginPath(); ctx.moveTo(-6, -10.4); ctx.bezierCurveTo(-1, -12.9, 5, -12.4, 9.4, -8.6); ctx.lineTo(8.6, -7.2); ctx.bezierCurveTo(4.6, -10.6, -1, -11.0, -5.4, -9.0); ctx.closePath(); ctx.fill();
            if (det > 0) {
                ctx.fillStyle = ink;
                ctx.beginPath(); ctx.ellipse(-3.6, -6.6, 1.6, 0.8, -0.5, 0, TAU); ctx.ellipse(1.8, -7.6, 1.8, 0.8, -0.1, 0, TAU); ctx.ellipse(6.4, -6.4, 1.4, 0.75, 0.35, 0, TAU); ctx.fill();
            }
            ctx.strokeStyle = ink; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(-3.4, -1.8); ctx.lineTo(1.2, 5.2); ctx.lineTo(6.2, 7.6); ctx.stroke();
        } else if (gear === 'swim') {
            const w = col(P, 'white');
            inked(ctx, SCAP, w.l, ink);
            ctx.fillStyle = w.s; ctx.beginPath(); ctx.moveTo(-9.8, 1.6); ctx.bezierCurveTo(-11.2, -5.4, -6.0, -11.0, 0.4, -10.9); ctx.bezierCurveTo(-4.4, -9.0, -6.6, -4.4, -6.2, 0.2); ctx.closePath(); ctx.fill();
            ctx.fillStyle = col(P, 'top').l; ctx.beginPath(); ctx.moveTo(-4.5, -9.6); ctx.bezierCurveTo(-1.0, -11.2, 3.0, -11.0, 5.6, -9.4); ctx.lineTo(5.0, -8.2); ctx.bezierCurveTo(2.4, -9.6, -1.0, -9.8, -4.0, -8.4); ctx.closePath(); ctx.fill();
            // lunettes : sangle et verre orangé
            ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.moveTo(-9.6, 0.4); ctx.quadraticCurveTo(-2, -0.6, 4.4, -0.2); ctx.stroke();
            ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(6.4, 0.2, 2.6, 2.2, -0.1, 0, TAU); ctx.fill();
            ctx.fillStyle = col(P, 'lens').l; ctx.beginPath(); ctx.ellipse(6.6, 0.1, 1.8, 1.45, -0.1, 0, TAU); ctx.fill();
            if (det > 1) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(6.0, -0.4, 0.7, 0.45, -0.4, 0, TAU); ctx.fill(); }
        } else if (gear) {
            const h = col(P, V.hair), path = gear === 'curls' ? CURLS : HAIR;
            if (V.pony) {
                const sw = V._pony || 0;
                ctx.save(); ctx.translate(-7.6, -5.2); ctx.rotate(0.5 + sw);
                const r = LWI / 2;   // queue de cheval : gélule cernée (la même gélule, gonflée, en dessous)
                ctx.beginPath(); cap(ctx, DX2, DY2, 2.6 + r, -9.5 + DX2, 2.0 + DY2, 1.2 + r); ctx.fillStyle = ink; ctx.fill();
                ctx.beginPath(); cap(ctx, 0, 0, 2.6, -9.5, 2.0, 1.2); ctx.fillStyle = h.l; ctx.fill();
                ctx.restore();
            }
            inked(ctx, path, h.l, ink);
            if (det > 1) { ctx.fillStyle = h.s; ctx.beginPath(); ctx.ellipse(-6.5, -1.5, 2.8, 3.8, 0.3, 0, TAU); ctx.fill(); }
            if (V.band) {
                ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(-9.6, -3.6); ctx.bezierCurveTo(-2, -7.4, 5, -7.6, 9.6, -5.6); ctx.lineTo(9.4, -2.6); ctx.bezierCurveTo(5, -4.4, -2, -4.2, -9.4, -0.4); ctx.closePath(); ctx.fill();
                ctx.fillStyle = col(P, V.band).l; ctx.beginPath(); ctx.moveTo(-9.0, -3.4); ctx.bezierCurveTo(-2, -6.7, 5, -6.9, 9.1, -5.1); ctx.lineTo(9.0, -3.3); ctx.bezierCurveTo(5, -4.9, -2, -4.8, -8.9, -1.3); ctx.closePath(); ctx.fill();
            }
        }
        if (f) face(ctx, f, P, ink, det, gear === 'swim');   // sous les lunettes : seulement la bouche qui respire
        ctx.restore();
    }

    /* =============================== Coureur =============================== */
    const TH = 28, SH = 27, UA = 19, FA = 17.5, LREACH = TH + SH - 0.4;
    // Appui : 30 % du cycle ; le pied posé recule avec le sol, de 135 U par cycle pour Jonathan
    // (les coéquipiers ont leur propre foulée, voir GAITS).
    const SIG = 0.3, STRIDE = 135, XC = 14.5, PIV = 12.2, AH = 5.6, HR0 = 0.12, BMAX = 0.82;
    function tiptoe(px, b, out) { // semelle avant posée en px, talon levé de b
        const c = Math.cos(b), s = Math.sin(b);
        out[0] = px - PIV * c + AH * s; out[1] = PIV * s + AH * c; out[2] = -b;
        return out;
    }
    // Profondeur sous la cheville du point le plus bas de la chaussure cernée, selon l'angle du pied a
    // (a < 0 : talon levé, pointe en bas) : tabulée au chargement sur le contour de SHOE (voir LOT).
    const LOA0 = -2.4, LOAS = 0.05, LOT = new Float64Array(65);
    function lowT(a) { const f = clamp((a - LOA0) / LOAS, 0, LOT.length - 1.0001), i = f | 0; return LOT[i] + (LOT[i + 1] - LOT[i]) * (f - i); }
    // Démarche du coureur en cours (réglée par runnerPose) : longueur de foulée, pied à l'impulsion,
    // trajectoires de la cheville (x devant la hanche, hauteur au-dessus du sol, angle du pied).
    let GT = null;
    // Pied d'appui : la semelle avant reste plantée pendant que le talon se lève ; au talon le plus
    // haut, la cheville remonte juste de quoi garder la pointe cernée au ras du sol (elle s'y
    // enfonçait d'un tiers d'unité).
    function stance(q, out) {
        const b = BMAX * smooth(HR0, SIG, q);
        tiptoe(XC + PIV - GT.stride * q, b, out);
        out[1] = Math.max(out[1], lowT(-b));
        return out;
    }
    function ankTrack(k55, k66) {
        const k = [];
        for (const q of [0, 0.1, 0.2, SIG]) { const a = stance(q, [0, 0, 0]); k.push([q, a[0], a[1], a[2]]); }
        k.push([0.42, -27.5, 21.5, -1.45], k55, k66, [0.76, 12, 21.5, -0.82], [0.87, 25, 14.2, 0.0], [0.95, 18.8, 9.4, 0.1]);
        return track(k);
    }
    function gait(stride) {
        GT = { stride, TOE: null, ANK: null, ANK_HI: null };
        GT.TOE = stance(SIG, [0, 0, 0]);
        GT.ANK = ankTrack([0.55, -23.5, 30, -1.95], [0.66, -6, 27.5, -1.5]);
        // ANK_HI : à pleine vitesse, le talon remonte plus haut vers la fesse au passage (38 U).
        GT.ANK_HI = ankTrack([0.55, -22, 38, -2.0], [0.66, -7, 33, -1.55]);
        return GT;
    }
    // Hanche sur un pas (clé haute 60.4 au lieu de 62.2 : la tête monte et descend d'environ 6 U par pas, pas 10).
    const HIP = track([[0, 56.8], [0.3, 56.5], [0.62, 60.0], [0.82, 60.4]]);

    /* Pied à la phase q. En vol, k = amp · (réduction de fin de vol) rapproche la trajectoire d'une
       trajectoire rasante : même avancée, angle du pied qui passe d'un trait de l'impulsion (pointe en
       bas) au poser (à plat), semelle à 0.6 U au plus du sol. La garde au sol se mesure au point le
       plus bas de la chaussure (lowT) : en réduisant les hauteurs, le pied ne traverse jamais le sol.
       land < 1 (petite vitesse) baisse surtout la fin du vol : le pied qui va se poser rase le sol avant
       d'atterrir, si bien qu'un pied au moins reste près du sol pendant la suspension (pas de coureur
       qui flotte quand le défilement s'arrête en plein vol). */
    const _hi = [0, 0, 0];
    function runLeg(q, amp, out, hi, land) {
        q = fract(q);
        if (q < SIG) return stance(q, out);
        evalTrack(GT.ANK, q, out);
        if (hi > 0.001) { evalTrack(GT.ANK_HI, q, _hi); out[0] = lerp(out[0], _hi[0], hi); out[1] = lerp(out[1], _hi[1], hi); out[2] = lerp(out[2], _hi[2], hi); }
        const u = (q - SIG) / (1 - SIG), k = land < 1 ? amp * (1 - (1 - land) * smooth(0.4, 0.7, u)) : amp;
        if (k < 0.999) {
            const ba = GT.TOE[2] * (1 - u), a = ba + (out[2] - ba) * k;
            const c0 = 0.6 * Math.sin(PI * u), cf = out[1] - lowT(out[2]);
            out[1] = lowT(a) + c0 + (cf - c0) * k; out[2] = a;
        }
        return out;
    }
    /* Montée limitée dans le temps d'un facteur d'engagement des jambes (0 = repos, 1 = foulée) : quand
       le défilement repart d'un coup, s franchit la zone des petits pas en une ou deux images ; les
       jambes passent alors du repos à la foulée en 0.15 s environ au lieu d'un saut. La descente n'est
       pas limitée (les petits pas de fin de course suivent s). Un état par personnage, sur le temps t
       du jeu : plusieurs dessins au même instant (planche de contact) ne sont pas limités, un saut de
       temps (retour en arrière, pause) remet l'état à zéro. */
    function rateUp(st, w, t) {
        const dt = t - st.t;
        if (dt === 0) return w;
        if (dt > 0 && dt < 0.1) w = Math.min(w, st.w + dt / 0.15);
        st.t = t; st.w = w;
        return w;
    }
    const RWF = [{ t: -1e9, w: 1 }, { t: -1e9, w: 1 }, { t: -1e9, w: 1 }, { t: -1e9, w: 1 }];

    const PO = { H: 0, lean: 0, sq: 0, f1x: 0, f1y: 0, f1a: 0, f2x: 0, f2y: 0, f2a: 0, a1: 0, e1: 0, a2: 0, e2: 0, tilt: 0, brow: 0, eye: 1, happy: 0, smile: 0, open: 0, q: 0, amp: 0, w: 0, hi: 0 };
    const _a = [0, 0, 0], _b = [0, 0, 0], _h = [0], _set = tiptoe(-21, 0.72, [0, 0, 0]);
    // Repos détendu : pieds à 16 U l'un de l'autre, talon arrière à peine levé (genoux souples).
    const IDLE1 = [7, AH, 0], IDLE2 = tiptoe(-8.4 + PIV, 0.14, [0, 0, 0]), IDLE_H = 58.9;
    /* Pied i en train de rejoindre sa place de repos (k : 0 = foulée, 1 = repos) : il se lève et se
       pose (arc), il ne glisse pas sur le sol. */
    function settle(g, r, k, out) {
        const e = k * k * (3 - 2 * k), lift = Math.min(7, 0.3 * Math.abs(g[0] - r[0]) + 0.8) * Math.sin(PI * k);
        out[0] = lerp(g[0], r[0], e); out[1] = lerp(g[1], r[1], e) + lift; out[2] = lerp(g[2], r[2], e);
    }
    const _r1 = [0, 0, 0], _r2 = [0, 0, 0];
    // lift : saut de joie en U ; v : variante (les clignements des coéquipiers ne tombent pas ensemble).
    function runnerPose(ph, s, ready, cheer, t, lift, v) {
        const p = PO, br = Math.sin(t * 2.4);
        // repos
        let H = IDLE_H + br * 0.2, lean = 0.025 + br * 0.012, sq = -br * 0.008, tilt = -0.02;
        let f1x = IDLE1[0], f1y = IDLE1[1], f1a = IDLE1[2], f2x = IDLE2[0], f2y = IDLE2[1], f2a = IDLE2[2];
        let a1 = 0.41 + br * 0.02, e1 = 0.72, a2 = 0.15 - br * 0.02, e2 = 0.58;
        let brow = 0, smile = 0.7, open = 0, happy = 0;
        const blink = fract(t / 3.7 + 0.3 + (v || 0) * 0.27) < 0.035 ? 0 : 1;
        /* Le corps passe du repos à la course sur s ∈ [0, 0.32] ; les pieds, eux, gardent la foulée
           complète dès s = 0.12 : le pied d'appui recule toujours exactement avec le sol (aucune
           glissade en petite foulée). Sous 0.12 (fin de défilement), le pied arrière puis l'autre
           viennent se poser à leur place de repos, chacun par un petit pas. Sous s = 0.36, la fin du
           vol rase le sol (land, voir runLeg). */
        GT = GAITS[v | 0] || GAITS[0];
        const w = smooth(0, 0.32, s), q1 = ph / TAU, amp = lerp(0.42, 1, s), hi = smooth(0.6, 1, s), land = smooth(0.28, 0.36, s);
        const wf = rateUp(RWF[v | 0] || RWF[0], smooth(0, 0.12, s), t);
        p.q = q1; p.amp = amp; p.w = w; p.hi = hi;
        if (wf > 0) {
            runLeg(q1, amp, _a, hi, land); runLeg(q1 + 0.5, amp, _b, hi, land);
            if (wf < 1) {
                const d1 = smooth(-10, 10, _a[0] - _b[0]), m = 2 * (1 - wf);   // le pied le plus en arrière part le premier
                _r1[0] = f1x; _r1[1] = f1y; _r1[2] = f1a; _r2[0] = f2x; _r2[1] = f2y; _r2[2] = f2a;
                settle(_a, _r1, clamp(m - d1, 0, 1), _a); settle(_b, _r2, clamp(m - 1 + d1, 0, 1), _b);
            }
            f1x = _a[0]; f1y = _a[1]; f1a = _a[2]; f2x = _b[0]; f2y = _b[1]; f2a = _b[2];
        }
        if (w > 0) {
            const r = fract(q1 * 2);
            evalTrack(HIP, r, _h);
            const ar = lerp(0.45, 1, s);
            const A1 = -0.98 * ar * Math.cos(TAU * (q1 - 0.93));
            const eb = lerp(1.2, 1.5, s);
            // coude moins modulé (0.22) : le gant culmine entre le menton et la poitrine
            const E1 = eb + 0.22 * s * Math.cos(TAU * (q1 - 0.43)), E2 = eb - 0.22 * s * Math.cos(TAU * (q1 - 0.43));
            const L = lerp(0.1, 0.2, s) + 0.02 * s * Math.sin(TAU * 2 * q1);
            H = lerp(H, 58 + (_h[0] - 58) * amp, w);
            lean = lerp(lean, L, w);
            sq = lerp(sq, 0.05 * amp * s * (1 - 0.5 * s) * Math.cos(TAU * (r - 0.3)), w);
            // balancier des bras décalé vers l'arrière : le gant éloigné ne monte plus devant la bouche
            a1 = lerp(a1, A1 - 0.15 * ar, w); e1 = lerp(e1, E1, w); a2 = lerp(a2, -A1 - 0.15 * ar, w); e2 = lerp(e2, E2, w);
            tilt = lerp(tilt, -L * 0.72 + 0.03 * s * Math.sin(TAU * 2 * q1), w);
            brow = lerp(brow, 0.45 * s, w); smile = lerp(smile, lerp(0.6, 0.1, s), w);
            open = lerp(open, s * (0.42 + 0.2 * Math.sin(TAU * 2 * q1 + 1)), w);
        }
        if (ready > 0) { // « à vos marques » : fléchi, pied arrière sur la pointe
            const k = ready;
            H = lerp(H, 47.5, k); lean = lerp(lean, 0.62, k); sq = lerp(sq, 0.025, k); tilt = lerp(tilt, -0.55, k);
            f1x = lerp(f1x, 13, k); f1y = lerp(f1y, AH, k); f1a = lerp(f1a, 0, k);
            f2x = lerp(f2x, _set[0], k); f2y = lerp(f2y, _set[1], k); f2a = lerp(f2a, _set[2], k);
            a1 = lerp(a1, -0.75, k); e1 = lerp(e1, 1.2, k); a2 = lerp(a2, 0.85, k); e2 = lerp(e2, 1.4, k);
            brow = lerp(brow, 0.7, k); smile = lerp(smile, 0.3, k); open = lerp(open, 0, k);
        }
        if (cheer > 0) { // bras levés, joie ; en l'air (lift), pointes de pied tendues et genoux un peu fléchis
            const k = cheer, wv = Math.sin(t * 7) * 0.16, air = smooth(0.5, 6, lift || 0);
            H = lerp(H, 59.6, k); lean = lerp(lean, -0.1, k); sq = lerp(sq, -0.035, k); tilt = lerp(tilt, -0.28, k);
            f1x = lerp(f1x, 4 + 1.5 * air, k); f1y = lerp(f1y, AH + 2.5 * air, k); f1a = lerp(f1a, -0.45 * air, k);
            f2x = lerp(f2x, -5.5 - 1.5 * air, k); f2y = lerp(f2y, AH + 3.5 * air, k); f2a = lerp(f2a, -0.55 * air, k);
            a1 = lerp(a1, 3.62 + wv, k); e1 = lerp(e1, -0.2, k); a2 = lerp(a2, 2.42 - wv, k); e2 = lerp(e2, 0.25, k);
            brow = lerp(brow, -0.5, k); smile = lerp(smile, 1, k); open = lerp(open, 1, k); happy = k;
        }
        // Un pied posé doit rester atteignable : la hanche descend si besoin.
        if (f1y < 14 && Math.abs(f1x) < LREACH) H = Math.min(H, f1y + Math.sqrt(LREACH * LREACH - f1x * f1x));
        if (f2y < 14 && Math.abs(f2x) < LREACH) H = Math.min(H, f2y + Math.sqrt(LREACH * LREACH - f2x * f2x));
        p.H = H; p.lean = lean; p.sq = sq; p.tilt = tilt;
        p.f1x = f1x; p.f1y = f1y; p.f1a = f1a; p.f2x = f2x; p.f2y = f2y; p.f2a = f2a;
        p.a1 = a1; p.e1 = e1; p.a2 = a2; p.e2 = e2;
        p.brow = brow; p.smile = smile; p.open = open; p.happy = happy; p.eye = happy > 0.5 ? 1 : blink;
        return p;
    }

    // Torse (repère : origine à la hanche, y vers le bas le long du dos).
    const TORSO_B = [-1.5, 6.6,
        3.4, 6.9, 7.3, 4.6, 7.1, 0.4,   6.9, -4.0, 6.4, -9.0, 6.9, -14.0,   7.4, -19.0, 9.1, -23.0, 8.7, -27.4,
        8.4, -31.0, 6.6, -34.0, 3.6, -35.4,   1.2, -36.8, -2.6, -37.0, -4.9, -35.6,   -7.5, -34.0, -8.3, -30.0, -8.0, -26.0,
        -7.7, -21.0, -6.2, -15.5, -6.0, -10.5,   -5.9, -7.0, -8.7, -4.0, -8.5, 0.0,   -8.3, 3.9, -5.5, 6.3, -1.5, 6.6];
    // Panneau du maillot (devant), sous l'empiècement des épaules : bande étroite pour les
    // coéquipiers ; pour Jonathan, panneau noir sur tout le devant du torse, comme sur la photo
    // (il reste du bleu aux épaules, aux manches et en bande le long du dos).
    const PANEL_B = [-2.2, -28.2,  0.6, -30.8, 4.8, -32.0, 9.6, -29.0,  9.8, -10.5, 9.9, 0.0, 10, 8,
        4.0, 8, 1.0, 8, -2.9, 8,  -3.0, -6.0, -3.1, -18.0, -2.2, -28.2];
    const PANEL_J = [-4.4, -28.0,  -1.0, -31.0, 4.8, -32.0, 9.6, -29.0,  9.8, -10.5, 9.9, 0.0, 10, 8,
        4.0, 8, 1.0, 8, -5.0, 8,  -5.2, -6.0, -5.4, -18.0, -4.4, -28.0];
    const TORSO = shapeB(TORSO_B);
    /* Les aplats du torse (panneau, ombre du dos, short, ceinture, dossard) ne bougent pas dans
       son repère : on les découpe une fois au chargement par le contour du torse. À chaque image,
       plus de masque (clip) : de simples remplissages. */
    const TPOLY = bezPoly(TORSO_B, 8);
    const inT = (clip) => polyPath(clipPoly(TPOLY, clip));
    const rectP = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
    const T_PANEL = inT(bezPoly(PANEL_B, 8)), T_PANELJ = inT(bezPoly(PANEL_J, 8));
    const T_SHADE = inT(ellPoly(-16.8, -17, 11.6, 26));
    const T_SHORTS = inT(rectP(-10, -3.6, 20, 12)), T_SHORTSH = inT(ellPoly(-12.4, 3, 7.5, 9));
    const T_BELT0 = inT([-10, -9.8, 10, -7.4, 10, -1.8, -10, -1.8]), T_BELT1 = inT([-10, -9.0, 10, -6.7, 10, -2.6, -10, -2.6]);
    const T_BELT2 = inT([-10, -6.6, 10, -5.0, 10, -4.1, -10, -5.6]);
    // Dossard accroché à la ceinture de canicross, à la taille (comme sur la photo), pas sur le maillot.
    const BIBDY = 4.4;
    const T_BIB0 = inT(rectP(-1.0, -18.3 + BIBDY, 9, 9.3)), T_BIB1 = inT(rectP(-0.4, -17.7 + BIBDY, 9, 8.1)), T_BIB2 = inT(rectP(-0.4, -17.7 + BIBDY, 9, 1.3));
    const T_HEM = clipPoly(TPOLY, rectP(-10, -3.7, 20, 0.2));   // bord du short (sans ceinture) : de xl à xr
    let T_XL = 1e9, T_XR = -1e9;
    for (let i = 0; i < T_HEM.length; i += 2) { T_XL = Math.min(T_XL, T_HEM[i]); T_XR = Math.max(T_XR, T_HEM[i]); }
    // Dossard 142 (chiffres tracés, pas de police).
    let MIR = 1; // sens du personnage en cours : les chiffres restent lisibles de dos au miroir
    function bib(ctx, P, ink, det) {
        ctx.fillStyle = ink; ctx.fill(T_BIB0);
        ctx.fillStyle = col(P, 'white').l; ctx.fill(T_BIB1);
        ctx.fillStyle = col(P, 'red').l; ctx.fill(T_BIB2);
        if (det > 0) {
            ctx.save(); ctx.translate(0, BIBDY);
            if (MIR < 0) { ctx.translate(6.9, 0); ctx.scale(-1, 1); }
            ctx.strokeStyle = ink; ctx.lineWidth = 0.78; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(0.5, -14.2); ctx.lineTo(1.1, -14.8); ctx.lineTo(1.1, -10.7);                // 1
            ctx.moveTo(3.1, -14.8); ctx.lineTo(1.9, -12.2); ctx.lineTo(3.9, -12.2);                // 4
            ctx.moveTo(3.4, -13.4); ctx.lineTo(3.4, -10.7);
            ctx.moveTo(4.5, -14.1); ctx.quadraticCurveTo(4.9, -15.0, 5.7, -14.8);                  // 2
            ctx.quadraticCurveTo(6.6, -14.3, 5.9, -13.1); ctx.lineTo(4.5, -10.7); ctx.lineTo(6.4, -10.7);
            ctx.stroke();
            ctx.restore();
        }
    }
    // Torse dans son repère (déjà tourné et mis à l'échelle) : maillot, panneau, short, dossard, ceinture.
    function torso(ctx, P, ink, V, det, withBib, withBelt) {
        const tp = col(P, V.top);
        inked(ctx, TORSO, tp.l, ink);
        ctx.fillStyle = col(P, V.panel).l; ctx.fill(V.bib ? T_PANELJ : T_PANEL);
        ctx.fillStyle = tp.s; ctx.fill(T_SHADE);
        if (det > 1 && V.bib) { // lettrage bleu du maillot
            ctx.strokeStyle = tp.l; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(1.4, -24.6); ctx.lineTo(7.6, -25.0); ctx.moveTo(2.4, -22.4); ctx.lineTo(6.8, -22.6); ctx.stroke();
        }
        const sh = col(P, V.shorts);
        ctx.fillStyle = sh.l; ctx.fill(T_SHORTS);
        ctx.fillStyle = sh.s; ctx.fill(T_SHORTSH);
        if (withBelt) {
            ctx.fillStyle = ink; ctx.fill(T_BELT0);
            ctx.fillStyle = col(P, 'belt').l; ctx.fill(T_BELT1);
            ctx.fillStyle = col(P, 'shoe').l; ctx.fill(T_BELT2);
            if (withBib) bib(ctx, P, ink, det);
        } else {
            ctx.strokeStyle = ink; ctx.lineWidth = 0.9; ctx.lineCap = 'butt';
            ctx.beginPath(); ctx.moveTo(T_XL, -3.6); ctx.lineTo(T_XR, -3.6); ctx.stroke();
            ctx.lineCap = 'round';
        }
        if (withBelt) { // anneau d'attache de la laisse
            ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(7.6, -4.6, 1.9, 0, TAU); ctx.fill();
            ctx.fillStyle = col(P, 'metal').l; ctx.beginPath(); ctx.arc(7.6, -4.6, 1.05, 0, TAU); ctx.fill();
        }
    }

    // Liseré de lune des membres (crépuscule, nuit) : réglé par runner() et cyclist() avant de dessiner.
    let RK = 0, RKW = 1;
    const RLX = -0.55, RLY = -0.835;   // la lumière de bord vient du ciel, derrière et au-dessus
    // Trait le long du bord d'une gélule tourné vers cette lumière (dos, dessus), s'il y en a un.
    function limbRim(ctx, ax, ay, ra, bx, by, rb) {
        const dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
        let nx = -uy, ny = ux;
        if (nx * RLX + ny * RLY < 0) { nx = -nx; ny = -ny; }
        if (nx * RLX + ny * RLY < 0.25) return;
        ctx.moveTo(ax + nx * ra + ux * ra * 0.4, ay + ny * ra + uy * ra * 0.4);
        ctx.lineTo(bx + nx * rb - ux * rb * 0.4, by + ny * rb - uy * rb * 0.4);
    }
    function rimStroke(ctx, P, near, w) {
        ctx.globalAlpha = near ? RK : RK * 0.5; ctx.strokeStyle = P.rim; ctx.lineWidth = w; ctx.lineCap = 'round';
        ctx.stroke(); ctx.globalAlpha = 1;
    }

    // Une jambe (hanche h, genou k, cheville a), pied orienté de fa (radians, y vers le haut).
    function leg(ctx, hx, hy, kx, ky, ax, ay, fa, U, near, V, P, ink, det) {
        const sdx = ax - kx, sdy = ay - ky, sl = Math.sqrt(sdx * sdx + sdy * sdy) || 1;
        const cx = kx + sdx * 0.3 - sdy / sl * 1.2 * U, cy = ky + sdy * 0.3 + sdx / sl * 1.2 * U;
        const rH = 6.4 * U, rK = 4.3 * U, rC = 4.6 * U, rA = 2.6 * U, g = W0 * U, ox = DX * U, oy = DY * U;
        // cerne
        ctx.beginPath();
        cap(ctx, hx + ox, hy + oy, rH + g, kx + ox, ky + oy, rK + g);
        cap(ctx, kx + ox, ky + oy, rK + g, cx + ox, cy + oy, rC + g);
        cap(ctx, cx + ox, cy + oy, rC + g, ax + ox, ay + oy, rA + g);
        ctx.fillStyle = ink; ctx.fill();
        const sk = col(P, V.skin), sh = col(P, V.shorts), so = col(P, V.sock);
        // peau
        ctx.beginPath();
        cap(ctx, hx, hy, rH, kx, ky, rK); cap(ctx, kx, ky, rK, cx, cy, rC); cap(ctx, cx, cy, rC, ax, ay, rA);
        ctx.fillStyle = near ? sk.l : sk.f; ctx.fill();
        if (near) {
            ctx.beginPath();
            capShade(ctx, hx, hy, rH, kx, ky, rK, 0.42); capShade(ctx, kx, ky, rK, cx, cy, rC, 0.42); capShade(ctx, cx, cy, rC, ax, ay, rA, 0.42);
            ctx.fillStyle = sk.s; ctx.fill();
        }
        // short
        const mx = lerp(hx, kx, 0.5), my = lerp(hy, ky, 0.5), rM = lerp(rH, rK, 0.5) + 0.9 * U;
        ctx.beginPath(); band(ctx, hx, hy, rH + 0.5 * U, mx, my, rM);
        ctx.fillStyle = near ? sh.l : sh.f; ctx.fill();
        if (near) {
            ctx.beginPath(); bandShade(ctx, hx, hy, rH + 0.5 * U, mx, my, rM, 0.45); ctx.fillStyle = sh.s; ctx.fill();
        }
        // chaussette (compression : du sous-genou à la cheville)
        const st = V.sockLen, tx = lerp(ax, kx, st), ty = lerp(ay, ky, st);
        const rT = lerp(rA, rC, Math.min(1, st * 1.25)) + 0.25 * U;
        ctx.beginPath(); band(ctx, ax, ay, rA + 0.25 * U, tx, ty, rT);
        ctx.fillStyle = near ? so.l : so.f; ctx.fill();
        if (near) { ctx.beginPath(); bandShade(ctx, ax, ay, rA + 0.25 * U, tx, ty, rT, 0.45); ctx.fillStyle = so.s; ctx.fill(); }
        if (det > 0 && near) {   // ourlet du short et haut de la chaussette, d'un seul trait (jambe éloignée : les couleurs suffisent)
            let dx = kx - hx, dy = ky - hy, d = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / d * rM, ny = dx / d * rM;
            ctx.beginPath(); ctx.moveTo(mx - nx, my - ny); ctx.lineTo(mx + nx, my + ny);
            dx = kx - ax; dy = ky - ay; d = Math.sqrt(dx * dx + dy * dy) || 1; nx = -dy / d * rT; ny = dx / d * rT;
            ctx.moveTo(tx - nx, ty - ny); ctx.lineTo(tx + nx, ty + ny);
            ctx.strokeStyle = ink; ctx.lineWidth = 0.85 * U; ctx.lineCap = 'round'; ctx.stroke();
        }
        if (RK > 0 && near) {   // liseré sur l'arrière de la cuisse, du mollet et du tibia
            ctx.beginPath(); limbRim(ctx, hx, hy, rH, kx, ky, rK); limbRim(ctx, kx, ky, rK, cx, cy, rC); limbRim(ctx, cx, cy, rC, ax, ay, rA);
            rimStroke(ctx, P, near, RKW * U);
        }
        shoe(ctx, ax, ay, fa, U, near, V, P, ink, det);
    }

    // Chaussure de trail (repère : origine à la cheville, x vers la pointe, unités U).
    const SHOE = new Shape();
    SHOE.moveTo(-4.4, 4.4);
    SHOE.bezierCurveTo(-5.6, 3.6, -5.7, 0.4, -4.6, -1.3);
    SHOE.bezierCurveTo(-3.8, -2.6, -1.3, -3.1, 0.8, -2.7);
    SHOE.bezierCurveTo(3.0, -2.3, 4.7, -1.2, 6.7, -0.2);
    SHOE.bezierCurveTo(9.4, 0.8, 12.6, 0.9, 13.1, 2.6);
    SHOE.bezierCurveTo(13.4, 3.9, 12.0, 4.4, 10.5, 4.4);
    SHOE.closePath();
    const SOLE = new Path2D();
    SOLE.moveTo(-5.0, 2.7);
    SOLE.lineTo(11.2, 2.7);
    SOLE.bezierCurveTo(12.3, 2.7, 13.0, 2.5, 13.2, 2.3);
    SOLE.bezierCurveTo(13.5, 3.9, 12.0, 4.4, 10.5, 4.4);
    SOLE.lineTo(-4.4, 4.4);
    SOLE.bezierCurveTo(-4.9, 4.0, -5.1, 3.3, -5.0, 2.7);
    SOLE.closePath();
    /* Table LOT (voir lowT) : pour chaque angle du pied, le point le plus bas, sous la cheville, du
       cerne gonflé de la chaussure proche (sommets calculés comme dans inflate) et de l'aplat décalé
       de 1.25 U vers le bas de la chaussure éloignée ; on garde le plus bas des deux. */
    (() => {
        const o = SHOE.polys[0], n = o.length / 2, r = LWI / 2, Q = new Float64Array(o.length);
        let area = 0;
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += o[2 * i] * o[2 * j + 1] - o[2 * j] * o[2 * i + 1]; }
        const sg = area > 0 ? 1 : -1;
        for (let i = 0; i < n; i++) {
            const p = (i + n - 1) % n, q = (i + 1) % n;
            let ax = o[2 * i] - o[2 * p], ay = o[2 * i + 1] - o[2 * p + 1], bx = o[2 * q] - o[2 * i], by = o[2 * q + 1] - o[2 * i + 1];
            const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
            ax /= la; ay /= la; bx /= lb; by /= lb;
            const n1x = sg * ay, n1y = -sg * ax, n2x = sg * by, n2y = -sg * bx;
            let mx = n1x + n2x, my = n1y + n2y; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
            const ch = Math.max(0.5, mx * n1x + my * n1y);
            Q[2 * i] = o[2 * i] + mx * r / ch + DX2; Q[2 * i + 1] = o[2 * i + 1] + my * r / ch + DY2;
        }
        for (let k = 0; k < LOT.length; k++) {
            const a = LOA0 + k * LOAS, c = Math.cos(a), s = -Math.sin(a);   // repère tourné de -a, comme dans shoe()
            let m = -1e9;
            for (let i = 0; i < n; i++) {
                const j = (i + 1) % n;
                for (let h = 0; h < 8; h++) {
                    const t = h / 8;
                    m = Math.max(m, lerp(Q[2 * i], Q[2 * j], t) * s + lerp(Q[2 * i + 1], Q[2 * j + 1], t) * c,
                        lerp(o[2 * i], o[2 * j], t) * s + lerp(o[2 * i + 1], o[2 * j + 1], t) * c + 1.25);
                }
            }
            LOT[k] = m;
        }
    })();
    function shoe(ctx, ax, ay, fa, U, near, V, P, ink, det) {
        const c = col(P, V.shoe), so = col(P, 'sole');
        ctx.save();
        ctx.translate(ax, ay); ctx.rotate(-fa); ctx.scale(U, U);
        if (near) inked(ctx, SHOE, c.l, ink);
        else {   // chaussure éloignée, dans l'ombre : cerne en aplat décalé vers le bas-arrière (moins coûteux qu'un trait)
            const cf = Math.cos(-fa), sf = Math.sin(-fa), ox = -0.45 * cf + 1.25 * sf, oy = 0.45 * sf + 1.25 * cf;
            ctx.fillStyle = ink; ctx.translate(ox, oy); ctx.fill(SHOE.path); ctx.translate(-ox, -oy);
            ctx.fillStyle = c.f; ctx.fill(SHOE.path);
        }
        ctx.fillStyle = near ? so.l : so.f; ctx.fill(SOLE);
        if (near && det > 0) {
            ctx.fillStyle = c.s;
            ctx.beginPath(); ctx.moveTo(-5.2, 2.7); ctx.bezierCurveTo(-5.4, 0.6, -4.9, -0.8, -4.2, -1.6); ctx.bezierCurveTo(-3.2, -0.4, -2.8, 1.4, -2.6, 2.7); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = col(P, 'white').l; ctx.lineWidth = 0.75; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-2.4, 1.6); ctx.quadraticCurveTo(2.5, 1.3, 6.8, 1.8); ctx.stroke();
            if (det > 1) {
                ctx.strokeStyle = ink; ctx.lineWidth = 0.55;
                ctx.beginPath(); ctx.moveTo(2.0, -2.6); ctx.lineTo(1.4, -1.2); ctx.moveTo(3.9, -1.9); ctx.lineTo(3.2, -0.6); ctx.stroke();
            }
        }
        ctx.restore();
    }

    // Un bras : épaule s, coude e, poignet w ; manche courte, gant.
    function arm(ctx, sx, sy, ex, ey, wx, wy, U, near, V, P, ink, det) {
        const dx = wx - ex, dy = wy - ey, dl = Math.sqrt(dx * dx + dy * dy) || 1;
        const fx = wx + dx / dl * 1.6 * U, fy = wy + dy / dl * 1.6 * U, fr = Math.atan2(dy, dx);
        const rS = 3.9 * U, rE = 2.9 * U, rW = 2.15 * U, g = W0 * U, ox = DX * U, oy = DY * U;
        ctx.beginPath();
        cap(ctx, sx + ox, sy + oy, rS + g, ex + ox, ey + oy, rE + g);
        cap(ctx, ex + ox, ey + oy, rE + g, wx + ox, wy + oy, rW + g);
        ell(ctx, fx + ox, fy + oy, 3.15 * U + g, 2.75 * U + g, fr);
        ctx.fillStyle = ink; ctx.fill();
        const sk = col(P, V.skin), tp = col(P, V.top), gl = col(P, V.glove ? 'glove' : V.skin);
        ctx.beginPath(); cap(ctx, sx, sy, rS, ex, ey, rE); cap(ctx, ex, ey, rE, wx, wy, rW);
        ctx.fillStyle = near ? sk.l : sk.f; ctx.fill();
        if (near) { ctx.beginPath(); capShade(ctx, ex, ey, rE, wx, wy, rW, 0.42); ctx.fillStyle = sk.s; ctx.fill(); }
        // manche
        const mx = lerp(sx, ex, 0.56), my = lerp(sy, ey, 0.56), rM = lerp(rS, rE, 0.56) + 0.8 * U;
        ctx.beginPath(); band(ctx, sx, sy, rS + 0.6 * U, mx, my, rM);
        ctx.fillStyle = near ? tp.l : tp.f; ctx.fill();
        if (near) { ctx.beginPath(); bandShade(ctx, sx, sy, rS + 0.6 * U, mx, my, rM, 0.45); ctx.fillStyle = tp.s; ctx.fill(); }
        if (det > 0 && near) {   // ourlet de la manche
            const ux = ex - sx, uy = ey - sy, d = Math.sqrt(ux * ux + uy * uy) || 1, nx = -uy / d * rM, ny = ux / d * rM;
            ctx.strokeStyle = ink; ctx.lineWidth = 0.9 * U; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(mx - nx, my - ny); ctx.lineTo(mx + nx, my + ny); ctx.stroke();
        }
        if (RK > 0 && near) {   // liseré sur le dos du bras et le dessus de l'avant-bras
            ctx.beginPath(); limbRim(ctx, sx, sy, rS, ex, ey, rE); limbRim(ctx, ex, ey, rE, wx, wy, rW);
            rimStroke(ctx, P, near, RKW * U);
        }
        // poing (gant noir pour Jonathan)
        ctx.beginPath(); ell(ctx, fx, fy, 3.15 * U, 2.75 * U, fr);
        ctx.fillStyle = near ? gl.l : gl.f; ctx.fill();
        if (near && det > 1) {
            ctx.strokeStyle = V.glove ? 'rgba(255,255,255,0.28)' : gl.s; ctx.lineWidth = 0.7 * U;
            ctx.beginPath(); ctx.arc(fx, fy, 1.8 * U, fr - 2.2, fr - 0.9); ctx.stroke();
        }
    }

    // Coureurs : 0 = Jonathan, 1 à 3 = coéquipiers.
    const VARIANTS = [
        { skin: 'skin', top: 'top', panel: 'panel', shorts: 'shorts', sock: 'sock', sockLen: 0.7, shoe: 'shoe', gear: 'cap', stub: true, bib: true, glove: true, belt: true, scale: 1 },
        { skin: 'skin2', top: 'red', panel: 'cream', shorts: 'black', sock: 'cream', sockLen: 0.22, shoe: 'shoeW', gear: 'hair', hair: 'hairB', stub: true, scale: 1.02 },
        { skin: 'skin3', top: 'yellow', panel: 'teal', shorts: 'black', sock: 'black', sockLen: 0.18, shoe: 'shoeP', gear: 'hair', hair: 'hairA', pony: true, scale: 0.95 },
        { skin: 'skin4', top: 'green', panel: 'lime', shorts: 'grey', sock: 'cream', sockLen: 0.22, shoe: 'shoeY', gear: 'curls', hair: 'hairK', beard: true, band: 'cream', scale: 1 }
    ];
    /* Foulée de chaque variante. Le jeu dessine les coéquipiers à U × 0.86 (un peu en retrait), avec la
       même phase, mais le sol défile sous eux comme sous Jonathan (135 U du jeu par cycle) : à leur
       échelle (0.86 · V.scale), leur pied posé recule donc de 135 / (0.86 · V.scale) U par cycle pour
       rester planté (ils ne patinent plus derrière lui). */
    const GAITS = VARIANTS.map((V, v) => gait(STRIDE / ((v ? 0.86 : 1) * V.scale)));
    GT = GAITS[0];

    // Repère du torse → repère du personnage (px), avec inclinaison et squash.
    const TP = { x: 0, y: 0 };
    function tpt(x, y, c, s, kx, ky, U) {
        const X = x * kx, Y = y * ky;
        TP.x = (X * c - Y * s) * U; TP.y = (X * s + Y * c) * U;
        return TP;
    }

    /* Traits de vitesse façon Flash, derrière le personnage. Chaque trait glisse en continu vers
       l'arrière (span U au long de sa vie : ils restent près du personnage, en deçà des coéquipiers
       qui suivent à 78 U et du coureur que le chien précède) ; il naît de rien,
       s'allonge puis se résorbe par l'avant (bouts carrés : rien n'apparaît d'un coup) ; le
       suivant repart d'ailleurs (autre longueur, autre hauteur). ph : phase ; rate : vies par cycle. */
    function speedLines(ctx, x0, y0, y1, n, len, U, a, ph, rate, span, colr) {
        if (a <= 0.02) return;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
            const v = i * 0.618 + ph / TAU * rate, f = fract(v);
            const h = fract(Math.sin(Math.floor(v) * 12.9898 + i * 78.233) * 43758.5453), h2 = fract(h * 7.31 + 0.27);
            const L = len * U * (0.5 + 0.5 * h2), x = x0 - (4 + span * f) * U;
            const tail = L * smooth(0, 0.45, f), head = L * smooth(0.5, 1, f);   // arrière puis avant du trait
            if (tail - head < 0.01 * U) continue;
            const y = lerp(y0, y1, (i + 0.5 + (h - 0.5) * 0.6) / n);
            ctx.moveTo(x - head, y); ctx.lineTo(x - tail, y);
        }
        ctx.strokeStyle = colr; ctx.lineCap = 'butt'; ctx.lineWidth = 1.3 * U; ctx.globalAlpha = Math.min(1, a);
        ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineCap = 'round';
    }

    // Liseré de lune la nuit, sur les bords arrière (tête, casquette, dos).
    const HRIM = new Path2D();
    HRIM.moveTo(-9.2, -0.2); HRIM.bezierCurveTo(-8.8, 2.4, -7.4, 4.2, -5.0, 5.4);
    HRIM.moveTo(-9.0, -2.6); HRIM.bezierCurveTo(-9.6, -7.0, -5.6, -10.6, -0.6, -10.8);
    const HRIMC = new Path2D(); // casquette à l'envers : nuque, dessus de la visière, arrière de la calotte
    HRIMC.moveTo(-9.0, 2.0); HRIMC.bezierCurveTo(-8.6, 3.4, -7.4, 4.5, -5.0, 5.4);
    HRIMC.moveTo(-8.2, -3.3); HRIMC.bezierCurveTo(-11.6, -3.4, -15.0, -2.2, -17.6, -0.4);
    HRIMC.moveTo(-9.6, -4.4); HRIMC.bezierCurveTo(-9.6, -8.2, -5.8, -11.2, -0.4, -11.5);
    const HRIMH = new Path2D(); // casque de vélo
    HRIMH.moveTo(-9.2, 1.0); HRIMH.bezierCurveTo(-8.8, 2.8, -7.4, 4.2, -5.0, 5.4);
    HRIMH.moveTo(-10.6, -0.8); HRIMH.bezierCurveTo(-11.8, -6.0, -7.2, -11.8, 0.6, -12.4);
    const TRIM = new Path2D();
    TRIM.moveTo(-2.4, -35.7); TRIM.bezierCurveTo(-5.8, -34.9, -7.2, -32.0, -7.2, -27.0); TRIM.bezierCurveTo(-7.1, -22.0, -5.9, -17.0, -5.3, -12.0);
    // Dès le crépuscule (night 0.1 → 0.6), sinon les silhouettes se perdent dans le décor sombre.
    function rimK(P) { return smooth(0.1, 0.6, P.n) * 0.9; }
    function rim(ctx, path, P, k, w) { ctx.globalAlpha = k; ctx.strokeStyle = P.rim; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(path); ctx.globalAlpha = 1; }

    // Ombre portée de contact : une ellipse sombre au sol, plus petite quand on décolle.
    function shadow(ctx, x, gy, w, h, a, ink) {
        if (a <= 0.01 || w <= 0) return;
        const ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * a; ctx.fillStyle = ink;
        ctx.beginPath(); ctx.ellipse(x, gy, w, h, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = ga;
    }

    // Traînée de mouvement (smear) derrière la chaussure qui passe vers l'avant.
    const _sm = [0, 0, 0];
    function smear(ctx, q, amp, hi, H, U, colr, a) {
        q = fract(q);
        if (q < 0.6 || q > 0.92) return;
        const k = Math.min(1, (q - 0.6) / 0.05, (0.92 - q) / 0.05) * Math.min(1, a);
        if (k <= 0.02) return;
        ctx.globalAlpha = 0.42 * k; ctx.fillStyle = colr;
        ctx.beginPath();
        let px = 0, py = 0, pr = 0;
        for (let i = 0; i <= 4; i++) {
            runLeg(q - i * 0.024, amp, _sm, hi, 1);
            const fa = _sm[2], x = (_sm[0] + 4 * Math.cos(fa) + 1.5 * Math.sin(fa)) * U, y = (H - _sm[1] + 1.6 * Math.cos(fa) - 4 * Math.sin(fa)) * U, r = (3.4 - i * 0.7) * U;
            if (i) cap(ctx, px, py, pr, x, y, r);
            px = x; py = y; pr = r;
        }
        ctx.fill(); ctx.globalAlpha = 1;
    }

    /* Poing proche de Jonathan, retenu pour la laisse : le jeu trace la laisse après le coureur ; quand
       le gant passe devant l'anneau de la ceinture, leash() le redessine par-dessus (il est plus près
       de nous que la ceinture). Repère du coureur (x0, y0, dir), poing (fx, fy, fr), point d'attache (ax, ay). */
    const FIST = { on: false, ax: 0, ay: 0, x0: 0, y0: 0, dir: 1, U: 1, fx: 0, fy: 0, fr: 0, ink: '', col: '', det: 0 };
    // Liseré de lune plus discret sur le maillot et les membres que sur la tête et la casquette :
    // c'est un reflet, pas un passepoil cousu sur la tenue.
    const RIMB = 0.62;

    function runner(ctx, o) {
        const V = VARIANTS[o.variant | 0] || VARIANTS[0];
        const U = o.U * V.scale, P = palette(o.pal), ink = o.pal.ink;
        const det = o.U >= 0.72 ? 2 : o.U >= 0.5 ? 1 : 0;
        const s = clamp(o.s || 0, 0, 1);
        const p = runnerPose(o.ph || 0, s, o.ready || 0, o.cheer || 0, o.t || 0, (o.lift || 0) / U, o.variant | 0);
        const dir = o.dir < 0 ? -1 : 1;
        MIR = dir;
        const rk = det > 0 ? rimK(P) : 0, rw = Math.max(1, 1.1 / U);
        RK = rk * RIMB; RKW = rw;
        const hipY = o.gy - p.H * U - (o.lift || 0);
        const c = Math.cos(p.lean), sn = Math.sin(p.lean), kx = 1 + p.sq * 0.6, ky = 1 - p.sq;
        // jambes (IK, genou vers l'avant)
        const h2x = -0.9 * U, h2y = -0.3 * U;
        const a1x = p.f1x * U, a1y = (p.H - p.f1y) * U, a2x = p.f2x * U, a2y = (p.H - p.f2y) * U;
        let k = ik(0, 0, a1x, a1y, TH * U, SH * U, -1); const k1x = k.x, k1y = k.y;
        k = ik(h2x, h2y, a2x, a2y, TH * U, SH * U, -1); const k2x = k.x, k2y = k.y;
        // épaules, cou, tête
        let t = tpt(0.4, -30.6, c, sn, kx, ky, U); const s1x = t.x, s1y = t.y;
        t = tpt(-1.4, -31.2, c, sn, kx, ky, U); const s2x = t.x, s2y = t.y;
        t = tpt(1.2, -33.8, c, sn, kx, ky, U); const nx = t.x, ny = t.y;
        const hr = p.lean + p.tilt;
        const hx = nx + Math.sin(hr) * 12.4 * U + Math.cos(hr) * 1.2 * U, hy = ny - Math.cos(hr) * 12.4 * U + Math.sin(hr) * 1.2 * U;
        // bras (angles depuis la verticale, positifs vers l'avant)
        const A1 = p.a1 + p.lean * 0.3, A2 = p.a2 + p.lean * 0.3;
        const e1x = s1x + Math.sin(A1) * UA * U, e1y = s1y + Math.cos(A1) * UA * U;
        const w1x = e1x + Math.sin(A1 + p.e1) * FA * U, w1y = e1y + Math.cos(A1 + p.e1) * FA * U;
        const e2x = s2x + Math.sin(A2) * UA * U, e2y = s2y + Math.cos(A2) * UA * U;
        const w2x = e2x + Math.sin(A2 + p.e2) * FA * U, w2y = e2y + Math.cos(A2 + p.e2) * FA * U;
        // queue de cheval : pend au repos, flotte vers l'arrière et rebondit en course
        if (V.pony) V._pony = -1.4 + 0.95 * s + 0.3 * s * Math.sin(TAU * 2 * p.q + 1.2) + 0.06 * Math.sin((o.t || 0) * 2.1);
        const air = Math.min(p.f1y, p.f2y) - AH + (o.lift || 0) / U;
        ctx.save();   // tout le dessin entre save et restore : transformation et styles rendus intacts
        shadow(ctx, o.x + dir * 2 * U, o.gy, (17 - Math.min(6, air * 0.5)) * U, 2.6 * U, 0.3 - Math.min(0.16, air * 0.02), ink);

        ctx.translate(o.x, hipY);
        ctx.scale(dir, 1);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (s > 0.7 && det > 1) speedLines(ctx, -12 * U, -40 * U, 16 * U, 3, 24, U, (s - 0.7) * 1.8, o.ph || 0, 1.5, 20, P.rim);
        arm(ctx, s2x, s2y, e2x, e2y, w2x, w2y, U, false, V, P, ink, det);
        leg(ctx, h2x, h2y, k2x, k2y, a2x, a2y, p.f2a, U, false, V, P, ink, det);
        // cou
        ctx.beginPath(); cap(ctx, nx + DX * U, ny + DY * U, (4.1 + W0) * U, hx - 0.6 * U + DX * U, hy + 6 * U + DY * U, (3.7 + W0) * U);
        ctx.fillStyle = ink; ctx.fill();
        ctx.beginPath(); cap(ctx, nx, ny, 4.1 * U, hx - 0.6 * U, hy + 6 * U, 3.7 * U);
        ctx.fillStyle = col(P, V.skin).s; ctx.fill();
        // torse
        ctx.save();
        ctx.rotate(p.lean); ctx.scale(U * kx, U * ky);
        torso(ctx, P, ink, V, det, V.bib, V.belt);
        if (rk) rim(ctx, TRIM, P, rk * RIMB, rw);
        ctx.restore();
        drawHead(ctx, hx, hy, hr, U, P, ink, V, p, det, V.gear);
        if (rk) { ctx.save(); ctx.translate(hx, hy); ctx.rotate(hr); ctx.scale(U * HS, U * HS); rim(ctx, V.gear === 'cap' ? HRIMC : HRIM, P, rk, rw / HS); ctx.restore(); }
        if (s > 0.75 && det > 0 && p.w > 0.99) smear(ctx, p.q, p.amp, p.hi, p.H, U, col(P, V.shoe).l, (s - 0.75) * 4);
        leg(ctx, 0, 0, k1x, k1y, a1x, a1y, p.f1a, U, true, V, P, ink, det);
        arm(ctx, s1x, s1y, e1x, e1y, w1x, w1y, U, true, V, P, ink, det);
        ctx.restore();
        RK = 0;
        t = tpt(7.6, -4.6, c, sn, kx, ky, U);
        if (V.belt) {   // poing proche (même calcul que dans arm), pour la laisse
            const dx = w1x - e1x, dy = w1y - e1y, dl = Math.sqrt(dx * dx + dy * dy) || 1, F = FIST;
            F.on = true; F.ax = o.x + dir * t.x; F.ay = hipY + t.y; F.x0 = o.x; F.y0 = hipY; F.dir = dir; F.U = U;
            F.fx = w1x + dx / dl * 1.6 * U; F.fy = w1y + dy / dl * 1.6 * U; F.fr = Math.atan2(dy, dx);
            F.ink = ink; F.col = col(P, 'glove').l; F.det = det;
        }
        return {
            waist: { x: o.x + dir * t.x, y: hipY + t.y },
            head: { x: o.x + dir * hx, y: hipY + hy }
        };
    }

    /* =============================== Chien =============================== */
    // Pointer blanc à tête noire. Squelette, proportions et galop repris tels quels du
    // style « silhouette » (chien maigre : longues pattes, poitrine profonde, ventre
    // levretté, pattes vraiment posées) ; le dessin est celui du cartoon : cerne à
    // épaisseur variable, aplat + une teinte d'ombre, pattes éloignées plus sombres.
    // Galop rotatoire à double suspension : postérieur proche (u = 0), postérieur éloigné
    // (0.07), suspension étendue, antérieur éloigné (0.42), antérieur proche (0.5),
    // suspension groupée ; la colonne se voûte (regroupé) puis s'étire (étendu).
    // Repère : x vers l'avant, y vers le bas, origine au sol sous l'ancre, unités U.
    const RAD = PI / 180;
    const DD = 125;                          // U parcourus par cycle (le jeu passe ph·1.08)
    const DVZ = 50;                          // vitesse verticale d'une patte au décollage et au poser (U par cycle)
    const F1 = 11, F2 = 15, F3 = 6.5;        // avant : humérus, avant-bras, paturon jusqu'au sol
    const H1 = 12, H2 = 16.5, H3 = 10.5;     // arrière : fémur, tibia, métatarse
    const DSH = 18, DHP = -18, DJH = 32;     // épaule, hanche (x au repos), hauteur des articulations
    const DLIFT = 2.0;                       // tout le chien remonte : le cerne sous les coussinets touche le sol
    // Pattes : 0 = postérieur proche, 1 = postérieur éloigné, 2 = antérieur proche, 3 = antérieur éloigné.
    const DL_HIND = [1, 1, 0, 0], DL_U0 = [0.0, 0.07, 0.5, 0.42], DL_DUR = [0.27, 0.27, 0.24, 0.24], DL_C = [13, 13.6, 14, 14];
    const DL_A0 = [12, 12, 14, 14], DL_A1 = [-38, -38, -45, -45];
    const DL_REST = [DHP - 1, DHP + 1.5, DSH + 1.5, DSH + 3.5], DL_RA = [-4, -4, 8, 8];
    // Vol d'une patte : [instant, x / articulation, profondeur sous l'articulation, angle du bas de patte (°)].
    const DK_H = [0.18, -23, 24, -80, 0.45, -6, 19, -10, 0.75, 13, 24, 25];
    const DK_F = [0.2, -14, 18, -125, 0.5, 2, 15, -60, 0.78, 21, 24, 35];
    // Profils musculaires [t, avant, arrière] (demi-épaisseurs en U).
    const P_HUM = [0, 5.0, 5.2, 0.5, 4.0, 4.2, 1, 2.8, 3.2];
    const P_RAD = [0, 2.8, 3.2, 0.25, 2.6, 2.6, 0.8, 1.9, 1.9, 1, 1.8, 1.8];
    const P_PAS = [0, 1.8, 1.8, 1, 1.7, 1.7];
    const P_FEM = [0, 6.4, 7.4, 0.4, 5.6, 6.6, 1, 3.6, 4.2];
    const P_TIB = [0, 3.6, 4.2, 0.3, 3.0, 4.0, 0.75, 2.0, 2.3, 1, 1.7, 2.1];
    const P_MET = [0, 1.8, 2.1, 1, 1.6, 1.7];
    const P_DNECK = [0, 6.4, 7.2, 0.5, 4.8, 5.2, 1, 4.2, 4.4];

    // Courbe d'Hermite par clés (v croissant), tangentes de Catmull-Rom (non périodique) ;
    // mS, mE (première composante), nS, nE (deuxième) : pentes imposées au premier et au dernier point.
    function keyAt(keys, stride, v, out, mS, mE, nS, nE) {
        const n = (keys.length / stride) | 0;
        let i = 0;
        while (i < n - 2 && v > keys[(i + 1) * stride]) i++;
        const v0 = keys[i * stride], v1 = keys[(i + 1) * stride], dv = v1 - v0 || 1e-6;
        const t = clamp((v - v0) / dv, 0, 1), t2 = t * t, t3 = t2 * t;
        const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
        const im = i > 0 ? i - 1 : i, ip = i + 2 < n ? i + 2 : i + 1;
        for (let c = 1; c < stride; c++) {
            const p0 = keys[i * stride + c], p1 = keys[(i + 1) * stride + c];
            let m0 = (p1 - keys[im * stride + c]) / (v1 - keys[im * stride] || 1e-6);
            let m1 = (keys[ip * stride + c] - p0) / (keys[ip * stride] - v0 || 1e-6);
            if (c === 1 && mS !== undefined) { if (i === 0) m0 = mS; if (i + 2 === n) m1 = mE; }
            if (c === 2 && nS !== undefined) { if (i === 0) m0 = nS; if (i + 2 === n) m1 = nE; }
            out[c - 1] = h00 * p0 + h10 * dv * m0 + h01 * p1 + h11 * dv * m1;
        }
    }

    // État du corps à la phase u : [flexion, tangage, x épaule, haut. épaule, x hanche, haut. hanche].
    function dogBody(u, s, out) {
        const fl = s * Math.cos(TAU * (u - 0.93));
        const pit = s * 0.085 * Math.cos(TAU * (u - 0.22));
        // rebond du corps, plus un second petit envol au milieu de la suspension étendue (u ≈ 0.38) :
        // après la poussée des postérieurs, le chien quitte franchement le sol
        const bob = s * (2.4 * Math.cos(TAU * (u - 0.84)) + 0.9 * Math.cos(2 * TAU * (u - 0.38)));
        const sx = DSH - 1.7 * fl, hx = DHP + 1.7 * fl, c = Math.cos(pit), sn = Math.sin(pit);
        out[0] = fl; out[1] = pit;
        out[2] = sx * c; out[3] = DJH + bob + sx * sn;
        out[4] = hx * c; out[5] = DJH - 0.5 + bob + hx * sn;
    }
    const BS = new Float64Array(6), BT = new Float64Array(6), KD = new Float64Array(20), KDo = new Float64Array(3);
    const DPX = new Float64Array(4), DPY = new Float64Array(4), DPA = new Float64Array(4);
    // Cible d'une patte : posée (elle recule exactement à la vitesse du sol) ou en vol
    // (clés autour de son articulation, raccordées au décollage et au poser).
    function dogLeg(L, u, s, cur) {
        const hind = DL_HIND[L], u0 = DL_U0[L], dur = DL_DUR[L], c0 = DL_C[L];
        const a0 = DL_A0[L] * RAD, a1 = DL_A1[L] * RAD, lu = fract(u - u0);
        dogBody(u0, s, BT);
        const rx0 = hind ? BT[4] : BT[2], cy = hind ? BT[5] : BT[3];
        if (lu < dur) {
            const k = lu / dur;
            DPX[L] = rx0 + c0 - DD * lu; DPY[L] = 0; DPA[L] = lerp(a0, a1, k * k);
            return;
        }
        dogBody(u0 + dur, s, BT);
        const keys = hind ? DK_H : DK_F;
        KD[0] = 0; KD[1] = rx0 + c0 - DD * dur - (hind ? BT[4] : BT[2]); KD[2] = hind ? BT[5] : BT[3]; KD[3] = a1;
        for (let i = 0; i < 3; i++) {
            const j = (i + 1) * 4, q = i * 4;
            KD[j] = keys[q]; KD[j + 1] = keys[q + 1]; KD[j + 2] = keys[q + 2]; KD[j + 3] = keys[q + 3] * RAD;
        }
        KD[16] = 1; KD[17] = c0; KD[18] = cy; KD[19] = a0;
        // Au décollage et au poser, la patte garde la vitesse du sol (−DD par cycle dans le repère
        // du chien, moins le mouvement propre de l'articulation) : elle quitte le sol et s'y pose
        // sans glisser au lieu de partir d'un coup vers l'avant.
        // Verticalement, elle quitte le sol et s'y pose franchement (DVZ par cycle) : un appui net.
        const jA = hind ? 4 : 2;
        dogBody(u0 + dur + 0.004, s, BT); let jv = BT[jA], jh = BT[jA + 1];
        dogBody(u0 + dur - 0.004, s, BT); jv = (jv - BT[jA]) / 0.008; jh = (jh - BT[jA + 1]) / 0.008;
        const mS = (-DD - jv) * (1 - dur), nS = (jh - DVZ) * (1 - dur);
        dogBody(u0 + 0.004, s, BT); jv = BT[jA]; jh = BT[jA + 1];
        dogBody(u0 - 0.004, s, BT); jv = (jv - BT[jA]) / 0.008; jh = (jh - BT[jA + 1]) / 0.008;
        const mE = (-DD - jv) * (1 - dur), nE = (jh + DVZ) * (1 - dur);
        // hauteurs de l'articulation au décollage et au poser, corps déjà descendu (voir dropAt)
        if (DROPON) { KD[2] -= dropAt(u0 + dur, s); KD[18] -= dropAt(u0, s); }
        keyAt(KD, 4, (lu - dur) / (1 - dur), KDo, mS, mE, nS, nE);
        DPX[L] = (hind ? cur[4] : cur[2]) + KDo[0];
        DPY[L] = (hind ? cur[5] : cur[3]) - KDo[1];
        DPA[L] = KDo[2];
    }
    /* Pattes à la phase u et à la vitesse s. Le galop garde sa foulée complète dès s = 0.1 : une
       patte posée recule toujours exactement avec le sol, même en petite vitesse (plus de
       glissade). Sous 0.1 (fin de défilement), les pattes rejoignent leur place de repos l'une
       après l'autre (postérieur proche, antérieur proche, postérieur éloigné, antérieur éloigné),
       chacune par un petit pas : elle se lève et se pose, au lieu de glisser. */
    const DL_ORD = [0, 2 / 3, 1 / 3, 1];
    const dogWF = (s) => smooth(0, 0.1, s);
    // Par patte : part de repos (DSE) et levée du petit pas (DSL) en fin de course.
    const DSE = new Float64Array(4), DSL = new Float64Array(4);
    function dogLegs(u, s, wf) {
        dogBody(u, s, BS);
        for (let L = 0; L < 4; L++) {
            dogLeg(L, u, s, BS);
            DSE[L] = 0; DSL[L] = 0;
            if (wf < 1) {
                const k = clamp((1 - wf - DL_ORD[L] * 0.6) / 0.4, 0, 1), e = k * k * (3 - 2 * k);
                const lift = Math.min(6, 0.25 * Math.abs(DPX[L] - DL_REST[L]) + 0.6) * Math.sin(PI * k);
                DPX[L] = lerp(DPX[L], DL_REST[L], e); DPY[L] = lerp(DPY[L], 0, e) + lift; DPA[L] = lerp(DPA[L], DL_RA[L] * RAD, e);
                DSE[L] = e; DSL[L] = lift;
            }
        }
    }
    // De combien le corps doit descendre pour qu'une patte posée reste atteignable.
    function rawDrop() {
        let drop = 0;
        for (let L = 0; L < 4; L++) {
            if (DPY[L] > 0.5) continue;
            const hind = DL_HIND[L], l = (hind ? H3 : F3) - 2.2, lmax = (hind ? H1 + H2 : F1 + F2) - 0.5, a = DPA[L];
            const dx = DPX[L] + 0.6 - Math.sin(a) * l, dy = DPY[L] + 2.0 + Math.cos(a) * l;
            const rx = hind ? BS[4] : BS[2], ry = hind ? BS[5] : BS[3];
            const maxH = dy + Math.sqrt(Math.max(0, lmax * lmax - (rx - dx) * (rx - dx)));
            if (ry - maxH > drop) drop = ry - maxH;
        }
        return drop;
    }
    /* Cette descente, calculée image par image, saute dès qu'une patte touche le sol (le dos
       tremblait pendant l'appui des antérieurs). On la tabule une fois au chargement selon
       (s, u), puis on prend une enveloppe lissée qui reste au-dessus du besoin : le dos
       descend en douceur avant le poser et remonte en douceur ensuite. */
    // Grille en s plus fine en bas (les pas de fin de course se jouent sous s = 0.1).
    const DRS = [0, 0.025, 0.05, 0.075, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
    const DRN = DRS.length, DUN = 96, DROPT = new Float64Array(DRN * DUN);
    let DROPON = false;
    (() => {
        const raw = new Float64Array(DUN), a = new Float64Array(DUN), b = new Float64Array(DUN);
        for (let i = 0; i < DRN; i++) {
            const s = DRS[i];
            for (let j = 0; j < DUN; j++) { dogLegs(j / DUN, s, dogWF(s)); raw[j] = rawDrop(); }
            for (let j = 0; j < DUN; j++) { let m = 0; for (let k = -6; k <= 6; k++) m = Math.max(m, raw[(j + k + DUN) % DUN]); a[j] = m; }
            for (let pass = 0; pass < 2; pass++) {
                for (let j = 0; j < DUN; j++) { let m = 0; for (let k = -3; k <= 3; k++) m += a[(j + k + DUN) % DUN]; b[j] = m / 7; }
                a.set(b);
            }
            for (let j = 0; j < DUN; j++) DROPT[i * DUN + j] = a[j];
        }
        DROPON = true;
    })();
    function dropAt(u, s) {
        let i = 0;
        while (i < DRN - 2 && s > DRS[i + 1]) i++;
        const ts = clamp((s - DRS[i]) / (DRS[i + 1] - DRS[i]), 0, 1);
        const fu = fract(u) * DUN, j = Math.min(DUN - 1, fu | 0), k = (j + 1) % DUN, tu = fu - j;
        const a = DROPT[i * DUN + j] + (DROPT[i * DUN + k] - DROPT[i * DUN + j]) * tu;
        const b = DROPT[(i + 1) * DUN + j] + (DROPT[(i + 1) * DUN + k] - DROPT[(i + 1) * DUN + j]) * tu;
        return a + (b - a) * ts;
    }
    /* Pattes finales à la phase u et à la vitesse s (DPX, DPY, DPA ; wf : engagement des pattes) ;
       renvoie la descente du corps. Une patte en vol suit la descente du corps au milieu de son vol ;
       près du décollage et du poser, elle garde la descente de ces instants-là (sinon elle raclerait
       le sol pendant que le dos plonge). Cette descente est retranchée avec la même part de repos que
       la patte (DSE) : décollage et poser restent continus pendant les petits pas de fin de course.
       La hauteur de vol diminue avec la vitesse (kf, et l'enroulement du bas de patte avec elle) : au
       ralenti, ou quand le défilement s'arrête en pleine suspension, le chien redescend au lieu de
       planer roulé en boule (comme le chien « silhouette ») ; une patte posée ne bouge pas, une patte
       en vol garde 1.2 U de garde au sol (elle décolle et se pose aussi franchement qu'au galop) et
       remonte juste ce qu'il faut pour rester atteignable. */
    function dogPose(u, s, wf) {
        dogLegs(u, s, wf);
        const drop = dropAt(u, s), kf = lerp(0.12, 1, smooth(0.1, 0.6, s)), kA = lerp(0.2, 1, kf);
        for (let L = 0; L < 4; L++) {
            const u0 = DL_U0[L], dur = DL_DUR[L], lu = fract(u - u0);
            if (lu < dur) continue;
            const v = (lu - dur) / (1 - dur), e = 1 - smooth(0, 0.35, v), f = smooth(0.65, 1, v);
            const de = drop * (1 - e - f) + dropAt(u0 + dur, s) * e + dropAt(u0, s) * f;
            const se = DSE[L], lift = DSL[L];
            let y = Math.max(0, DPY[L] - lift - de * (1 - se));
            if (kf < 1) {
                const hind = DL_HIND[L], base = lerp(lerp(DL_A1[L], DL_A0[L], v), DL_RA[L], se) * RAD;
                const a = base + (DPA[L] - base) * kA, l = (hind ? H3 : F3) - 2.2, lmax = (hind ? H1 + H2 : F1 + F2) - 0.5;
                DPA[L] = a;
                const yf = y;
                y = Math.min(y, Math.max(y * kf, 1.2));   // décollage et poser francs : la patte ne rase pas le sol
                const dx = (hind ? BS[4] : BS[2]) - (DPX[L] + 0.6 - Math.sin(a) * l);
                if (dx * dx < lmax * lmax) y = Math.max(y, Math.min(yf, (hind ? BS[5] : BS[3]) - drop - Math.sqrt(lmax * lmax - dx * dx) - 2.0 - Math.cos(a) * l));
            }
            DPY[L] = y + lift;
        }
        return drop;
    }
    // Pose groupée de la suspension (pattes repliées sous le ventre) : celle du saut de joie (lift).
    const GPX = new Float64Array(4), GPY = new Float64Array(4), GPA = new Float64Array(4);
    dogPose(0.86, 1, 1); GPX.set(DPX); GPY.set(DPY); GPA.set(DPA);

    /* Tampon de contours lissés : un groupe est une suite de sous-chemins fermés, tous
       parcourus en sens horaire à l'écran (la règle nonzero en fait une union). Chaque
       contour passe par les milieux de ses points de contrôle (B-spline quadratique).
       Le même groupe se trace gonflé et décalé (cerne), à sa place (ombre), ou rétréci
       et poussé vers la lumière (partie éclairée) : l'ombre propre reste en bas-arrière. */
    const BX = new Float64Array(512), BY = new Float64Array(512), GX = new Float64Array(64), GY = new Float64Array(64);
    const SS = new Int32Array(48), SKA = new Float64Array(48);
    let np = 0, ns = 0;
    const begin = () => { np = 0; ns = 0; };
    function sub(k) { SS[ns] = np; SKA[ns] = k; ns++; }
    function pt(x, y) { BX[np] = x; BY[np] = y; np++; }
    const LSX = 0.3, LSY = -0.954;           // direction de la lumière principale (haut, un peu l'avant)
    // dx, dy : décalage ; g : gonflement le long des normales ; lit > 0 : rétréci de lit·k et poussé vers la lumière.
    function emit(ctx, dx, dy, g, lit) {
        ctx.beginPath();
        for (let s = 0; s < ns; s++) {
            const a = SS[s], n = (s + 1 < ns ? SS[s + 1] : np) - a;
            if (n < 3) continue;
            let gg = g, ox = dx, oy = dy;
            if (lit) { const k = lit * SKA[s]; gg = -k; ox = LSX * k; oy = LSY * k; }
            for (let i = 0; i < n; i++) {
                let x = BX[a + i], y = BY[a + i];
                if (gg !== 0) {
                    const p = a + (i ? i - 1 : n - 1), q = a + (i + 1 < n ? i + 1 : 0);
                    const ex = BX[q] - BX[p], ey = BY[q] - BY[p], l = Math.sqrt(ex * ex + ey * ey) || 1;
                    x += ey / l * gg; y -= ex / l * gg;
                }
                GX[i] = x + ox; GY[i] = y + oy;
            }
            ctx.moveTo((GX[n - 1] + GX[0]) * 0.5, (GY[n - 1] + GY[0]) * 0.5);
            for (let i = 0; i < n; i++) {
                const j = i + 1 < n ? i + 1 : 0;
                ctx.quadraticCurveTo(GX[i], GY[i], (GX[i] + GX[j]) * 0.5, (GY[i] + GY[j]) * 0.5);
            }
            ctx.closePath();
        }
    }
    // Groupe courant : cerne, puis aplat (une seule teinte, ou ombre + partie éclairée).
    function inkGroup(ctx, ink, shade, light, k) {
        emit(ctx, DX, DY, W0, 0); ctx.fillStyle = ink; ctx.fill();
        emit(ctx, 0, 0, 0, 0); ctx.fillStyle = shade; ctx.fill();
        if (light) { emit(ctx, 0, 0, 0, k); ctx.fillStyle = light; ctx.fill(); }
    }
    // Liseré : trait ouvert le long des points de contrôle i0…i0+cnt−1 d'un sous-chemin (indices circulaires).
    function rimRun(ctx, s, i0, cnt) {
        const a = SS[s], n = (s + 1 < ns ? SS[s + 1] : np) - a;
        let i = a + (i0 % n), j = a + ((i0 + 1) % n);
        ctx.moveTo((BX[i] + BX[j]) * 0.5, (BY[i] + BY[j]) * 0.5);
        for (let c = 1; c < cnt - 1; c++) {
            i = a + ((i0 + c) % n); j = a + ((i0 + c + 1) % n);
            ctx.quadraticCurveTo(BX[i], BY[i], (BX[i] + BX[j]) * 0.5, (BY[i] + BY[j]) * 0.5);
        }
    }
    /* Segment osseux habillé : prof = [t, avant, arrière, …] ; l'« avant » est à droite
       d'un os orienté vers le bas. ca, cb : rondeur des bouts. k : part d'ombre propre. */
    function seg(ax, ay, bx, by, prof, ca, cb, k) {
        sub(k);
        const dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy) || 1e-6;
        const ux = dx / L, uy = dy / L, nx = uy, ny = -ux, n = prof.length;
        for (let i = 0; i < n; i += 3) { const t = prof[i], f = prof[i + 1]; pt(ax + dx * t + nx * f, ay + dy * t + ny * f); }
        let f = prof[n - 2], b = prof[n - 1], r = (f + b) * 0.62 * cb;
        if (r > 0) pt(bx + ux * r + nx * (f - b) * 0.5, by + uy * r + ny * (f - b) * 0.5);
        for (let i = n - 3; i >= 0; i -= 3) { const t = prof[i], g = prof[i + 2]; pt(ax + dx * t - nx * g, ay + dy * t - ny * g); }
        f = prof[1]; b = prof[2]; r = (f + b) * 0.62 * ca;
        if (r > 0) pt(ax - ux * r + nx * (f - b) * 0.5, ay - uy * r + ny * (f - b) * 0.5);
    }
    // Patte en moufle (sens horaire, comme les segments) : orteils ronds devant, talon rond,
    // semelle plate (posée, elle touche le sol sur toute sa longueur).
    const PWX = [1, 0.8, 0, -0.8, -1, -0.72, 0, 0.74], PWY = [0.05, 1, 1, 1, 0.1, -0.74, -1, -0.7];
    function paw(cx, cy, rx, ry, rot, k) {
        sub(k);
        const c = Math.cos(rot), s = Math.sin(rot);
        for (let i = 0; i < 8; i++) { const x = PWX[i] * rx, y = PWY[i] * ry; pt(cx + x * c - y * s, cy + x * s + y * c); }
    }

    // Squelette du chien dans son repère (U, y vers le bas) : épaule, hanche, genoux, carpes, pattes.
    let SX0 = 0, SY0 = 0, HX0 = 0, HY0 = 0, DCP = 1, DSP = 0;
    const DPC = new Float64Array(8), DJT = new Float64Array(16);
    const sfx = (x, y) => SX0 + x * DCP - y * DSP, sfy = (x, y) => SY0 + x * DSP + y * DCP;   // repère de l'épaule
    const hfx = (x, y) => HX0 + x * DCP - y * DSP, hfy = (x, y) => HY0 + x * DSP + y * DCP;   // repère de la hanche
    // part 0 : patte entière ; part 1 : sous le grasset / le coude (le haut est fondu dans le corps).
    function legShape(L, part, k) {
        const b = L * 4, hind = DL_HIND[L];
        const kx = DJT[b], ky = DJT[b + 1], dx = DJT[b + 2], dy = DJT[b + 3], cx = DPC[L * 2], cy = DPC[L * 2 + 1];
        if (!part) seg(hind ? HX0 : SX0, hind ? HY0 : SY0, kx, ky, hind ? P_FEM : P_HUM, 0.8, 1, k * 1.6);
        seg(kx, ky, dx, dy, hind ? P_TIB : P_RAD, 1, 1, k);
        seg(dx, dy, cx, cy, hind ? P_MET : P_PAS, 1, 0.6, k * 0.8);
        // la patte reste à plat tant qu'elle est posée (appui immobile), puis s'enroule en l'air
        paw(cx + 0.5, cy, 2.55, 1.9, DPA[L] * 0.55 * smooth(0.6, 2.6, DPY[L]), k * 0.9);
    }
    let BODY = 0, NECK = 0;
    function bodyShape(fl) {
        BODY = ns; sub(2.4);
        pt(hfx(-1, -9.4), hfy(-1, -9.4));
        pt(hfx(9, -9.8 - 1.2 * fl), hfy(9, -9.8 - 1.2 * fl));
        pt((hfx(18, -10.4) + sfx(-18, -11.0)) * 0.5, (hfy(18, -10.4) + sfy(-18, -11.0)) * 0.5 - 2.0 * fl);
        pt(sfx(-9, -11.4), sfy(-9, -11.4));
        pt(sfx(-3, -12.2), sfy(-3, -12.2));
        pt(sfx(3, -10.6), sfy(3, -10.6));
        pt(sfx(7.6, -4.4), sfy(7.6, -4.4));
        pt(sfx(8.8, 0.6), sfy(8.8, 0.6));
        pt(sfx(6.2, 6.0), sfy(6.2, 6.0));
        pt(sfx(-0.5, 10.0), sfy(-0.5, 10.0));
        pt(sfx(-8.5, 9.2), sfy(-8.5, 9.2));
        pt((sfx(-18, 6.0) + hfx(16, 1.6)) * 0.5, (sfy(-18, 6.0) + hfy(16, 1.6)) * 0.5 - 0.8 * fl);
        pt(hfx(11, 2.4), hfy(11, 2.4));
        pt(hfx(5, 4.2), hfy(5, 4.2));
        pt(hfx(-3.5, 5.6), hfy(-3.5, 5.6));
        pt(hfx(-8.0, 0.6), hfy(-8.0, 0.6));
        pt(hfx(-6.8, -5.8), hfy(-6.8, -5.8));
    }

    // Tête de pointer (repère : bout du cou, x vers la truffe, y vers le bas, unités U) :
    // crâne un peu bombé, stop marqué, long museau carré et profond, babines tombantes,
    // longues oreilles fines. Robe de la photo : tête noire, liste blanche du front à la
    // truffe qui s'élargit sur le devant du museau, lèvres et menton blancs.
    const DHD_B = [-3.8, 3.4,
        -5.6, 2.0, -6.2, -0.4, -5.8, -2.2,     // occiput
        -5.3, -5.0, -2.6, -6.9, 1.0, -7.0,     // sommet du crâne
        3.4, -7.1, 4.9, -6.4, 6.2, -5.0,       // front, stop
        7.2, -4.3, 11.0, -4.4, 14.4, -4.3,     // chanfrein
        16.2, -4.3, 17.6, -3.7, 17.8, -2.2,    // truffe
        18.0, -0.8, 17.6, 0.8, 16.7, 1.5,      // avant du museau
        14.6, 2.4, 11.0, 2.2, 9.2, 2.9,        // babine
        8.0, 3.7, 6.4, 3.8, 5.4, 2.7,          // coin des lèvres
        3.6, 3.6, -0.6, 4.8, -3.8, 3.4];       // joue, gorge
    const DHD = shapeB(DHD_B);
    const DJX = 4.8, DJY = 2.4;                              // charnière de la mâchoire
    const DJW = new Shape();
    DJW.moveTo(4.2, 2.0);
    DJW.bezierCurveTo(8.0, 2.6, 12.0, 2.3, 14.8, 2.5);
    DJW.bezierCurveTo(15.9, 2.7, 15.9, 4.0, 14.8, 4.4);
    DJW.bezierCurveTo(11.4, 5.2, 7.6, 5.3, 4.8, 4.5);
    DJW.bezierCurveTo(3.8, 4.1, 3.5, 2.7, 4.2, 2.0);
    DJW.closePath();
    /* Aplats de la tête, peints sous le masque de son contour (ici, un seul masque coûte moins
       cher que des aplats pré-découpés : le noir et la liste ne sont pas convexes) :
       le noir (crâne, œil, joue, côté du museau jusqu'au coin des lèvres) et la liste blanche,
       fine sur le front, large sur le chanfrein. */
    const DMASK = polyPath([-9, -10, 6.8, -10].concat(bezPoly([7.4, -5.6, 8.2, -3.6, 10.0, -1.2, 11.4, 0.6], 8), [13.0, 3.4, 13.0, 8, -9, 8]));
    const DBLZ = polyPath([-1.8, -10, 14, -10].concat(bezPoly([14, -2.6, 11.2, -3.0, 9.0, -3.4, 7.8, -4.1, 6.0, -5.2, 3.0, -6.4, -1.8, -6.9], 8)));
    const DEAR = new Shape();   // oreille tombante (attache en 0,0, pend vers +y)
    DEAR.moveTo(-1.8, -0.9);
    DEAR.bezierCurveTo(1.2, -1.9, 3.1, 1.2, 3.1, 5.6);
    DEAR.bezierCurveTo(3.1, 9.2, 1.7, 12.4, 0.2, 12.9);
    DEAR.bezierCurveTo(-1.4, 11.8, -2.4, 8.0, -2.4, 4.6);
    DEAR.bezierCurveTo(-2.4, 2.2, -2.7, 0.0, -1.8, -0.9);
    DEAR.closePath();
    const DEARS = new Path2D();  // ombre de l'oreille (bord arrière)
    DEARS.moveTo(-2.4, 4.6);
    DEARS.bezierCurveTo(-2.4, 8.0, -1.4, 11.8, 0.2, 12.9);
    DEARS.bezierCurveTo(-0.6, 9.6, -0.9, 6.4, -0.6, 2.4);
    DEARS.closePath();
    const DHRIM = new Path2D();  // liseré de lune : nuque et crâne (tracé avant l'oreille)
    DHRIM.moveTo(-4.6, 2.6); DHRIM.bezierCurveTo(-5.8, 1.2, -6.1, -0.6, -5.7, -2.4);
    DHRIM.bezierCurveTo(-5.2, -5.0, -2.6, -6.8, 1.6, -6.9);
    const DOGHS = 1.18;   // tête un peu plus grosse que nature (charme « dessin animé »)

    const DWF = { t: -1e9, w: 1 };   // engagement des pattes du chien (montée limitée, voir rateUp)
    function dog(ctx, o) {
        const U = o.U, P = palette(o.pal), ink = o.pal.ink, t = o.t || 0;
        const det = U >= 0.72 ? 2 : U >= 0.5 ? 1 : 0;
        const s = clamp(o.s || 0, 0, 1), dir = o.dir < 0 ? -1 : 1, u = fract((o.ph || 0) / TAU);
        const wg = smooth(0.02, 0.4, s), rest = 1 - wg;
        const br = Math.sin(t * 3.1), pant = Math.sin(t * 15);   // souffle lent, halètement
        // Le corps descend (enveloppe lissée) pour qu'aucune patte posée ne flotte (voir dogPose).
        const drop = dogPose(u, s, rateUp(DWF, dogWF(s), t));
        // Saut (lift) : en l'air, les pattes se replient sous le ventre (pose groupée de la suspension)
        // au lieu de rester tendues comme à l'arrêt.
        const air = smooth(0.5, 6, (o.lift || 0) / U);
        if (air > 0) for (let L = 0; L < 4; L++) { DPX[L] = lerp(DPX[L], GPX[L], air); DPY[L] = lerp(DPY[L], GPY[L], air); DPA[L] = lerp(DPA[L], GPA[L], air); }
        BS[3] += (0.3 * br + 0.14 * pant) * rest - drop; BS[5] += 0.12 * br * rest - drop;
        DCP = Math.cos(-BS[1]); DSP = Math.sin(-BS[1]);
        SX0 = BS[2]; SY0 = -BS[3]; HX0 = BS[4]; HY0 = -BS[5];
        for (let L = 0; L < 4; L++) {
            const hind = DL_HIND[L], a = DPA[L], l = (hind ? H3 : F3) - 2.2;
            const cx = DPX[L] + 0.6, cy = -(DPY[L] + 2.0);
            DPC[L * 2] = cx; DPC[L * 2 + 1] = cy;
            const dx = cx - Math.sin(a) * l, dy = cy - Math.cos(a) * l;
            DJT[L * 4 + 2] = dx; DJT[L * 4 + 3] = dy;
            const k = ik(hind ? HX0 : SX0, hind ? HY0 : SY0, dx, dy, hind ? H1 : F1, hind ? H2 : F2, hind ? -1 : 1);
            DJT[L * 4] = k.x; DJT[L * 4 + 1] = k.y;
        }
        // Cou, tête, oreilles, queue.
        const fl = BS[0];
        const elev = lerp(0.95 + 0.03 * br, 0.56 + 0.07 * Math.cos(TAU * (u - 0.1)), wg) + BS[1];
        const nrx = sfx(1.5, -6.5), nry = sfy(1.5, -6.5);
        const hjx = nrx + Math.cos(elev) * 15.5, hjy = nry - Math.sin(elev) * 15.5;
        const hda = lerp(0.2, 0.3, wg) + 0.04 * Math.sin(TAU * u) * wg - BS[1] * 0.5;
        const open = lerp(0.62 + 0.16 * pant, 0.8 + 0.08 * Math.sin(TAU * 2 * u), wg);
        // oreilles : pendantes au repos ; au galop, rejetées en arrière avec un temps de retard sur la
        // tête (au plus bas quand la tête est au plus haut, u ≈ 0.07 ; au plus haut quand elle plonge),
        // et qui battent au vent (2 à 3 battements par seconde, d'autant plus amples que le chien va
        // vite) ; rejetée en arrière, l'oreille flotte et s'allonge au lieu de pendre
        const flap = Math.sin(t * 16.5 + TAU * u) + 0.4 * Math.sin(t * 27 + 1.3);
        const earA = lerp(0.2 + 0.04 * Math.sin(t * 2.3), 0.64 + 0.2 * Math.sin(TAU * u - 2.0) + 0.15 * s * flap, wg);
        const earS = lerp(1, 1.06 + 0.06 * Math.sin(TAU * u - 2.6) + 0.03 * s * flap, wg);
        // queue : au repos elle remue de côté (vue de profil, elle monte, descend et raccourcit quand
        // elle passe vers nous ou derrière ; le bout suit avec retard), au galop elle file à l'horizontale
        const sw = Math.sin(t * 11), sw2 = Math.sin(t * 11 - 0.9);
        const tailE = lerp(0.55 + 0.3 * sw, 0.16 + 0.12 * Math.sin(TAU * u + 1.4), wg);
        const t0x = hfx(-6.8, -5.6), t0y = hfy(-6.8, -5.6), tl1 = 10 * (1 - 0.2 * rest * sw * sw), tl2 = 10 * (1 - 0.3 * rest * sw2 * sw2);
        const t1x = t0x - Math.cos(tailE) * tl1, t1y = t0y - Math.sin(tailE) * tl1;
        const tE2 = tailE + 0.16 + 0.35 * rest + 0.12 * sw2 * rest;
        const t2x = t1x - Math.cos(tE2) * tl2, t2y = t1y - Math.sin(tE2) * tl2;
        const W = col(P, 'dogW');
        const rk = det > 0 ? rimK(P) : 0, rw = Math.max(1, 1.1 / U);

        let low = 1e9;
        for (let L = 0; L < 4; L++) low = Math.min(low, DPY[L]);
        ctx.save();
        shadow(ctx, o.x, o.gy, (25 - Math.min(7, low * 0.6)) * U, 2.6 * U, 0.28 - Math.min(0.14, low * 0.02), ink);
        ctx.translate(o.x, o.gy - (o.lift || 0));
        ctx.scale(dir * U, U);
        ctx.translate(0, -DLIFT);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (s > 0.7 && det > 1) speedLines(ctx, HX0 - 10, -44, -18, 3, 18, 1, (s - 0.7) * 1.6, (o.ph || 0) + 2.1, 1.5, 12, P.rim);
        // pattes éloignées (dans l'ombre)
        begin(); legShape(1, 0, 0); inkGroup(ctx, ink, W.f, null, 0);
        begin(); legShape(3, 0, 0); inkGroup(ctx, ink, W.f, null, 0);
        // queue, oreille éloignée (au vent)
        dogTail(ctx, t0x, t0y, t1x, t1y, t2x, t2y, W, ink, rk, rw, P);
        const ea = smooth(0.15, 0.45, wg);   // elle apparaît en fondu (et en s'allongeant) quand le chien accélère
        if (ea > 0.01) {
            ctx.save(); ctx.globalAlpha = ea; ctx.translate(hjx, hjy); ctx.rotate(hda); ctx.scale(DOGHS, DOGHS); ctx.translate(-2.8, -4.6); ctx.rotate(earA + 0.2); ctx.scale(1, earS * lerp(0.7, 1, ea));
            inked(ctx, DEAR, col(P, 'dogE').s, ink);
            ctx.restore();
        }
        // bas des pattes proches (le haut se fond dans le corps)
        begin(); legShape(2, 1, 1); inkGroup(ctx, ink, W.s, W.l, 0.62);
        begin(); legShape(0, 1, 1); inkGroup(ctx, ink, W.s, W.l, 0.62);
        // corps, cou, cuisse et bras proches : une seule masse cernée, ombrée en bas-arrière
        begin();
        bodyShape(fl);
        NECK = ns; seg(nrx, nry, hjx, hjy, P_DNECK, 0.6, 0.6, 1.0);
        seg(HX0, HY0, DJT[0], DJT[1], P_FEM, 0.8, 1, 1.5);
        seg(SX0, SY0, DJT[8], DJT[9], P_HUM, 0.8, 1, 1.0);
        inkGroup(ctx, ink, W.s, W.l, 1);
        // plis de la cuisse et du coude proches
        const hkx = DJT[0], hky = DJT[1], ekx = DJT[8], eky = DJT[9];
        if (det > 0) {
            ctx.strokeStyle = ink; ctx.lineWidth = 1.1;
            // cuisse : seulement quand le fémur descend (porté vers l'avant, le pli monterait sur la croupe
            // et le dos comme une cicatrice) ; il s'estompe au lieu de disparaître d'un coup
            const fdx = hkx - HX0, fdy = hky - HY0, fln = Math.sqrt(fdx * fdx + fdy * fdy) || 1, fnx = fdy / fln, fny = -fdx / fln;
            const ka = smooth(0.45, 0.75, fdy / fln);
            if (ka > 0.01) {
                ctx.globalAlpha = ka; ctx.beginPath();
                ctx.moveTo(HX0 + fdx * 0.12 + fnx * 6.0, HY0 + fdy * 0.12 + fny * 6.0);
                ctx.quadraticCurveTo(HX0 + fdx * 0.62 + fnx * 5.2, HY0 + fdy * 0.62 + fny * 5.2, hkx + fnx * 3.0, hky + fny * 3.0);
                ctx.stroke();
            }
            // coude : seulement quand le bras descend (replié vers l'arrière, le pli barrerait le poitrail)
            const edx = ekx - SX0, edy = eky - SY0, eln = Math.sqrt(edx * edx + edy * edy) || 1, enx = -edy / eln, eny = edx / eln;
            const kb = smooth(0.52, 0.72, edy / eln);
            if (kb > 0.01) {
                ctx.globalAlpha = kb; ctx.beginPath();
                ctx.moveTo(SX0 + edx * 0.5 + enx * 4.2, SY0 + edy * 0.5 + eny * 4.2);
                ctx.quadraticCurveTo(SX0 + edx * 0.8 + enx * 3.7, SY0 + edy * 0.8 + eny * 3.7, ekx + enx * 2.6, eky + eny * 2.6);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }
        // harnais en X bleu clair : collier, plastron, sangle de flanc qui remonte en X sur le dos,
        // dossière jusqu'à l'anneau de retour au-dessus de la croupe (la laisse s'y accroche)
        const rgx = hfx(-1.0, -11.0), rgy = hfy(-1.0, -11.0);
        const mbx = (hfx(18, -10.6) + sfx(-18, -11.2)) * 0.5, mby = (hfy(18, -10.6) + sfy(-18, -11.2)) * 0.5 - 2.0 * fl;
        const xcx = sfx(-15.5, -11.4), xcy = sfy(-15.5, -11.4) - 1.2 * fl;   // croisement du X sur le dos
        ctx.beginPath();
        ctx.moveTo(sfx(0.8, -11.4), sfy(0.8, -11.4)); ctx.quadraticCurveTo(sfx(6.6, -7.8), sfy(6.6, -7.8), sfx(8.4, -1.6), sfy(8.4, -1.6));
        ctx.quadraticCurveTo(sfx(8.2, 3.4), sfy(8.2, 3.4), sfx(5.4, 7.6), sfy(5.4, 7.6));
        ctx.moveTo(sfx(-4.6, 9.0), sfy(-4.6, 9.0)); ctx.quadraticCurveTo(sfx(-9.6, -1.0), sfy(-9.6, -1.0), xcx, xcy);
        ctx.moveTo(sfx(-1.0, -12.0), sfy(-1.0, -12.0)); ctx.quadraticCurveTo(sfx(-8.0, -12.4), sfy(-8.0, -12.4), xcx, xcy);
        ctx.quadraticCurveTo(mbx, mby, rgx, rgy);
        ctx.strokeStyle = ink; ctx.lineWidth = 3.5; ctx.stroke();
        ctx.strokeStyle = col(P, 'harness').l; ctx.lineWidth = 1.9; ctx.stroke();
        ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(rgx, rgy, 1.95, 0, TAU); ctx.fill();
        ctx.fillStyle = col(P, 'metal').l; ctx.beginPath(); ctx.arc(rgx, rgy, 1.05, 0, TAU); ctx.fill();
        // liseré de lune (crépuscule, nuit) : croupe, dos, encolure
        if (rk) {
            ctx.beginPath(); rimRun(ctx, BODY, 15, 8); rimRun(ctx, NECK, 0, 4);
            ctx.globalAlpha = rk; ctx.strokeStyle = P.rim; ctx.lineWidth = rw; ctx.stroke(); ctx.globalAlpha = 1;
        }
        // tête
        dogHead(ctx, hjx, hjy, hda, earA, earS, open, wg, s, t, u, P, ink, det, rk, rw);
        ctx.restore();
        const ex = 3.8 * DOGHS, ey = -2.7 * DOGHS;   // l'œil, dans le repère de la tête
        const hx = hjx + Math.cos(hda) * ex - Math.sin(hda) * ey, hy = hjy + Math.sin(hda) * ex + Math.cos(hda) * ey;
        return {
            harness: { x: o.x + dir * rgx * U, y: o.gy - (o.lift || 0) + (rgy - DLIFT) * U },
            head: { x: o.x + dir * hx * U, y: o.gy - (o.lift || 0) + (hy - DLIFT) * U }
        };
    }

    // Queue fine et effilée : gélules le long d'une courbe quadratique (cerne, ombre, lumière).
    function dogTail(ctx, x0, y0, x1, y1, x2, y2, W, ink, rk, rw, P) {
        const N = 6;
        for (let pass = 0; pass < 3; pass++) {
            const k = pass === 2 ? 0.5 : 0, g = pass === 0 ? W0 : -k;
            const ox = pass === 0 ? DX : LSX * k, oy = pass === 0 ? DY : LSY * k;
            ctx.beginPath();
            let px = x0, py = y0, pr = 2.5;
            for (let i = 1; i <= N; i++) {
                const v = i / N, iv = 1 - v;
                const qx = iv * iv * x0 + 2 * iv * v * x1 + v * v * x2, qy = iv * iv * y0 + 2 * iv * v * y1 + v * v * y2;
                const r = lerp(2.5, 0.45, v);
                cap(ctx, px + ox, py + oy, Math.max(0.05, pr + g), qx + ox, qy + oy, Math.max(0.05, r + g));
                px = qx; py = qy; pr = r;
            }
            ctx.fillStyle = pass === 0 ? ink : pass === 1 ? W.s : W.l; ctx.fill();
        }
        if (rk) {
            ctx.beginPath(); ctx.moveTo(x0 + 0.4, y0 - 2.3); ctx.quadraticCurveTo(x1, y1 - 1.7, lerp(x1, x2, 0.7), lerp(y1, y2, 0.7) - 0.8);
            ctx.globalAlpha = rk; ctx.strokeStyle = P.rim; ctx.lineWidth = rw; ctx.stroke(); ctx.globalAlpha = 1;
        }
    }

    function dogHead(ctx, x, y, rot, earA, earS, open, tb, s, t, u, P, ink, det, rk, rw) {
        const B = col(P, 'dogB'), W = col(P, 'dogW');
        ctx.save();
        ctx.translate(x, y); ctx.rotate(rot); ctx.scale(DOGHS, DOGHS);
        // intérieur de la bouche, entre la babine et la mâchoire qui s'ouvre
        const ja = open * 0.3, cj = Math.cos(ja), sj = Math.sin(ja);
        ctx.fillStyle = col(P, 'mouth').l;
        ctx.beginPath(); ctx.moveTo(4.6, 1.9); ctx.lineTo(16.2, 1.5);
        ctx.lineTo(DJX + 10.8 * cj - 0.4 * sj, DJY + 10.8 * sj + 0.4 * cj);
        ctx.lineTo(DJX - 0.4 * cj - 0.4 * sj, DJY - 0.4 * sj + 0.4 * cj);
        ctx.closePath(); ctx.fill();
        // mâchoire inférieure
        ctx.save(); ctx.translate(DJX, DJY); ctx.rotate(ja); ctx.translate(-DJX, -DJY);
        inked(ctx, DJW, W.l, ink);
        ctx.fillStyle = W.s; ctx.beginPath(); ctx.moveTo(4.8, 4.5); ctx.bezierCurveTo(7.6, 5.3, 11.4, 5.2, 14.8, 4.4); ctx.bezierCurveTo(11.4, 4.4, 7.6, 4.3, 4.6, 3.6); ctx.closePath(); ctx.fill();
        ctx.restore();
        // langue : pend au repos (halètement), flotte vers l'arrière au galop
        if (open > 0.3) {
            const fl = Math.sin(t * 15 + 1) * 0.9 * s;
            const rx = 10.4, ry = 2.6 + ja * 6;
            const mx = lerp(12.4, 8.6, tb), my = lerp(6.4, 6.6, tb) + fl * 0.3;
            const ex = lerp(12.2, 4.6 + fl, tb), ey = lerp(9.2, 7.6 + fl * 0.6, tb);
            ctx.beginPath();
            ctx.moveTo(rx - 1.8, ry);
            ctx.quadraticCurveTo(mx - 2.0, my - 0.4, ex - 1.2, ey);
            ctx.quadraticCurveTo(ex - 0.2, ey + 1.9, ex + 1.4, ey + 0.6);
            ctx.quadraticCurveTo(mx + 1.6, my + 1.0, rx + 1.8, ry);
            ctx.closePath();
            ctx.lineWidth = 1.6; ctx.strokeStyle = ink; ctx.stroke();
            ctx.fillStyle = col(P, 'tongue').l; ctx.fill();
            if (det > 1) { ctx.strokeStyle = col(P, 'tongue').s; ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(rx, ry + 0.8); ctx.quadraticCurveTo(mx, my + 0.3, ex + 0.2, ey + 0.4); ctx.stroke(); }
        }
        // crâne et museau : blanc, masque noir, liste blanche ; ombre sous la joue et sous la babine
        inked(ctx, DHD, W.l, ink);
        ctx.save(); ctx.clip(DHD.path);
        ctx.fillStyle = B.l; ctx.fill(DMASK);
        ctx.fillStyle = W.l; ctx.fill(DBLZ);
        if (det > 0) {   // ombre sous la joue (sur le noir), sous la babine (sur le blanc), lustre du crâne
            ctx.fillStyle = B.s; ctx.beginPath(); ctx.ellipse(-3.2, 4.0, 6.8, 4.0, 0.3, 0, TAU); ctx.fill();
            ctx.fillStyle = W.s; ctx.beginPath(); ctx.ellipse(13.6, 3.7, 5.0, 1.7, -0.05, 0, TAU); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.beginPath(); ctx.ellipse(0.4, -5.6, 5.4, 1.9, -0.06, 0, TAU); ctx.fill();
        }
        ctx.restore();
        // truffe
        ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(16.4, -2.15, 2.1, 1.9, 0.15, 0, TAU); ctx.fill();
        ctx.fillStyle = col(P, 'nose').l; ctx.beginPath(); ctx.ellipse(16.6, -2.7, 1.65, 1.5, 0.15, 0, TAU); ctx.fill();
        if (det > 1) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(16.2, -3.4, 0.45, 0, TAU); ctx.fill(); }
        // coin de la bouche qui sourit
        if (det > 0) {
            ctx.strokeStyle = ink; ctx.lineWidth = 0.9;
            ctx.beginPath(); ctx.moveTo(6.1, 2.8); ctx.quadraticCurveTo(4.9, 2.5, 4.4, 1.3); ctx.stroke();
        }
        // œil : blanc pour se lire sur le noir, pupille vers l'avant, reflet ; sourcil clair
        const blink = tb < 0.5 && fract(t / 3.3 + 0.6) < 0.04;
        const ex = 3.8, ey = -2.7;
        if (blink) {
            ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(ex - 1.7, ey + 0.2); ctx.quadraticCurveTo(ex, ey + 1.1, ex + 1.8, ey + 0.1); ctx.stroke();
        } else {   // œil rond, sans paupière : au galop comme au repos, le chien a l'air ravi
            ctx.fillStyle = col(P, 'eye').l; ctx.beginPath(); ctx.ellipse(ex, ey, 1.85, 1.75, -0.1, 0, TAU); ctx.fill();
            ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(ex + 0.6, ey + 0.1, 1.1, 1.28, 0, 0, TAU); ctx.fill();
            if (det > 1) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 1.0, ey - 0.45, 0.42, 0, TAU); ctx.fill(); }
        }
        if (det > 1) {   // sourcil clair, relevé (plus encore au repos) : jamais froncé
            const bb = lerp(-0.4, -0.15, tb);
            ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.75;
            ctx.beginPath(); ctx.moveTo(ex - 2.0, ey - 2.4 - bb * 0.2); ctx.quadraticCurveTo(ex, ey - 3.3 - bb * 0.3, ex + 2.0, ey - 2.6 + bb * 0.7); ctx.stroke();
        }
        // liseré de lune sur la nuque, puis l'oreille proche par-dessus (brun-noir plus clair que le
        // masque, bord avant lustré : elle se détache du noir de la tête)
        if (rk) { ctx.globalAlpha = rk; ctx.strokeStyle = P.rim; ctx.lineWidth = rw / DOGHS; ctx.stroke(DHRIM); ctx.globalAlpha = 1; }
        ctx.save();
        ctx.translate(-1.8, -4.1); ctx.rotate(earA); ctx.scale(1, earS);
        inked(ctx, DEAR, col(P, 'dogE').l, ink);
        if (det > 0) {
            ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(0.2, -0.6); ctx.bezierCurveTo(2.4, 0.6, 2.9, 3.4, 2.8, 6.4); ctx.stroke();
        }
        ctx.restore();
        ctx.restore();
    }

    /* =============================== CaniVTT =============================== */
    // VTT (roues 27,5 pouces), antenne de caniVTT (seulement si un chien tire le vélo), plaque 142
    // sur le cintre. Le point renvoyé (bar) reste la pointe de l'antenne, même sans elle.
    const BR = 19.5, BWB = 31;                       // rayon du pneu, demi-empattement
    const BRY = -(BR + 1.55);                        // centre des roues : le pneu cerné touche le sol
    const BB = { x: -5, y: BRY + 2.6 }, CRANK = 8.5;
    const BHIP = { x: -18, y: -65 }, BLEAN = 0.86;
    // À l'arrêt : bassin glissé hors de la selle au-dessus du tube horizontal, buste redressé,
    // pied proche posé à plat au sol devant le pédalier (jambe presque tendue).
    const BSTOP = { x: -4.5, y: -59.5 }, BSTOP_LEAN = 0.5, BSTOP_AX = BB.x + 12;
    const BGRIP = { x: 27.4, y: -64.2 };
    const BTIP = { x: 45, y: -75 };                  // pointe de l'antenne (la laisse s'y accroche)
    const BSPIN = STRIDE / 0.8 / TAU / (BR + 1.2);   // rotation de roue par radian de pédalier (roule sans glisser)
    // Cadre : tubes [x0, y0, x1, y1], tracés au trait (tout le cerne d'abord, puis les couleurs).
    const HTX = 24.6, HTY = -57.5, HBX = 27.6, HBY = -46.5, STX = -15.6, STY = -57.5;
    const T_MAIN = [-BWB, BRY, BB.x, BB.y,   BB.x, BB.y, STX + 1.2, STY + 4.5,   STX + 1.6, STY + 6.5, -BWB, BRY,
        STX + 1.0, STY + 4.0, HTX - 0.4, HTY + 2.4,   BB.x, BB.y, HBX - 0.6, HBY - 1.4];
    const T_HEADT = [HBX, HBY, HTX, HTY], T_FORK = [HBX - 0.4, HBY - 1, BWB, BRY];
    const T_POST = [STX + 1.2, STY + 4.5, STX, STY,   HTX, HTY, HTX + 3.8, HTY - 3.2,   HTX + 3.8, HTY - 3.2, BGRIP.x + 0.6, BGRIP.y];
    function tubes(ctx, a) { for (let i = 0; i < a.length; i += 4) { ctx.moveTo(a[i], a[i + 1]); ctx.lineTo(a[i + 2], a[i + 3]); } }
    const _f = { brow: 0, smile: 0, open: 0, happy: 0, eye: 1 };
    function cyclist(ctx, o) {
        const U = o.U, P = palette(o.pal), ink = o.pal.ink, V = VARIANTS[0];
        const det = U >= 0.72 ? 2 : U >= 0.5 ? 1 : 0;
        const ph = o.ph || 0, s = clamp(o.s || 0, 0, 1);
        const st = 1 - smooth(0, 0.08, s);           // 1 = arrêté, pied proche à terre
        const ca = ph;
        const p1x = BB.x + Math.cos(ca) * CRANK, p1y = BB.y + Math.sin(ca) * CRANK;
        const p2x = BB.x - Math.cos(ca) * CRANK, p2y = BB.y - Math.sin(ca) * CRANK;
        const lean = lerp(BLEAN, BSTOP_LEAN, st), c = Math.cos(lean), sn = Math.sin(lean);
        const bob = Math.sin(ph * 2) * 0.35 * s;
        const hipx = lerp(BHIP.x, BSTOP.x, st), hipy = lerp(BHIP.y, BSTOP.y, st) + bob;
        let t = tpt(0.4, -30.6, c, sn, 1, 1, 1); const shx = hipx + t.x, shy = hipy + t.y;
        t = tpt(-1.4, -31.2, c, sn, 1, 1, 1); const sh2x = hipx + t.x, sh2y = hipy + t.y;
        t = tpt(1.2, -33.8, c, sn, 1, 1, 1); const nkx = hipx + t.x, nky = hipy + t.y;
        const spin = ph * BSPIN;
        // pieds sur les pédales : l'axe sous l'avant-pied, le talon descend en haut du tour ;
        // à l'arrêt, le pied proche quitte sa pédale et se pose à plat au sol
        let fa1 = -0.1 + 0.18 * Math.sin(ca + 0.6);
        const fa2 = -0.1 + 0.18 * Math.sin(ca + PI + 0.6);
        let an1x = p1x - (7.6 * Math.cos(fa1) + 5.6 * Math.sin(fa1)), an1y = p1y - (-7.6 * Math.sin(fa1) + 5.6 * Math.cos(fa1));
        if (st > 0) { an1x = lerp(an1x, BSTOP_AX, st); an1y = lerp(an1y, -AH, st); fa1 = lerp(fa1, 0, st); }
        const an2x = p2x - (7.6 * Math.cos(fa2) + 5.6 * Math.sin(fa2)), an2y = p2y - (-7.6 * Math.sin(fa2) + 5.6 * Math.cos(fa2));
        let k = ik(hipx, hipy, an1x, an1y, TH, SH, -1); const k1x = k.x, k1y = k.y;
        k = ik(hipx - 0.9, hipy - 0.3, an2x, an2y, TH, SH, -1); const k2x = k.x, k2y = k.y;
        k = ik(shx, shy, BGRIP.x, BGRIP.y, UA, FA + 1.6, 1); const elx = k.x, ely = k.y;
        k = ik(sh2x, sh2y, BGRIP.x - 1.6, BGRIP.y - 0.6, UA, FA + 1.6, 1); const el2x = k.x, el2y = k.y;
        const w1 = FA / (FA + 1.6); // le poignet, le poing serre la poignée
        const w1x = elx + (BGRIP.x - elx) * w1, w1y = ely + (BGRIP.y - ely) * w1;
        const w2x = el2x + (BGRIP.x - 1.6 - el2x) * w1, w2y = el2y + (BGRIP.y - 0.6 - el2y) * w1;
        const hr = lerp(0.26, 0.14, st);
        const hx = nkx + Math.sin(hr) * 12.4 + Math.cos(hr) * 1.2, hy = nky - Math.cos(hr) * 12.4 + Math.sin(hr) * 1.2;
        const f = _f;
        f.brow = lerp(0.45, 0.05, st); f.smile = lerp(0.3, 0.7, st); f.open = 0.4 * s; f.happy = 0; f.eye = fract((o.t || 0) / 3.7 + 0.3) < 0.035 ? 0 : 1;
        const dir = o.dir < 0 ? -1 : 1, rk = det > 0 ? rimK(P) : 0, rw = Math.max(1, 1.1 / U);
        RK = rk * RIMB; RKW = rw;

        ctx.save();
        shadow(ctx, o.x, o.gy, 44 * U, 2.6 * U, 0.26, ink);
        ctx.translate(o.x, o.gy);
        ctx.scale(dir, 1);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (s > 0.7 && det > 1) speedLines(ctx, -52 * U, -78 * U, -14 * U, 3, 30, U, (s - 0.7) * 1.8, ph, 1.2, 16, P.rim);
        ctx.scale(U, U);
        // bras et jambe éloignés, manivelle éloignée
        arm(ctx, sh2x, sh2y, el2x, el2y, w2x, w2y, 1, false, V, P, ink, det);
        leg(ctx, hipx - 0.9, hipy - 0.3, k2x, k2y, an2x, an2y, fa2, 1, false, V, P, ink, det);
        const mt = col(P, 'metal'), dk = col(P, 'dark'), fr = col(P, 'frame');
        ctx.strokeStyle = ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(BB.x, BB.y); ctx.lineTo(p2x, p2y); ctx.stroke();   // manivelle éloignée, dans l'ombre
        // roues
        wheels(ctx, spin, s, P, ink, det);
        // cadre : cerne de tous les tubes, puis tubes orange, douille, fourche, tige de selle et potence
        ctx.strokeStyle = ink;
        ctx.lineWidth = 6.2; ctx.beginPath(); tubes(ctx, T_MAIN); tubes(ctx, T_HEADT); tubes(ctx, T_FORK); ctx.stroke();
        ctx.lineWidth = 4.0; ctx.beginPath(); tubes(ctx, T_POST); ctx.stroke();
        ctx.strokeStyle = fr.l; ctx.lineWidth = 3.4; ctx.beginPath(); tubes(ctx, T_MAIN); tubes(ctx, T_HEADT); ctx.stroke();
        ctx.strokeStyle = dk.l; ctx.lineWidth = 3.2; ctx.beginPath(); tubes(ctx, T_FORK); ctx.stroke();
        ctx.lineWidth = 1.9; ctx.beginPath(); tubes(ctx, T_POST); ctx.stroke();
        if (det > 0) { // reflets sur le cadre et le haut des pneus, plongeur de fourche
            ctx.beginPath(); ctx.moveTo(STX + 4, STY + 3.4); ctx.lineTo(HTX - 4, HTY + 1.6); ctx.moveTo(BB.x + 6, BB.y - 6.2); ctx.lineTo(HBX - 6, HBY - 4.6);
            for (let k = -1; k <= 1; k += 2) { const x = k * BWB; ctx.moveTo(x + Math.cos(-2.4) * (BR - 1.6), BRY + Math.sin(-2.4) * (BR - 1.6)); ctx.arc(x, BRY, BR - 1.6, -2.4, -1.2); }
            ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.8; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(lerp(HBX, BWB, 0.08), lerp(HBY, BRY, 0.08)); ctx.lineTo(lerp(HBX, BWB, 0.5), lerp(HBY, BRY, 0.5));
            ctx.strokeStyle = mt.l; ctx.lineWidth = 1.7; ctx.stroke();
        }
        // selle
        ctx.beginPath(); ctx.moveTo(STX - 8, STY - 1.6); ctx.quadraticCurveTo(STX - 2, STY - 4.4, STX + 6, STY - 2.4); ctx.lineTo(STX + 4, STY + 0.2); ctx.quadraticCurveTo(STX - 2, STY + 0.2, STX - 7.6, STY); ctx.closePath();
        ctx.lineWidth = LW; ctx.strokeStyle = ink; ctx.stroke(); ctx.fillStyle = dk.l; ctx.fill();
        // plaque de cadre 142
        if (det > 0) {
            ctx.save(); ctx.translate(HTX + 6.2, HTY - 0.6); ctx.rotate(0.12);
            ctx.fillStyle = ink; ctx.fillRect(-0.6, -3.6, 9.4, 7.6);
            ctx.fillStyle = col(P, 'white').l; ctx.fillRect(0, -3.0, 8.2, 6.4);
            ctx.fillStyle = col(P, 'red').l; ctx.fillRect(0, -3.0, 8.2, 1.1);
            if (det > 1) {
                if (dir < 0) { ctx.translate(8.0, 0); ctx.scale(-1, 1); }
                ctx.strokeStyle = ink; ctx.lineWidth = 0.7; ctx.beginPath();
                ctx.moveTo(1.0, -0.8); ctx.lineTo(1.5, -1.3); ctx.lineTo(1.5, 2.4);
                ctx.moveTo(3.6, -1.3); ctx.lineTo(2.5, 1.0); ctx.lineTo(4.3, 1.0); ctx.moveTo(3.9, 0); ctx.lineTo(3.9, 2.4);
                ctx.moveTo(5.0, -0.7); ctx.quadraticCurveTo(5.4, -1.5, 6.1, -1.3); ctx.quadraticCurveTo(6.9, -0.9, 6.3, 0.1); ctx.lineTo(5.0, 2.4); ctx.lineTo(6.9, 2.4);
                ctx.stroke();
            }
            ctx.restore();
        }
        // antenne de caniVTT (tige souple vers l'avant) : seulement si un chien tire le vélo
        // (o.antenna === false : vélo du triathlon, sans chien ni laisse)
        if (o.antenna !== false) {
            ctx.beginPath(); ctx.moveTo(HTX + 1.6, HTY - 1.6); ctx.quadraticCurveTo(33, -77, BTIP.x, BTIP.y);
            ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = dk.s; ctx.lineWidth = 1.0; ctx.stroke();
            ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(BTIP.x, BTIP.y, 1.9, 0, TAU); ctx.fill();
            ctx.fillStyle = mt.l; ctx.beginPath(); ctx.arc(BTIP.x, BTIP.y, 1.0, 0, TAU); ctx.fill();
        }
        // plateau
        ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(BB.x, BB.y, 5.6, 0, TAU); ctx.fill();
        ctx.fillStyle = mt.s; ctx.beginPath(); ctx.arc(BB.x, BB.y, 4.3, 0, TAU); ctx.fill();
        ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(BB.x, BB.y, 1.4, 0, TAU); ctx.fill();
        // cou, torse, tête
        ctx.beginPath(); cap(ctx, nkx + DX, nky + DY, 4.1 + W0, hx - 0.6 + DX, hy + 6.4 + DY, 3.7 + W0); ctx.fillStyle = ink; ctx.fill();
        ctx.beginPath(); cap(ctx, nkx, nky, 4.1, hx - 0.6, hy + 6.4, 3.7); ctx.fillStyle = col(P, V.skin).s; ctx.fill();
        ctx.save();
        ctx.translate(hipx, hipy); ctx.rotate(lean);
        torso(ctx, P, ink, V, det, false, false);
        if (rk) rim(ctx, TRIM, P, rk * RIMB, rw);
        ctx.restore();
        drawHead(ctx, hx, hy, hr, 1, P, ink, V, f, det, 'helm');
        if (rk) { ctx.save(); ctx.translate(hx, hy); ctx.rotate(hr); ctx.scale(HS, HS); rim(ctx, HRIMH, P, rk, rw / HS); ctx.restore(); }
        leg(ctx, hipx, hipy, k1x, k1y, an1x, an1y, fa1, 1, true, V, P, ink, det);
        // manivelle et pédale proches
        ctx.strokeStyle = ink; ctx.lineWidth = 3.0; ctx.beginPath(); ctx.moveTo(BB.x, BB.y); ctx.lineTo(p1x, p1y); ctx.stroke();
        ctx.strokeStyle = mt.l; ctx.lineWidth = 1.3; ctx.stroke();
        arm(ctx, shx, shy, elx, ely, w1x, w1y, 1, true, V, P, ink, det);
        ctx.restore();
        RK = 0;
        return { bar: { x: o.x + dir * BTIP.x * U, y: o.gy + BTIP.y * U } };
    }
    /* Les deux roues ensemble, un chemin par couleur : cerne du pneu et moyeux, pneus, jantes,
       rayons. Au-delà d'environ deux tours de pédalier par seconde, les rayons sembleraient tourner
       à l'envers (effet stroboscopique à 60 images/s) : ils s'effacent dans un voile clair barré de
       deux arcs de vitesse fixes. (Pas de crampons : noyés dans le cerne du pneu, ils ne dépassaient
       que d'un dixième d'unité, invisibles, pour 28 arcs de plus par image.) */
    function wheels(ctx, spin, s, P, ink, det) {
        const mt = col(P, 'metal'), R = BR, y = BRY;
        const blur = smooth(0.45, 0.65, s);
        // pneus (de la teinte du cerne : à cette taille, pneu et cerne se confondent) et moyeux, d'un
        // seul remplissage
        ctx.beginPath();
        for (let k = -1; k <= 1; k += 2) {
            const x = k * BWB, ox = x + DX, oy = y + DY * 0.6;
            ctx.moveTo(ox + R + 1.2, oy); ctx.arc(ox, oy, R + 1.2, 0, TAU);
            ctx.moveTo(x + R - 5.4, y); ctx.arc(x, y, R - 5.4, 0, TAU, true);
            hexa(ctx, x, y, 2.4);
        }
        ctx.fillStyle = ink; ctx.fill();
        ctx.beginPath();
        for (let k = -1; k <= 1; k += 2) { const x = k * BWB; ctx.moveTo(x + R - 4.5, y); ctx.arc(x, y, R - 4.5, 0, TAU); }
        ctx.strokeStyle = mt.s; ctx.lineWidth = 1.3; ctx.stroke();
        if (blur < 0.98) {   // 6 rayons (3 diamètres, 60° d'écart : même à pleine vitesse, ils tournent dans le bon sens)
            ctx.globalAlpha = 1 - blur;
            ctx.beginPath();
            for (let k = -1; k <= 1; k += 2) {
                const x = k * BWB;
                for (let i = 0; i < 3; i++) { const a = spin + i * PI / 3, cx = Math.cos(a) * (R - 5.0), cy = Math.sin(a) * (R - 5.0); ctx.moveTo(x + cx, y + cy); ctx.lineTo(x - cx, y - cy); }
            }
            ctx.strokeStyle = mt.l; ctx.lineWidth = 0.65; ctx.lineCap = 'butt'; ctx.stroke();   // bouts cachés : coupés net, moins coûteux
            ctx.globalAlpha = 1; ctx.lineCap = 'round';
        }
        if (blur > 0.02) {   // voile et arcs de vitesse
            ctx.globalAlpha = 0.22 * blur;
            ctx.beginPath();
            for (let k = -1; k <= 1; k += 2) { const x = k * BWB; ctx.moveTo(x + R - 5.0, y); ctx.arc(x, y, R - 5.0, 0, TAU); }
            ctx.fillStyle = mt.l; ctx.fill();
            ctx.globalAlpha = 0.75 * blur;
            ctx.beginPath();
            for (let k = -1; k <= 1; k += 2) {
                const x = k * BWB;
                ctx.moveTo(x + Math.cos(-2.5) * 10.5, y + Math.sin(-2.5) * 10.5); ctx.arc(x, y, 10.5, -2.5, -1.2);
                ctx.moveTo(x + Math.cos(0.65) * 7.5, y + Math.sin(0.65) * 7.5); ctx.arc(x, y, 7.5, 0.65, 1.95);
            }
            ctx.strokeStyle = mt.l; ctx.lineWidth = 0.9; ctx.stroke();
            ctx.globalAlpha = 1;
        }
        ctx.beginPath(); hexa(ctx, -BWB, y, 1.3); hexa(ctx, BWB, y, 1.3);
        ctx.fillStyle = mt.l; ctx.fill();
    }
    // Petit disque à six pans (moyeu : à cette taille, un hexagone vaut un cercle et coûte moins).
    function hexa(ctx, x, y, r) {
        ctx.moveTo(x + r, y);
        for (let i = 1; i < 6; i++) ctx.lineTo(x + Math.cos(i * PI / 3) * r, y + Math.sin(i * PI / 3) * r);
        ctx.closePath();
    }

    /* =============================== Nageur =============================== */
    // Crawl en combinaison sans manches. Repère : x vers l'avant, y vers le bas,
    // la surface visible de l'eau est à y = -4 (o.gy = surface + 4·U dans le jeu).
    /* Bras en cinématique directe (pas d'IK : le coude ne peut pas changer de côté d'une image à
       l'autre). Clés [q, bras, avant-bras] en degrés, angle écran (0 = vers l'avant, 90 = vers le
       bas) ; le bras fait un tour (+360°) par cycle, l'avant-bras revient à son angle de départ.
       Entrée doigts d'abord, glisse, traction coude haut (l'avant-bras plonge sous un bras encore
       horizontal), poussée, sortie bras presque tendu ; retour aérien coude haut : le coude monte
       en arrière de l'épaule, la main traîne au ras de l'eau et passe vite sous le coude pendant
       que le bras est encore penché en arrière (en projection, le bras replié ne fait jamais un
       bâton vertical à côté de la tête, qu'on lirait comme une main levée), puis l'avant-bras
       file devant à l'horizontale au-dessus de la tête (le bras dessine un « 7 ») et plonge vers
       l'entrée. Pendant ce passage, l'avant-bras s'écarte du corps (vu de profil, il raccourcit
       d'un quart) : la main reste hors de l'eau. */
    const SWK = [[0.00, -24, 24], [0.08, -4, 10], [0.18, 8, 40], [0.30, 20, 78], [0.42, 40, 118], [0.54, 88, 150],
        [0.62, 150, 178], [0.68, 199, 174], [0.74, 232, 156], [0.78, 247, 72], [0.81, 260, 14], [0.86, 288, 12], [0.92, 316, 40]];
    const SWT = track(SWK.map((k) => [k[0], (k[1] - 360 * k[0]) * RAD, k[2] * RAD]));   // bras privé de son tour régulier
    const _w = [0, 0], SWA = new Float64Array(8);
    // Sous l'eau, le bras passe sous le corps : vu de profil, il paraît plus court en hauteur (0,8).
    const swimAir = (q) => Math.max(smooth(0.6, 0.68, q), 1 - smooth(0.0, 0.1, q));
    // Coude et main du bras à la phase q, épaule (sx, sy) : SWA[o…o+3] = ex, ey, wx, wy.
    function swimArmAt(q, sx, sy, o) {
        q = fract(q);
        evalTrack(SWT, q, _w);
        const al = _w[0] + TAU * q, be = _w[1], ky = 0.8 + 0.2 * swimAir(q);
        const fa = FA * (1 - 0.25 * smooth(0.70, 0.75, q) * (1 - smooth(0.79, 0.84, q)));   // avant-bras raccourci en projection
        const ex = sx + Math.cos(al) * UA, ey = sy + Math.sin(al) * UA * ky;
        SWA[o] = ex; SWA[o + 1] = ey; SWA[o + 2] = ex + Math.cos(be) * fa; SWA[o + 3] = ey + Math.sin(be) * fa * ky;
    }
    function swimmer(ctx, o) {
        const U = o.U, P = palette(o.pal), ink = o.pal.ink, V = VARIANTS[0], dir = o.dir < 0 ? -1 : 1;
        const det = U >= 0.72 ? 2 : U >= 0.5 ? 1 : 0;
        const a = fract((o.ph || 0) / TAU), s = clamp(o.s || 0, 0, 1), t = o.t || 0;
        const roll = Math.sin(TAU * (a - 0.62));                    // épaule proche qui sort de l'eau
        const shx = 12, shy = -1.6 - roll * 0.9;
        swimArmAt(a, shx, shy, 0); swimArmAt(a + 0.5, shx - 1.5, shy - 0.5, 4);
        const e1x = SWA[0], e1y = SWA[1], h1x = SWA[2], h1y = SWA[3], e2x = SWA[4], e2y = SWA[5], h2x = SWA[6], h2y = SWA[7];
        // respiration côté spectateur quand le bras proche sort de l'eau
        const brth = smooth(0.52, 0.64, a) * (1 - smooth(0.78, 0.9, a));
        const hx = 27.5 + brth * 0.5, hy = -6.8 - brth * 2.0 + Math.sin(a * TAU * 2) * 0.3, hr = lerp(1.0, -0.2, brth);
        const kick = Math.sin(a * TAU * 3);
        const f = _f;
        f.brow = 0; f.smile = 0.1; f.open = 0.9 * smooth(0.3, 0.6, brth); f.happy = 0; f.eye = 1;   // la bouche s'ouvre et se ferme en douceur
        const su = col(P, 'suit'), sk = col(P, 'skin');

        ctx.save();
        ctx.translate(o.x, o.gy);
        ctx.scale(dir, 1);
        ctx.scale(U, U);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        // bras éloigné
        swimArm(ctx, shx - 1.5, shy - 0.5, e2x, e2y, h2x, h2y, false, P, ink, det);
        // jambes : battements (trois par cycle de bras)
        for (let i = 0; i < 2; i++) {
            const kk = i ? -kick : kick, near = i === 1;
            const hpx = -16, hpy = 2.6 - i * 0.6, kx = -39, ky = 3.4 + kk * 2.4, ax = -60, ay = 2.6 + kk * 5.2;
            for (let pass = 0; pass < 2; pass++) {
                const g = pass ? 0 : W0, ox = pass ? 0 : DX, oy = pass ? 0 : DY;
                ctx.beginPath();
                cap(ctx, hpx + ox, hpy + oy, 6.2 + g, kx + ox, ky + oy, 4.2 + g);
                cap(ctx, kx + ox, ky + oy, 4.2 + g, ax + ox, ay + oy, 2.6 + g);
                ell(ctx, ax - 4.6 + ox, ay + 0.4 + oy, 5.0 + g, 2.0 + g, 0.12 + kk * 0.25);
                ctx.fillStyle = pass ? (near ? su.l : su.f) : ink; ctx.fill();
            }
            ctx.beginPath(); ell(ctx, ax - 4.6, ay + 0.4, 5.0, 2.0, 0.12 + kk * 0.25); ctx.fillStyle = near ? sk.l : sk.f; ctx.fill();
        }
        // tronc (le dos affleure)
        for (let pass = 0; pass < 2; pass++) {
            const g = pass ? 0 : W0, ox = pass ? 0 : DX, oy = pass ? 0 : DY;
            ctx.beginPath();
            cap(ctx, -16 + ox, 2.4 + oy, 7.0 + g, 3 + ox, 1.2 + oy, 7.8 + g);
            cap(ctx, 3 + ox, 1.2 + oy, 7.8 + g, shx + 3 + ox, shy + 2 + oy, 7.0 + g);
            cap(ctx, shx + 2 + ox, shy + oy, 4.6 + g, hx - 3 + ox, hy + 4 + oy, 3.8 + g);
            ctx.fillStyle = pass ? su.l : ink; ctx.fill();
        }
        ctx.beginPath(); capShade(ctx, 3, 1.2, 7.8, -16, 2.4, 7.0, 0.45); ctx.fillStyle = su.s; ctx.fill();
        ctx.strokeStyle = col(P, 'suitB').l; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-15, -3.0); ctx.quadraticCurveTo(-2, -6.6, 11, -5.4); ctx.stroke();
        // tête
        drawHead(ctx, hx, hy, hr, 1.1, P, ink, V, f, det, 'swim');
        // bras proche
        swimArm(ctx, shx, shy, e1x, e1y, h1x, h1y, true, P, ink, det);
        // écume : vague d'étrave, ligne de flottaison, entrée de la main, battements
        const fam = smooth(0.03, 0.2, s);   // l'écume naît en douceur quand le nageur se met en route
        if (fam > 0.01) {
            const wl = -4, fo = 0.45 + 0.55 * s;
            ctx.fillStyle = col(P, 'white').l; ctx.globalAlpha = 0.9 * fam;
            ctx.beginPath();
            ell(ctx, hx + 10.5, wl - 0.9, 5.0 * fo, 2.1, 0); ell(ctx, hx + 5.5, wl - 1.3, 3.2 * fo, 2.3, 0);
            ell(ctx, hx + 14 + 2 * fo, wl - 2.6 * fo + Math.sin(t * 9) * 0.4, 0.95, 0.95, 0);
            ell(ctx, -3, wl - 0.35, 15, 1.15, 0); ell(ctx, 9, wl - 0.6, 4, 1.4, 0);
            const ka = fract(a + 0.06) / 0.17;                       // entrée de la main : naît, gonfle, retombe
            if (ka < 1) {
                const g = smooth(0, 0.25, ka) * (1 - smooth(0.55, 1, ka)), ex0 = h1x;
                ell(ctx, ex0 + 1, wl - 1.0 * g, (2.8 + 2 * ka) * g, (1.9 + 0.6 * ka) * g, 0);
                ell(ctx, ex0 - 2.6, wl - (1.6 + 2.6 * ka) * g, 0.95 * g, 0.95 * g, 0); ell(ctx, ex0 + 3.4, wl - (2.2 + 3.0 * ka) * g, 0.8 * g, 0.8 * g, 0);
            }
            ell(ctx, -60 + kick * 2, wl - 0.8, 5.4 * fo, 1.8, 0);
            const kd = smooth(0.2, 0.6, kick) * fo;   // gouttes du battement : elles naissent petites
            if (kd > 0.02) { ell(ctx, -63, wl - 1.6 - kick * 2.2, 1.1 * kd, 1.1 * kd, 0); ell(ctx, -58.5, wl - 1.0 - kick * 1.4, 0.8 * kd, 0.8 * kd, 0); }
            ctx.fill(); ctx.globalAlpha = 1;
            if (det > 0) { // reflet sombre sous l'écume
                ctx.strokeStyle = ink; ctx.globalAlpha = 0.35 * fam; ctx.lineWidth = 0.8;
                ctx.beginPath(); ctx.moveTo(hx + 6, wl + 1.6); ctx.quadraticCurveTo(hx + 11, wl + 2.4, hx + 15, wl + 1.4); ctx.stroke();
                ctx.globalAlpha = 1;
            }
        }
        ctx.restore();
        const front = (a < 0.15 || a > 0.85) ? 1 : (h1x > h2x ? 1 : 2);
        const fx = front === 1 ? h1x : h2x, fy = front === 1 ? h1y : h2y;
        return { hand: { x: o.x + dir * fx * U, y: o.gy + fy * U } };
    }
    function swimArm(ctx, sx, sy, ex, ey, wx, wy, near, P, ink, det) {
        const sk = col(P, 'skin'), su = col(P, 'suit');
        const dx = wx - ex, dy = wy - ey, dl = Math.sqrt(dx * dx + dy * dy) || 1;
        const fx = wx + dx / dl * 1.8, fy = wy + dy / dl * 1.8, fr = Math.atan2(dy, dx);
        for (let pass = 0; pass < 2; pass++) {
            const g = pass ? 0 : W0, ox = pass ? 0 : DX, oy = pass ? 0 : DY;
            ctx.beginPath();
            cap(ctx, sx + ox, sy + oy, 3.9 + g, ex + ox, ey + oy, 2.9 + g);
            cap(ctx, ex + ox, ey + oy, 2.9 + g, wx + ox, wy + oy, 2.1 + g);
            ell(ctx, fx + ox, fy + oy, 3.3 + g, 2.2 + g, fr);
            ctx.fillStyle = pass ? (near ? sk.l : sk.f) : ink; ctx.fill();
        }
        if (near) {
            ctx.beginPath(); capShade(ctx, sx, sy, 3.9, ex, ey, 2.9, 0.42); capShade(ctx, ex, ey, 2.9, wx, wy, 2.1, 0.42);
            ctx.fillStyle = sk.s; ctx.fill();
        }
        // emmanchure de la combinaison
        ctx.beginPath(); band(ctx, sx, sy, 4.4, lerp(sx, ex, 0.18), lerp(sy, ey, 0.18), 4.0);
        ctx.fillStyle = near ? su.l : su.f; ctx.fill();
    }

    /* =============================== Laisse =============================== */
    // Laisse orange éclairée par le ciel comme le reste (matière 'leash') : au crépuscule et la nuit,
    // elle s'assombrit avec la tenue au lieu de briller comme un néon, et son reflet s'éteint.
    function leash(ctx, a, b, o) {
        ctx.save();
        const U = o.U, s = clamp(o.s || 0, 0, 1), P = palette(o.pal);
        const sag = (9 - s * 6) * U + Math.sin((o.t || 0) * 7) * 1.4 * U;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + sag;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y);
        ctx.lineWidth = 4.4 * U; ctx.strokeStyle = o.pal.ink; ctx.stroke();
        ctx.lineWidth = 2.4 * U; ctx.strokeStyle = col(P, 'leash').l; ctx.stroke();
        if (U >= 0.7) {
            ctx.beginPath(); ctx.moveTo(a.x, a.y - 0.6 * U); ctx.quadraticCurveTo(mx, my - 0.6 * U, b.x, b.y - 0.6 * U);
            ctx.globalAlpha = 0.75 * (1 - 0.7 * P.n);
            ctx.lineWidth = 0.8 * U; ctx.strokeStyle = 'rgb(255,214,170)'; ctx.stroke();
            ctx.globalAlpha = 1;
        }
        // Le gant proche de Jonathan passe devant l'anneau de la ceinture : redessiné par-dessus la
        // laisse quand il croise son premier quart (il est plus près de nous que la ceinture).
        const F = FIST;
        if (F.on && Math.abs(a.x - F.ax) < 0.5 && Math.abs(a.y - F.ay) < 0.5) {
            const cx = F.x0 + F.dir * F.fx, cy = F.y0 + F.fy, r = (3.15 + W0 + 2.2) * F.U;
            let near = false;
            for (let i = 0; i <= 5 && !near; i++) {
                const v = i * 0.05, iv = 1 - v;
                const px = iv * iv * a.x + 2 * iv * v * mx + v * v * b.x - cx, py = iv * iv * a.y + 2 * iv * v * my + v * v * b.y - cy;
                near = px * px + py * py < r * r;
            }
            if (near) {
                const g = W0 * F.U;
                ctx.translate(F.x0, F.y0); ctx.scale(F.dir, 1);
                ctx.fillStyle = F.ink; ctx.beginPath(); ell(ctx, F.fx + DX * F.U, F.fy + DY * F.U, 3.15 * F.U + g, 2.75 * F.U + g, F.fr); ctx.fill();
                ctx.fillStyle = F.col; ctx.beginPath(); ell(ctx, F.fx, F.fy, 3.15 * F.U, 2.75 * F.U, F.fr); ctx.fill();
                if (F.det > 1) {
                    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 0.7 * F.U;
                    ctx.beginPath(); ctx.arc(F.fx, F.fy, 1.8 * F.U, F.fr - 2.2, F.fr - 0.9); ctx.stroke();
                }
            }
        }
        ctx.restore();
    }

    window.GStyles = window.GStyles || {};
    window.GStyles['cartoon-chien'] = { runner, dog, cyclist, swimmer, leash, runnerPose };
})();
