// Rota motoru: yürüme + toplu taşıma, en hızlı yolu Dijkstra ile bulur.
// Tarayıcıda window.Rota, Node'da module.exports olarak çalışır.
(function (root) {
  const YURUME = 78;          // metre / dakika (~4.7 km/s)
  const SOKAK = 1.28;         // kuş uçuşu -> sokak mesafesi katsayısı
  const AKTARMA_MAX = 1100;   // hatlar arası en fazla yürüme (m)
  const UCLAR_MAX = 2600;     // başlangıç/varıştan durağa en fazla yürüme (m)

  function mesafe(a, b) {
    const R = 6371000, r = Math.PI / 180;
    const dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
    const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  const yuru = (m) => (m * SOKAK) / YURUME;

  // Hat saatleri: metro/tramvay ~06:00-24:00, vapur ~07:00-23:00, Metrobüs 24 saat
  function aciklik(kind, saat) {
    if (kind === 'metrobus') return true;
    if (kind === 'ferry') return saat >= 7 && saat < 23;
    return saat >= 6 || saat < 0.5;
  }
  // Yoğun saatte sefer sıklaşır, gece seyrekleşir
  function sikliKatsayi(saat) {
    if ((saat >= 7 && saat < 9.5) || (saat >= 17 && saat < 20)) return 0.8;
    if (saat >= 21 || saat < 7) return 1.6;
    return 1;
  }

  function Ag(hatlar) {
    const dugum = []; // {h, s, lat, lon}
    hatlar.forEach((h, hi) => {
      h.idx = [];
      h.stops.forEach((s, si) => {
        if (h.loop && si === h.stops.length - 1) { h.idx.push(h.idx[0]); return; }
        h.idx.push(dugum.length);
        dugum.push({ h: hi, s: si, lat: s[1], lon: s[2], ad: s[0] });
      });
    });
    // basit ızgara indeksi
    const H = 0.012, izg = new Map();
    const key = (la, lo) => Math.floor(la / H) + ':' + Math.floor(lo / H);
    dugum.forEach((d, i) => { const k = key(d.lat, d.lon); if (!izg.has(k)) izg.set(k, []); izg.get(k).push(i); });
    function yakin(p, r) {
      const out = [], n = Math.ceil(r / 1000 / (H * 111)) + 1;
      const a = Math.floor(p[0] / H), b = Math.floor(p[1] / H);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const l = izg.get((a + i) + ':' + (b + j)); if (!l) continue;
        for (const di of l) { const d = dugum[di], m = mesafe(p, [d.lat, d.lon]); if (m <= r) out.push([di, m]); }
      }
      return out;
    }
    // aktarma kenarları (önceden hesap)
    const aktarma = dugum.map((d) => yakin([d.lat, d.lon], AKTARMA_MAX).filter(([j]) => dugum[j].h !== d.h));
    return { hatlar, dugum, yakin, aktarma };
  }

  // küçük ikili yığın
  function Yigin() { this.a = []; }
  Yigin.prototype.push = function (k, v) {
    const a = this.a; a.push([k, v]); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  };
  Yigin.prototype.pop = function () {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top;
  };

  // tek arama. ceza: {hatId: katsayı}
  function ara(ag, A, B, opt, ceza) {
    const { hatlar, dugum } = ag;
    const yf = opt.yuruKatsayi, ak = opt.aktarmaCeza, sk = sikliKatsayi(opt.saat);
    const acik = hatlar.map((h) => opt.turler.has(h.kind) && aciklik(h.kind, opt.saat));
    const bekle = (hi) => (hatlar[hi].hw * sk) / 2 + (ceza[hatlar[hi].id] ? 4 : 0);
    const n = dugum.length, BIT = n;
    const dist = new Float64Array(n + 1).fill(Infinity), onc = new Int32Array(n + 1).fill(-2), tip = new Array(n + 1);
    const Y = new Yigin();
    let r = UCLAR_MAX, bas = [];
    while (!(bas = ag.yakin(A, r).filter(([i]) => acik[dugum[i].h])).length && r < 8000) r *= 1.6;
    for (const [i, m] of bas) {
      const c = yuru(m) * yf + bekle(dugum[i].h);
      if (c < dist[i]) { dist[i] = c; onc[i] = -1; tip[i] = 'bin'; Y.push(c, i); }
    }
    r = UCLAR_MAX; let son = [];
    while (!(son = ag.yakin(B, r).filter(([i]) => acik[dugum[i].h])).length && r < 8000) r *= 1.6;
    const sonM = new Map(son);
    // sadece yürüme
    dist[BIT] = yuru(mesafe(A, B)) * yf; onc[BIT] = -1; tip[BIT] = 'yuru';
    while (Y.a.length) {
      const [c, u] = Y.pop();
      if (c > dist[u] || u === BIT) continue;
      if (c >= dist[BIT]) break;
      const d = dugum[u], h = hatlar[d.h], kat = ceza[h.id] || 1;
      if (sonM.has(u)) { const v = c + yuru(sonM.get(u)) * yf; if (v < dist[BIT]) { dist[BIT] = v; onc[BIT] = u; tip[BIT] = 'in'; } }
      // aynı hatta ilerle / geri git
      const kom = [];
      if (d.s + 1 < h.stops.length) kom.push([h.idx[d.s + 1], h.times[d.s]]);
      if (!h.loop && d.s > 0) kom.push([h.idx[d.s - 1], h.times[d.s - 1]]);
      for (const [v, t] of kom) {
        if (onc[u] >= 0 && tip[u] === 'git' && onc[u] === v) continue;
        const nc = c + t * kat;
        if (nc < dist[v]) { dist[v] = nc; onc[v] = u; tip[v] = 'git'; Y.push(nc, v); }
      }
      // aktarma
      for (const [v, m] of ag.aktarma[u]) {
        if (!acik[dugum[v].h]) continue;
        const nc = c + yuru(m) * yf + ak + bekle(dugum[v].h);
        if (nc < dist[v]) { dist[v] = nc; onc[v] = u; tip[v] = 'aktar'; Y.push(nc, v); }
      }
    }
    if (!isFinite(dist[BIT])) return null;
    // geri izle
    const yol = []; let x = BIT;
    while (x !== -1) { yol.push([x, tip[x]]); x = onc[x]; }
    yol.reverse();
    return parcala(ag, A, B, yol, opt);
  }

  function parcala(ag, A, B, yol, opt) {
    const { hatlar, dugum } = ag, sk = sikliKatsayi(opt.saat);
    const N = dugum.length, ham = [];
    const yer = (i) => (i === N ? B : [dugum[i].lat, dugum[i].lon]);
    const yuruEkle = (p, q, ad) => {
      const m = mesafe(p, q);
      if (m < 25) return;
      const son = ham[ham.length - 1];
      if (son && son.tip === 'yuru') { son.to = q; son.m += m * SOKAK; son.sure += yuru(m); son.hedef = ad; return; }
      ham.push({ tip: 'yuru', from: p, to: q, m: m * SOKAK, sure: yuru(m), hedef: ad });
    };
    let binis = null, prev = -1;
    const kapat = () => {
      if (!binis) return;
      const h = hatlar[binis.h], a = binis.s;
      let b = dugum[prev].s, t = 0;
      if (h.loop && b < a) b += h.stops.length - 1;
      if (b > a) for (let s = a; s < b; s++) t += h.times[s % h.times.length]; else for (let s = a; s > b; s--) t += h.times[s - 1];
      if (b !== a) ham.push({ tip: 'bin', hat: h.id, h: binis.h, a, b, sure: t, bekle: (h.hw * sk) / 2, durak: Math.abs(b - a) });
      else if (ham.length && ham[ham.length - 1].tip === 'yuru') { /* binmeden geçildi */ }
      binis = null;
    };
    for (const [i, t] of yol) {
      if (t === 'yuru') yuruEkle(A, B, 'Varış');
      else if (t === 'bin') { yuruEkle(A, yer(i), dugum[i].ad); binis = { h: dugum[i].h, s: dugum[i].s }; }
      else if (t === 'aktar') { kapat(); yuruEkle(yer(prev), yer(i), dugum[i].ad); binis = { h: dugum[i].h, s: dugum[i].s }; }
      else if (t === 'in') { kapat(); yuruEkle(yer(prev), B, 'Varış'); }
      prev = i;
    }
    // ardışık yürümeleri birleştir (binilmeden geçilen duraklar)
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

  const api = { Ag, ara, secenekler, mesafe, yuru, aciklik, YURUME, SOKAK };
  if (typeof module !== 'undefined') module.exports = api; else root.Rota = api;
})(typeof window !== 'undefined' ? window : globalThis);
