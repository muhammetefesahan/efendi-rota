// Rota motoru: yürüme + toplu taşıma (raylı, vapur, Metrobüs, İETT otobüsü), en hızlı yolu Dijkstra ile bulur.
// Tarayıcıda window.Rota, Node'da module.exports olarak çalışır.
//
// Ağ iki katmanlı: her (hat, durak) bir "biniş düğümü", her fiziksel durak bir "nokta".
// Biniş düğümünden noktaya inilir (bedava), noktalar arası yürünür, noktadan hatta binilir (bekleme + aktarma cezası).
// Böylece 13 bin otobüs durağında bile kenar sayısı patlamaz; yürüme komşuları gerektiğinde hesaplanır.
(function (root) {
  const YURUME = 78;          // metre / dakika (~4.7 km/s)
  const SOKAK = 1.28;         // kuş uçuşu -> sokak mesafesi katsayısı
  const AKTARMA_MAX = 1100;   // raylı / vapur durakları arası en fazla yürüme (m)
  const OTOBUS_YURU = 450;    // otobüs durağına aktarma için en fazla yürüme (m)
  const UCLAR_MAX = 2600;     // başlangıç/varıştan raylı durağa en fazla yürüme (m)
  const UCLAR_OTOBUS = 1000;  // başlangıç/varıştan otobüs durağına en fazla yürüme (m)
  const OTOBUS_RENK = '#f08a5d';

  function mesafe(a, b) {
    const R = 6371000, r = Math.PI / 180;
    const dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
    const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  const yuru = (m) => (m * SOKAK) / YURUME;

  // Çalışma saatleri: otobüste GTFS'ten gelen ilk/son sefer; metro/tramvay ~06:00-24:30, vapur ~07:00-23:00, Metrobüs 24 saat
  function aciklik(h, saat) {
    if (typeof h === 'string') h = { kind: h };
    if (h.bas != null) { const ic = (x) => x >= h.bas - 0.1 && x <= h.son + 0.2; return ic(saat) || ic(saat + 24); }
    if (h.kind === 'metrobus') return true;
    if (h.kind === 'ferry') return saat >= 7 && saat < 23;
    return saat >= 6 || saat < 0.5;
  }
  // Yoğun saatte sefer sıklaşır, gece seyrekleşir
  function sikliKatsayi(saat) {
    if ((saat >= 7 && saat < 9.5) || (saat >= 17 && saat < 20)) return 0.8;
    if (saat >= 21 || saat < 7) return 1.6;
    return 1;
  }

  // İETT verisini (otobus.js) hat nesnelerine çevirir. Raylı hat adlarıyla çakışan otobüs adları ayrılır.
  function otobusHatlari(O, dolu) {
    const ids = new Set(dolu || []);
    return O.h.map(([kisa, uzun, yon, hw, bas, son, ds, times]) => {
      const stops = ds.map((i) => O.d[i]);
      const segs = []; for (let i = 0; i < stops.length - 1; i++) segs.push([[stops[i][2], stops[i][1]], [stops[i + 1][2], stops[i + 1][1]]]);
      return { id: ids.has(kisa) ? kisa + ' otobüs' : kisa, kisa, name: uzun, yon, kind: 'bus', color: OTOBUS_RENK, hw, bas, son, tek: true, loop: false, stops, times, segs, nokta: ds.map((i) => 'o' + i) };
    });
  }

  function Izgara(H) {
    const m = new Map(), key = (a, b) => a + ':' + b;
    return {
      ekle(i, la, lo) { const k = key(Math.floor(la / H), Math.floor(lo / H)); if (!m.has(k)) m.set(k, []); m.get(k).push(i); },
      // r metre içindekiler: [indeks, metre]
      bul(p, r, yer) {
        const out = [], n = Math.ceil(r / 1000 / (H * 84)) + 1, a = Math.floor(p[0] / H), b = Math.floor(p[1] / H);
        for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
          const l = m.get(key(a + i, b + j)); if (!l) continue;
          for (const x of l) { const q = yer(x), d = mesafe(p, q); if (d <= r) out.push([x, d]); }
        }
        return out;
      },
    };
  }

  function Ag(hatlar) {
    const dugum = [], nokta = [], noktaId = new Map();
    hatlar.forEach((h, hi) => {
      h.idx = [];
      h.stops.forEach((s, si) => {
        if (h.loop && si === h.stops.length - 1) { h.idx.push(h.idx[0]); return; }
        const kimlik = h.nokta ? h.nokta[si] : null;
        let n = kimlik != null ? noktaId.get(kimlik) : undefined;
        if (n === undefined) {
          n = nokta.length;
          nokta.push({ lat: s[1], lon: s[2], ad: s[0], rayli: h.kind !== 'bus', d: [] });
          if (kimlik != null) noktaId.set(kimlik, n);
        }
        h.idx.push(dugum.length);
        nokta[n].d.push(dugum.length);
        dugum.push({ h: hi, s: si, lat: s[1], lon: s[2], ad: s[0], n });
      });
    });
    const yer = (n) => [nokta[n].lat, nokta[n].lon];
    const izgOtobus = Izgara(0.006), izgRayli = Izgara(0.012);
    nokta.forEach((p, i) => (p.rayli ? izgRayli : izgOtobus).ekle(i, p.lat, p.lon));
    // noktanın yürüme komşuları (önbellekli): otobüs durakları kısa, raylı/vapur aktarmaları uzun mesafe
    const komsuOnb = new Array(nokta.length);
    function komsu(n) {
      let k = komsuOnb[n]; if (k) return k;
      const p = yer(n);
      k = izgOtobus.bul(p, nokta[n].rayli ? AKTARMA_MAX : OTOBUS_YURU, yer).concat(izgRayli.bul(p, AKTARMA_MAX, yer)).filter(([j]) => j !== n);
      return (komsuOnb[n] = k);
    }
    // bir noktaya yakın biniş düğümleri: [düğüm, metre]
    function yakin(p, r) {
      const out = [];
      for (const [n, m] of izgRayli.bul(p, r, yer)) for (const d of nokta[n].d) out.push([d, m]);
      for (const [n, m] of izgOtobus.bul(p, Math.min(r, UCLAR_OTOBUS * (r / UCLAR_MAX)), yer)) for (const d of nokta[n].d) out.push([d, m]);
      return out;
    }
    function yakinNokta(p, r) { return izgRayli.bul(p, r, yer).concat(izgOtobus.bul(p, Math.min(r, UCLAR_OTOBUS), yer)); }
    return { hatlar, dugum, nokta, yakin, yakinNokta, komsu };
  }

  // küçük ikili yığın
  function Yigin() { this.k = []; this.v = []; }
  Yigin.prototype.push = function (k, v) {
    const K = this.k, V = this.v; K.push(k); V.push(v); let i = K.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= K[i]) break; [K[p], K[i]] = [K[i], K[p]]; [V[p], V[i]] = [V[i], V[p]]; i = p; }
  };
  Yigin.prototype.pop = function () {
    const K = this.k, V = this.v, k = K[0], v = V[0], lk = K.pop(), lv = V.pop();
    if (K.length) {
      K[0] = lk; V[0] = lv; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < K.length && K[l] < K[m]) m = l; if (r < K.length && K[r] < K[m]) m = r; if (m === i) break; [K[m], K[i]] = [K[i], K[m]]; [V[m], V[i]] = [V[i], V[m]]; i = m; }
    }
    this.sk = k; return v;
  };

  // Ortak Dijkstra. B yoksa sınır dakikaya kadar tüm ağı tarar (bir noktadan her yere süre).
  function tara(ag, A, B, opt, ceza, sinir) {
    const { hatlar, dugum, nokta } = ag;
    const yf = opt.yuruKatsayi, ak = opt.aktarmaCeza, sk = sikliKatsayi(opt.saat);
    const acik = hatlar.map((h) => opt.turler.has(h.kind) && aciklik(h, opt.saat));
    const bekle = (hi) => (hatlar[hi].hw * sk) / 2 + (ceza[hatlar[hi].id] ? 4 : 0);
    const N = dugum.length, K = nokta.length, BIT = N + K;
    const dist = new Float64Array(BIT + 1).fill(Infinity), onc = new Int32Array(BIT + 1).fill(-2), tip = new Uint8Array(BIT + 1);
    // tip: 1 bin (A'dan), 2 git, 3 in (B'ye), 4 yuru (A→B), 5 nin (noktaya in), 6 nyur (noktalar arası), 7 nbin (noktadan bin)
    const Y = new Yigin();
    const uc = (P) => { let r = UCLAR_MAX, l; while (!(l = ag.yakin(P, r).filter(([i]) => acik[dugum[i].h])).length && r < 9000) r *= 1.6; return l; };
    for (const [i, m] of uc(A)) {
      const c = yuru(m) * yf + bekle(dugum[i].h);
      if (c < dist[i]) { dist[i] = c; onc[i] = -1; tip[i] = 1; Y.push(c, i); }
    }
    const sonM = B ? new Map(uc(B)) : null;
    if (B) { dist[BIT] = yuru(mesafe(A, B)) * yf; onc[BIT] = -1; tip[BIT] = 4; }
    const tavan = B ? Infinity : sinir;
    while (Y.k.length) {
      const u = Y.pop(), c = Y.sk;
      if (c > dist[u]) continue;
      if (c >= dist[BIT] || c > tavan) break;
      if (u < N) {
        const d = dugum[u], h = hatlar[d.h], kat = ceza[h.id] || 1;
        if (sonM && sonM.has(u)) { const v = c + yuru(sonM.get(u)) * yf; if (v < dist[BIT]) { dist[BIT] = v; onc[BIT] = u; tip[BIT] = 3; } }
        // aynı hatta ilerle (raylıda geri de gidilebilir; otobüs yönü tek)
        if (d.s + 1 < h.stops.length) { const v = h.idx[d.s + 1], nc = c + h.times[d.s] * kat; if (nc < dist[v]) { dist[v] = nc; onc[v] = u; tip[v] = 2; Y.push(nc, v); } }
        if (!h.loop && !h.tek && d.s > 0) { const v = h.idx[d.s - 1], nc = c + h.times[d.s - 1] * kat; if (nc < dist[v]) { dist[v] = nc; onc[v] = u; tip[v] = 2; Y.push(nc, v); } }
        // in
        const v = N + d.n; if (c < dist[v]) { dist[v] = c; onc[v] = u; tip[v] = 5; Y.push(c, v); }
      } else {
        const n = u - N;
        // bu noktadan hatlara bin
        for (const v of nokta[n].d) {
          if (!acik[dugum[v].h]) continue;
          const nc = c + ak + bekle(dugum[v].h);
          if (nc < dist[v]) { dist[v] = nc; onc[v] = u; tip[v] = 7; Y.push(nc, v); }
        }
        // yakın noktalara yürü
        for (const [j, m] of ag.komsu(n)) {
          const v = N + j, nc = c + yuru(m) * yf;
          if (nc < dist[v]) { dist[v] = nc; onc[v] = u; tip[v] = 6; Y.push(nc, v); }
        }
      }
    }
    return { dist, onc, tip, N, K, BIT };
  }

  // tek arama. ceza: {hatId: katsayı}
  function ara(ag, A, B, opt, ceza) {
    const t = tara(ag, A, B, opt, ceza || {});
    if (!isFinite(t.dist[t.BIT])) return null;
    const yol = []; let x = t.BIT;
    while (x !== -1) { yol.push([x, t.tip[x]]); x = t.onc[x]; }
    yol.reverse();
    return parcala(ag, A, B, yol, opt, t);
  }

  // Bir noktadan her yere: sure([lat,lon]) → dakika. AVM listesi, "en yakın Marmaray" gibi çoklu hedefler için.
  function agac(ag, A, opt, sinir = 150) {
    const t = tara(ag, A, null, opt, {}, sinir), yf = opt.yuruKatsayi;
    return (P) => {
      let en = yuru(mesafe(A, P)) * yf;
      for (const [n, m] of ag.yakinNokta(P, 1200)) { const v = t.dist[t.N + n] + yuru(m) * yf; if (v < en) en = v; }
      return en;
    };
  }

  function parcala(ag, A, B, yol, opt, t) {
    const { hatlar, dugum, nokta } = ag, sk = sikliKatsayi(opt.saat), { N, BIT } = t, ham = [];
    const yer = (i) => (i === BIT ? B : i < N ? [dugum[i].lat, dugum[i].lon] : [nokta[i - N].lat, nokta[i - N].lon]);
    const ad = (i) => (i < N ? dugum[i].ad : nokta[i - N].ad);
    const yuruEkle = (p, q, hedef) => {
      const m = mesafe(p, q);
      if (m < 25) return;
      const son = ham[ham.length - 1];
      if (son && son.tip === 'yuru') { son.to = q; son.m += m * SOKAK; son.sure += yuru(m); son.hedef = hedef; return; }
      ham.push({ tip: 'yuru', from: p, to: q, m: m * SOKAK, sure: yuru(m), hedef });
    };
    let binis = null, prev = -1;
    const kapat = () => {
      if (!binis) return;
      const h = hatlar[binis.h], a = binis.s;
      let b = dugum[prev].s, sure = 0;
      if (h.loop && b < a) b += h.stops.length - 1;
      if (b > a) for (let s = a; s < b; s++) sure += h.times[s % h.times.length]; else for (let s = a; s > b; s--) sure += h.times[s - 1];
      if (b !== a) ham.push({ tip: 'bin', hat: h.id, h: binis.h, a, b, sure, bekle: (h.hw * sk) / 2, durak: Math.abs(b - a) });
      binis = null;
    };
    for (const [i, tp] of yol) {
      if (tp === 4) yuruEkle(A, B, 'Varış');
      else if (tp === 1) { yuruEkle(A, yer(i), ad(i)); binis = { h: dugum[i].h, s: dugum[i].s }; }
      else if (tp === 5) kapat();
      else if (tp === 6) yuruEkle(yer(prev), yer(i), ad(i));
      else if (tp === 7) { yuruEkle(yer(prev), yer(i), ad(i)); binis = { h: dugum[i].h, s: dugum[i].s }; }
      else if (tp === 3) { kapat(); yuruEkle(yer(prev), B, 'Varış'); }
      prev = i;
    }
    const legs = [];
    for (const l of ham) {
      const s = legs[legs.length - 1];
      if (l.tip === 'yuru' && s && s.tip === 'yuru') { s.to = l.to; s.m += l.m; s.sure += l.sure; s.hedef = l.hedef; } else legs.push(l);
    }
    const toplam = legs.reduce((s, l) => s + l.sure + (l.bekle || 0), 0);
    const yuruDk = legs.filter((l) => l.tip === 'yuru').reduce((s, l) => s + l.sure, 0);
    const binisler = legs.filter((l) => l.tip === 'bin');
    return { legs, toplam, yuruDk, aktarma: Math.max(0, binisler.length - 1), imza: binisler.map((l) => l.hat).join('>') || 'yuru' };
  }

  // birkaç farklı seçenek
  function secenekler(ag, A, B, opt) {
    const out = [], gor = new Set(), ceza = {};
    for (let k = 0; k < 6 && out.length < 4; k++) {
      const r = ara(ag, A, B, opt, ceza);
      if (!r) break;
      if (!gor.has(r.imza)) { gor.add(r.imza); out.push(r); }
      const b = r.legs.filter((l) => l.tip === 'bin');
      if (!b.length) { opt = Object.assign({}, opt, { yuruKatsayi: opt.yuruKatsayi * 3 }); continue; }
      b.forEach((l) => { ceza[l.hat] = (ceza[l.hat] || 1) * 1.7; });
    }
    // tamamen yürüme seçeneği her zaman olsun (makulse)
    const yk = yuru(mesafe(A, B));
    if (!gor.has('yuru') && yk <= 75) out.push({ legs: [{ tip: 'yuru', from: A, to: B, m: mesafe(A, B) * SOKAK, sure: yk, hedef: 'Varış' }], toplam: yk, yuruDk: yk, aktarma: 0, imza: 'yuru' });
    out.sort((a, b) => a.toplam - b.toplam);
    const en = out.length ? out[0].toplam : 0;
    return out.filter((r, i) => i === 0 || r.toplam <= en * 1.45 + 12);
  }

  const api = { Ag, ara, agac, secenekler, otobusHatlari, mesafe, yuru, aciklik, YURUME, SOKAK, OTOBUS_RENK };
  if (typeof module !== 'undefined') module.exports = api; else root.Rota = api;
})(typeof window !== 'undefined' ? window : globalThis);
