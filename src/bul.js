// Yazım hatasını affeden yer arama. Tarayıcıda window.Bul, Node'da module.exports.
// "sultanamet", "mecidiykoy", "kadikoy", "besiktass", "uskudar iskle" gibi yazımları doğru yere eşler.
// Eksik / fazla / yanlış harf ve yer değiştirmiş iki harf birer hata sayılır; kelime ne kadar uzunsa o kadar hata affedilir.
(function (root) {
  const KATLA = { ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u', w: 'v', q: 'k', x: 'ks' };
  // küçük harf, Türkçe karakter ve noktalama farkı yok, çift harf tek (mecidiyeköyy = mecidiyekoy)
  function norm(s) {
    return String(s).toLocaleLowerCase('tr').replace(/[ığüşöçâîûwqx]/g, (c) => KATLA[c]).replace(/[^a-z0-9]+/g, ' ')
      .replace(/([a-z])\1+/g, '$1').trim();
  }
  // kelime uzunluğuna göre affedilen hata sayısı
  const tolerans = (n) => (n <= 3 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : 3);

  // a'nın, b'nin herhangi bir başına (önekine) en az kaç hatayla benzediği (yer değiştirme dahil). k'yı aşarsa Infinity.
  const satir = [new Int32Array(64), new Int32Array(64), new Int32Array(64)];
  function onekMesafe(a, b, k) {
    const n = a.length, m = Math.min(b.length, n + k);
    if (n > 60 || m > 60) return Infinity;
    let [p2, p1, c] = satir;
    for (let j = 0; j <= m; j++) p1[j] = j;
    for (let i = 1; i <= n; i++) {
      c[0] = i; let enAz = i;
      for (let j = 1; j <= m; j++) {
        const y = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + y);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c[j] = v; if (v < enAz) enAz = v;
      }
      if (enAz > k) return Infinity;
      [p2, p1, c] = [p1, c, p2];
    }
    let en = Infinity;
    for (let j = Math.max(0, n - k); j <= m; j++) if (p1[j] < en) en = p1[j];
    return en <= k ? en : Infinity;
  }
  // ilk harfler hiç tutmuyorsa (ve yer değiştirme de değilse) uğraşma: aramayı hızlı tutar
  const basUyar = (a, b) => a[0] === b[0] || a[0] === b[1] || a[1] === b[0];

  // kayitlar: [{ad, oncelik (küçük önce), ...}]
  function dizin(kayitlar) {
    const K = kayitlar.map((k) => { const n = norm(k.ad); return { k, n, t: n.split(' '), s: n.replace(/ /g, '') }; });
    function ara(sorgu, limit = 8) {
      const q = norm(sorgu); if (q.length < 2) return [];
      const qt = q.split(' '), qs = q.replace(/ /g, ''), out = [];
      for (const e of K) {
        let p;
        if (e.n.startsWith(q)) p = 0;
        else if (qt.length > 1 && e.s.startsWith(qs)) p = 0.2;   // "sultan ahmet" → Sultanahmet
        else if (qt.every((w) => e.t.some((t) => t.startsWith(w)))) p = e.t[0].startsWith(qt[0]) ? 1 : 1.3;
        else if (qs.length >= 3 && e.s.includes(qs)) p = 2;
        else if (qs.length >= 4) {
          // bütün olarak (boşluk farkı yok sayılır: "sultan ahmet" = "sultanahmet")
          let d = basUyar(qs, e.s) ? onekMesafe(qs, e.s, tolerans(qs.length)) : Infinity;
          // kelime kelime: her yazılan kelime adın bir kelimesine benzemeli
          if (qt.length > 1 || !isFinite(d)) {
            let top = 0;
            for (const w of qt) {
              let en = Infinity;
              for (const t of e.t) {
                if (t.startsWith(w)) { en = 0; break; }
                if (w.length >= 4 && basUyar(w, t)) en = Math.min(en, onekMesafe(w, t, tolerans(w.length)));
              }
              top += en; if (!isFinite(top)) break;
            }
            d = Math.min(d, top);
          }
          if (isFinite(d)) p = 3 + d;
        }
        if (p !== undefined) out.push({ k: e.k, puan: p + (e.k.oncelik || 0) * 0.15, duzeltme: p >= 3, n: e.n });
      }
      out.sort((a, b) => a.puan - b.puan || a.k.ad.length - b.k.ad.length);
      // doğru yazılmış bir eşleşme varsa tahminî düzeltmeleri gösterme
      if (out.length && !out[0].duzeltme) for (let i = out.length - 1; i >= 0; i--) if (out[i].duzeltme) out.splice(i, 1);
      // aynı adı bir kez göster; otobüs durağı fazlası listeyi boğmasın
      const gor = new Set(), son = []; let oto = 0;
      for (const r of out) {
        if (gor.has(r.n)) continue;
        if (r.k.otobus && ++oto > 3) continue;
        gor.add(r.n); son.push(r);
        if (son.length >= limit) break;
      }
      return son;
    }
    return { ara };
  }

  const api = { norm, dizin, onekMesafe };
  if (typeof module !== 'undefined') module.exports = api; else root.Bul = api;
})(typeof window !== 'undefined' ? window : globalThis);
