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


  // ---------- kapı numaralı adres
  // "Caferağa Mah. Moda Cad. No:50/3 D:5 Kadıköy" → { yol: "Moda Caddesi", no: "50", mah: "Caferağa", ilce: "Kadıköy" }
  const ILCELER = ['Adalar', 'Arnavutköy', 'Ataşehir', 'Avcılar', 'Bağcılar', 'Bahçelievler', 'Bakırköy', 'Başakşehir', 'Bayrampaşa', 'Beşiktaş', 'Beykoz', 'Beylikdüzü', 'Beyoğlu', 'Büyükçekmece', 'Çatalca', 'Çekmeköy', 'Esenler', 'Esenyurt', 'Eyüpsultan', 'Fatih', 'Gaziosmanpaşa', 'Güngören', 'Kadıköy', 'Kağıthane', 'Kartal', 'Küçükçekmece', 'Maltepe', 'Pendik', 'Sancaktepe', 'Sarıyer', 'Silivri', 'Sultanbeyli', 'Sultangazi', 'Şile', 'Şişli', 'Tuzla', 'Ümraniye', 'Üsküdar', 'Zeytinburnu'];
  // Türkçe harfleri tanıyan kelime sınırı (\b "ı" ile biten kelimede çalışmıyor)
  const K = (govde, bayrak = 'giu') => new RegExp('(?<![\\p{L}\\d])(?:' + govde + ')(?![\\p{L}\\d])', bayrak);
  const KISA = [
    [K('cad(?:desi)?\\.?|cd\\.?'), 'Caddesi'], [K('sok(?:ak|ağı)?\\.?|sk\\.?'), 'Sokak'], [K('mah(?:alle(?:si)?)?\\.?|mh\\.?'), 'Mahallesi'],
    [K('bulv(?:arı)?\\.?|blv\\.?|bul\\.'), 'Bulvarı'], [K('meyd(?:anı)?\\.?'), 'Meydanı'], [K('çık(?:mazı)?\\.?'), 'Çıkmazı'],
  ];
  const YOL_KEL = K('no|numara|cad(?:desi)?|cd|sok(?:ak)?|sk|bulv(?:arı)?|blv|mah(?:allesi)?|mh|yolu|çıkmazı|meydanı');
  function adresMi(s) {
    // bir sayı ve bir yol kelimesi ya da "12/3" varsa adres say
    YOL_KEL.lastIndex = 0;
    return /\d/.test(s) && (YOL_KEL.test(s) || /\d+\s*\/\s*\d+/.test(s));
  }
  function adresCoz(ham) {
    let s = ' ' + String(ham).replace(/\s+/g, ' ') + ' ';
    // daire, kat, posta kodu ve şehir adı adreste gereksiz
    s = s.replace(K('(?:d|daire|kat|k|blok|apt\\.?|apartmanı)\\s*[:.]?\\s*\\d+[a-z]?'), ' ').replace(/\b34\d{3}\b/g, ' ').replace(K('i̇stanbul|istanbul'), ' ').replace(/\//g, ' / ');
    let no = null;
    const m = s.match(K('(?:no|numara|nr)\\s*[:.]?\\s*(\\d+[a-z]?)', 'iu')) || s.match(K('(?:caddesi|cad\\.?|cd\\.?|sokak|sok\\.?|sk\\.?|bulvarı|bulv\\.?|blv\\.?|yolu)\\s*,?\\s*(\\d+[a-z]?)', 'iu')) || s.match(/\b(\d+[a-z]?)\s*\/\s*\d+/) || s.match(/\b(\d+[a-z]?)\s*$/);
    if (m) { no = m[1]; s = s.replace(m[0], m[0].replace(m[1], ' ')).replace(K('(?:no|numara|nr)\\s*[:.]?'), ' '); }
    s = s.replace(/\s\/\s\d+/g, ' ');
    for (const [r, t] of KISA) s = s.replace(r, t);
    s = s.replace(/[,;]/g, ' ').replace(/\s+/g, ' ').trim();
    let ilce = null;
    for (const i of ILCELER) { const r = new RegExp('(^|\\s)' + i + '(\\s|$)', 'i'); if (r.test(s) && !new RegExp(i + '\\s+(Caddesi|Sokak|Bulvarı|Mahallesi)', 'i').test(s)) { ilce = i; s = s.replace(r, ' ').trim(); break; } }
    let mah = null;
    const mm = s.match(/(.*?)\s*Mahallesi(?![\p{L}])/u);
    if (mm && mm[1]) { mah = mm[1].trim(); s = s.replace(mm[0], ' ').trim(); }
    const yol = s.replace(/\s+/g, ' ').trim();
    return { yol, no, mah, ilce };
  }

  // Nominatim (OpenStreetMap) ile kapı numarasına kadar ara. Kullanım kuralı: saniyede en fazla 1 istek, sonuçlar önbellekte.
  const onbellek = new Map(); let sonIstek = 0;
  const BBOX = '27.95,41.6,29.95,40.78';
  async function nominatim(q, getir) {
    if (onbellek.has(q)) return onbellek.get(q);
    const bekle = sonIstek + 1100 - Date.now(); sonIstek = Math.max(Date.now(), sonIstek + 1100);
    if (bekle > 0) await new Promise((r) => setTimeout(r, bekle));
    const u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=tr&bounded=1&accept-language=tr&viewbox=' + BBOX + '&q=' + encodeURIComponent(q);
    const j = await getir(u);
    onbellek.set(q, j); return j;
  }
  const noEsit = (a, b) => a && b && String(a).toLowerCase().replace(/\s/g, '').split(/[;,]/).some((x) => x === String(b).toLowerCase() || x.replace(/[a-z]$/, '') === String(b).replace(/[a-z]$/i, ''));
  function puanla(r, c) {
    const a = r.address || {}, n = (x) => norm(x || '');
    let p = 0;
    const yolN = n(c.yol).replace(/ (caddesi|sokak|bulvari|yolu)$/, '');
    if (n(a.road || a.pedestrian || r.name).includes(yolN)) p += 3; else p -= 5;
    if (c.ilce && [a.city_district, a.town, a.county, a.suburb].some((x) => n(x) === n(c.ilce))) p += 2; else if (c.ilce) p -= 3;
    if (c.mah && [a.suburb, a.quarter, a.neighbourhood].some((x) => n(x).startsWith(n(c.mah)))) p += 1;
    return p;
  }
  // sonuç: [{ad, alt, lat, lon, tam}] (tam: kapı numarası haritada bulundu)
  async function adresBul(ham, getir) {
    const c = adresCoz(ham); if (!c.yol || c.yol.length < 3) return [];
    const ek = (m) => (m && c.mah ? ' ' + c.mah + ' Mahallesi' : '') + (c.ilce ? ' ' + c.ilce : '');
    const ozet = (r) => { const a = r.address || {}; const p = [a.suburb || a.quarter || a.neighbourhood, a.city_district || a.town || a.county].filter(Boolean); return p.filter((x, i) => !p.some((y, j) => j !== i && y.length > x.length && y.startsWith(x))).filter((x, i, d) => d.indexOf(x) === i).join(', '); };
    const yolAd = (r) => { const a = r.address || {}; return a.road || a.pedestrian || r.name || c.yol; };
    let bulunan = [];
    if (c.no) {
      for (const m of c.mah ? [true, false] : [false]) {
        const j = await nominatim(`${c.yol} ${c.no}${ek(m)}`, getir);
        bulunan = j.filter((r) => noEsit((r.address || {}).house_number, c.no) && puanla(r, c) > 0);
        if (bulunan.length) break;
      }
      if (bulunan.length) {
        bulunan.sort((a, b) => puanla(b, c) - puanla(a, c));
        const r = bulunan[0];
        return [{ ad: `${yolAd(r)} No:${c.no}`, alt: ozet(r), lat: +r.lat, lon: +r.lon, tam: true }];
      }
    }
    // kapı numarası haritada yoksa: yola götür
    const j = await nominatim(`${c.yol}${ek(true)}`, getir);
    const yollar = j.filter((r) => puanla(r, c) > 0).sort((a, b) => puanla(b, c) - puanla(a, c));
    const gor = new Set(), out = [];
    for (const r of yollar) {
      const k = yolAd(r) + '|' + ozet(r); if (gor.has(k)) continue; gor.add(k);
      out.push({ ad: yolAd(r) + (c.no ? ` No:${c.no}` : ''), alt: (ozet(r) ? ozet(r) + ' · ' : '') + (c.no ? 'kapı no haritada yok, caddeye götürür' : 'yol'), lat: +r.lat, lon: +r.lon, tam: false });
      if (out.length >= 3) break;
    }
    return out;
  }

  const api = { norm, dizin, onekMesafe, adresMi, adresCoz, adresBul, ILCELER };
  if (typeof module !== 'undefined') module.exports = api; else root.Bul = api;
})(typeof window !== 'undefined' ? window : globalThis);
