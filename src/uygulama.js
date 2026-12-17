{
// ---------- sabitler
const R = window.Rota;
// raylı + vapur + Metrobüs (data.js) ve İETT otobüsleri (otobus.js)
const RAYLI = window.HATLAR;
const HATLAR = RAYLI.concat(window.OTOBUS ? R.otobusHatlari(window.OTOBUS, RAYLI.map((h) => h.id)) : []);
const TURLER = [
  ['metro', 'Metro', '#e32119'], ['marmaray', 'Marmaray', '#3fb6e8'], ['tram', 'Tramvay', '#1f6fd0'],
  ['metrobus', 'Metrobüs', '#d9d9d9'], ['bus', 'Otobüs', R.OTOBUS_RENK], ['ferry', 'Vapur', '#5fd7ff'], ['funicular', 'Füniküler', '#8aa33a'], ['cable', 'Teleferik', '#e07a5f'],
];
const TUR_AD = Object.fromEntries(TURLER.map((t) => [t[0], t[1]]));
// "en yakın ..." için türler: [tür, görünen ad, renk, aramada eşleşen kelimeler]
const YAKIN_TUR = [
  ['marmaray', 'Marmaray', '#3fb6e8', ['marmaray', 'banliyo', 'tren']], ['metro', 'Metro', '#e32119', ['metro']],
  ['metrobus', 'Metrobüs', '#d9d9d9', ['metrobus']], ['tram', 'Tramvay', '#1f6fd0', ['tramvay']], ['ferry', 'İskele', '#5fd7ff', ['iskele', 'vapur']],
];
const HIZLI = [
  ['Taksim', 41.0369, 28.9850], ['Sultanahmet', 41.0054, 28.9768], ['Galata Kulesi', 41.0256, 28.9742],
  ['Kadıköy Çarşı', 40.9906, 29.0260], ['Beşiktaş', 41.0430, 29.0060], ['Üsküdar Sahil', 41.0265, 29.0145],
  ['Kapalıçarşı', 41.0107, 28.9680], ['Ortaköy', 41.0473, 29.0270], ['İstanbul Havalimanı', 41.2610, 28.7420],
];
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const trN = (s) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const aciklik = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
const yaziRenk = (hex) => (aciklik(hex) > 150 ? '#0d0709' : '#ffffff');
const rozet = (h) => `<span class="rozet" style="background:${h.color};color:${yaziRenk(h.color)}">${esc(h.kind === 'ferry' ? 'Vapur' : h.kind === 'metrobus' ? 'Metrobüs' : h.id)}</span>`;
// aynı hattın iki yönü tek rozet
const tekil = (hs) => hs.filter((h, i) => hs.findIndex((x) => x.id === h.id) === i);
const YURU_IKON = '<svg viewBox="0 0 24 24"><circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 3v3M8 11l3-3 3 2 2 3M11 8l-1 6"/></svg>';
const dkYaz = (d) => { d = Math.max(1, Math.round(d)); return d < 60 ? d + ' dk' : Math.floor(d / 60) + ' sa ' + (d % 60 ? (d % 60) + ' dk' : ''); };
const mYaz = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km');
const saatYaz = (dk) => { const t = ((Math.round(dk) % 1440) + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const mobil = () => matchMedia('(max-width:720px)').matches;
const kayit = { al(k, v) { try { const x = localStorage.getItem('efendirota.' + k); return x ? JSON.parse(x) : v; } catch (e) { return v; } }, koy(k, v) { try { localStorage.setItem('efendirota.' + k, JSON.stringify(v)); } catch (e) {} } };

// ---------- durum
const ag = R.Ag(HATLAR);
const S = {
  A: null, B: null, tercih: kayit.al('tercih', 'hizli'),
  turler: new Set(kayit.al('turler', TURLER.map((t) => t[0])).concat(kayit.al('otobusVar', false) ? [] : ['bus'])),
  sonuclar: [], secili: 0, ucus: null,
};
kayit.koy('otobusVar', true);
const simdi = new Date();
$('#saat').value = String(simdi.getHours()).padStart(2, '0') + ':' + String(simdi.getMinutes()).padStart(2, '0');

// tekil durak listesi (arama için)
const DURAKLAR = [], adaGore = new Map();
HATLAR.forEach((h) => h.stops.forEach(([ad, lat, lon]) => {
  const l = adaGore.get(ad) || []; if (!l.length) adaGore.set(ad, l);
  // otobüste karşılıklı duraklar birleşir; raylıyla otobüs aynı adlı olsa da ayrı tutulur
  const var_ = l.find((d) => (d.otobus === (h.kind === 'bus')) && R.mesafe([d.lat, d.lon], [lat, lon]) < (h.kind === 'bus' ? 250 : 500));
  if (var_) { if (!var_.hatlar.includes(h)) var_.hatlar.push(h); return; }
  const d = { ad, lat, lon, n: trN(ad), hatlar: [h], otobus: h.kind === 'bus' };
  l.push(d); DURAKLAR.push(d);
}));

// ---------- harita
const yk = $('#yukleniyor');
if (!window.maplibregl) { $('#ykYazi').textContent = 'Harita yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.'; throw new Error('maplibre yok'); }
const map = new maplibregl.Map({
  container: 'map', style: 'https://tiles.openfreemap.org/styles/dark',
  center: [28.985, 41.03], zoom: 12.4, pitch: 58, bearing: -18, maxPitch: 78, antialias: true,
  attributionControl: { compact: true },
});
setTimeout(() => yk.classList.add('git'), 9000);
map.on('error', (e) => { if (!map.isStyleLoaded()) $('#ykYazi').textContent = 'Harita sunucusuna ulaşılamadı. İnternetini kontrol et.'; console.warn(e && e.error); });

let FONT = ['Noto Sans Regular'], FONT_B = ['Noto Sans Bold'];
function stilGuzellestir() {
  const st = map.getStyle();
  let ilkEtiket;
  for (const l of st.layers) {
    const sl = l['source-layer'];
    if (l.type === 'symbol' && l.layout && l.layout['text-font'] && !ilkEtiket) { ilkEtiket = l.id; }
    if (l.type === 'symbol' && l.layout && Array.isArray(l.layout['text-font'])) {
      FONT = l.layout['text-font'];
      try { map.setPaintProperty(l.id, 'text-color', sl === 'water_name' ? '#5f8fa6' : '#cdb9ae'); map.setPaintProperty(l.id, 'text-halo-color', '#0d0709'); } catch (e) {}
    }
    try {
      if (l.id === 'background') map.setPaintProperty(l.id, 'background-color', '#140b0d');
      else if (sl === 'water' && l.type === 'fill') map.setPaintProperty(l.id, 'fill-color', '#08141c');
      else if (sl === 'waterway' && l.type === 'line') map.setPaintProperty(l.id, 'line-color', '#08141c');
      else if ((sl === 'park' || (sl === 'landcover' && /wood|grass|park/.test(l.id))) && l.type === 'fill') map.setPaintProperty(l.id, 'fill-color', '#142018');
      else if (sl === 'landuse' && l.type === 'fill') map.setPaintProperty(l.id, 'fill-color', '#1a0f12');
      else if (sl === 'transportation' && l.type === 'line' && !/rail|transit/.test(l.id)) {
        map.setPaintProperty(l.id, 'line-color', /casing/.test(l.id) ? '#0f0809' : ['match', ['get', 'class'], ['motorway', 'trunk'], '#6e4030', ['primary', 'secondary'], '#4d3236', ['tertiary', 'minor'], '#3a2629', '#2c1c1f']);
        map.setPaintProperty(l.id, 'line-opacity', ['match', ['get', 'class'], 'ferry', 0, 1]);
      } else if (sl === 'transportation_name' && l.type === 'symbol') {
        map.setPaintProperty(l.id, 'text-opacity', ['match', ['get', 'class'], 'ferry', 0, 1]);
      } else if (sl === 'building' || /ferry/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
    } catch (e) {}
  }
  for (const l of st.layers) if (l.type === 'symbol' && l.layout && Array.isArray(l.layout['text-font']) && /bold/i.test(l.layout['text-font'][0])) { FONT_B = l.layout['text-font']; break; }
  map.addLayer({
    id: 'bina3d', type: 'fill-extrusion', source: Object.keys(st.sources).find((s) => st.sources[s].type === 'vector'), 'source-layer': 'building', minzoom: 12.5,
    paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#361c21', 20, '#4b262d', 60, '#6a3038', 150, '#94353a'],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 12.5, 0, 13.6, ['coalesce', ['get', 'render_height'], 8]],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': 0.88, 'fill-extrusion-vertical-gradient': true,
    },
  }, ilkEtiket);
  try { map.setLight({ anchor: 'viewport', color: '#ffe0b0', intensity: 0.38, position: [1.4, 200, 35] }); } catch (e) {}
  try { map.setSky({ 'sky-color': '#1d0e12', 'horizon-color': '#4a1f22', 'fog-color': '#0d0709', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.35, 'atmosphere-blend': 0.4 }); } catch (e) {}
}

function hatKatmanlari() {
  const fc = { type: 'FeatureCollection', features: RAYLI.map((h, i) => ({ type: 'Feature', id: i, properties: { id: h.id, renk: h.color, tur: h.kind }, geometry: { type: 'MultiLineString', coordinates: h.segs } })) };
  map.addSource('hatlar', { type: 'geojson', data: fc });
  const dfc = { type: 'FeatureCollection', features: DURAKLAR.map((d, i) => ({ type: 'Feature', id: i, properties: { ad: d.ad, renk: d.hatlar[0].color, aktarma: !d.otobus && d.hatlar.length > 1 ? 1 : 0, tur: d.hatlar[0].kind, oto: d.otobus ? 1 : 0 }, geometry: { type: 'Point', coordinates: [d.lon, d.lat] } })) };
  map.addSource('duraklar', { type: 'geojson', data: dfc });
  const gemi = ['==', ['get', 'tur'], 'ferry'];
  map.addLayer({ id: 'hat-isik', type: 'line', source: 'hatlar', filter: ['!', gemi], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'renk'], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 5, 15, 16], 'line-blur': ['interpolate', ['linear'], ['zoom'], 10, 4, 15, 12], 'line-opacity': 0.35 } });
  map.addLayer({ id: 'hat', type: 'line', source: 'hatlar', filter: ['!', gemi], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'renk'], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.6, 15, 5], 'line-opacity': 0.95 } });
  map.addLayer({ id: 'vapur', type: 'line', source: 'hatlar', filter: gemi, layout: { 'line-cap': 'round' }, paint: { 'line-color': '#5fd7ff', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 15, 3], 'line-dasharray': [1, 2.2], 'line-opacity': 0.7 } });
  const oto = ['==', ['get', 'oto'], 1];
  // otobüs durakları yakınlaşınca görünür
  map.addLayer({ id: 'durak-oto', type: 'circle', source: 'duraklar', minzoom: 14.6, filter: oto, paint: {
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 14.6, 2.5, 17, 5.5], 'circle-color': '#0d0709', 'circle-stroke-color': R.OTOBUS_RENK,
    'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 14.6, 1.2, 17, 2.5] } });
  map.addLayer({ id: 'durak-oto-ad', type: 'symbol', source: 'duraklar', minzoom: 16.2, filter: oto, layout: { 'text-field': ['get', 'ad'], 'text-font': FONT_B, 'text-size': 11, 'text-offset': [0, 1], 'text-anchor': 'top', 'text-optional': true, 'text-max-width': 8 }, paint: { 'text-color': '#f3c9b4', 'text-halo-color': '#0d0709', 'text-halo-width': 1.4 } });
  map.addLayer({ id: 'durak', type: 'circle', source: 'duraklar', minzoom: 10.5, filter: ['!', oto], paint: {
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 10.5, ['case', ['==', ['get', 'aktarma'], 1], 3, 1.8], 15, ['case', ['==', ['get', 'aktarma'], 1], 8, 6]],
    'circle-color': ['case', ['==', ['get', 'aktarma'], 1], '#fff1d2', '#0d0709'], 'circle-stroke-color': ['get', 'renk'],
    'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10.5, 1, 15, 3] } });
  map.addLayer({ id: 'durak-ad', type: 'symbol', source: 'duraklar', minzoom: 13.2, filter: ['!', oto], layout: { 'text-field': ['get', 'ad'], 'text-font': FONT_B, 'text-size': 12.5, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-optional': true, 'text-max-width': 9 }, paint: { 'text-color': '#fff1d2', 'text-halo-color': '#0d0709', 'text-halo-width': 1.6 } });
  // rota katmanları
  map.addSource('rota', { type: 'geojson', data: bosFC() });
  map.addSource('rota-uc', { type: 'geojson', data: bosFC() });
  map.addSource('akis', { type: 'geojson', data: bosFC() });
  const binis = ['==', ['get', 'tip'], 'bin'];
  map.addLayer({ id: 'rota-isik', type: 'line', source: 'rota', filter: binis, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'renk'], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 12, 16, 34], 'line-blur': ['interpolate', ['linear'], ['zoom'], 10, 7, 16, 18], 'line-opacity': 0.65 } });
  map.addLayer({ id: 'rota-kenar', type: 'line', source: 'rota', filter: binis, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#0d0709', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 6, 16, 14] } });
  map.addLayer({ id: 'rota-cizgi', type: 'line', source: 'rota', filter: binis, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'renk'], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.6, 16, 9] } });
  map.addLayer({ id: 'rota-yuru', type: 'line', source: 'rota', filter: ['==', ['get', 'tip'], 'yuru'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffcf3a', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 16, 7], 'line-dasharray': [0, 1.8] } });
  map.addLayer({ id: 'rota-durak', type: 'circle', source: 'rota-uc', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 16, 9], 'circle-color': '#fff1d2', 'circle-stroke-color': ['get', 'renk'], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, 2.5, 16, 4] } });
  map.addLayer({ id: 'rota-durak-ad', type: 'symbol', source: 'rota-uc', layout: { 'text-field': ['get', 'ad'], 'text-font': FONT_B, 'text-size': 13, 'text-offset': [0, -1.3], 'text-anchor': 'bottom', 'text-allow-overlap': false }, paint: { 'text-color': '#ffcf3a', 'text-halo-color': '#0d0709', 'text-halo-width': 2 } });
  map.addLayer({ id: 'akis-isik', type: 'circle', source: 'akis', paint: { 'circle-radius': 16, 'circle-color': '#ffcf3a', 'circle-blur': 1, 'circle-opacity': 0.8 } });
  map.addLayer({ id: 'akis', type: 'circle', source: 'akis', paint: { 'circle-radius': 5.5, 'circle-color': '#fff1d2', 'circle-stroke-color': '#c8322b', 'circle-stroke-width': 2.5 } });
  ['durak', 'durak-oto', 'hat'].forEach((id) => { map.on('mouseenter', id, () => (map.getCanvas().style.cursor = 'pointer')); map.on('mouseleave', id, () => (map.getCanvas().style.cursor = '')); });
}
const bosFC = () => ({ type: 'FeatureCollection', features: [] });

map.on('load', () => {
  stilGuzellestir(); hatKatmanlari(); avmKatman(); padGuncelle();
  yk.classList.add('git');
  bosGoster();
  if (!urlOku()) map.easeTo({ zoom: 12.8, bearing: -28, duration: 2600 });
});

// ---------- işaretler
function pinEl(renk, harf) {
  const d = document.createElement('div'); d.className = 'pin';
  d.innerHTML = `<svg viewBox="0 0 34 44"><path d="M17 43C17 43 3 27 3 16a14 14 0 0 1 28 0c0 11-14 27-14 27z" fill="${renk}"/><path d="M17 41C17 41 5 26.5 5 16A12 12 0 0 1 17 4" fill="rgba(255,255,255,.12)"/><circle cx="17" cy="16" r="6.5" fill="#0d0709"/><text x="17" y="20" text-anchor="middle" font-family="Nunito" font-weight="900" font-size="10" fill="${renk}">${harf}</text></svg>`;
  return d;
}
const isaret = { A: null, B: null, V: null };
function isaretKoy(uc) {
  const p = S[uc];
  if (isaret[uc]) { isaret[uc].remove(); isaret[uc] = null; }
  if (!p) return;
  const m = new maplibregl.Marker({ element: pinEl(uc === 'A' ? '#c8322b' : uc === 'V' ? '#5fd7ff' : '#ffcf3a', uc === 'V' ? '•' : uc), anchor: 'bottom', draggable: true }).setLngLat([p.lon, p.lat]).addTo(map);
  m.on('dragend', () => { const ll = m.getLngLat(); yerAta(uc, { lat: ll.lat, lon: ll.lng, ad: 'İşaretli nokta' }, false); adresBul(uc); });
  isaret[uc] = m;
}
function yerAta(uc, p, uc_ucus = true) {
  S[uc] = p; $('#gir' + uc).value = p ? p.ad : '';
  isaretKoy(uc);
  if (S.A && S.B) hesapla(true);
  else if (p && uc_ucus) map.flyTo({ center: [p.lon, p.lat], zoom: 15, pitch: 60, duration: 1600 });
  if (!(S.A && S.B)) bosGoster();
}
async function adresBul(uc) {
  const p = S[uc]; if (!p) return;
  try {
    const r = await fetch(`https://photon.komoot.io/reverse?lat=${p.lat}&lon=${p.lon}&limit=1`);
    const j = await r.json(); const f = j.features && j.features[0];
    if (f && S[uc] === p) { p.ad = photonAd(f.properties).ad; $('#gir' + uc).value = p.ad; if (S.sonuclar.length) sonucCiz(); }
  } catch (e) {}
}
function photonAd(pr) {
  const ad = pr.name || [pr.street, pr.housenumber].filter(Boolean).join(' ') || pr.district || pr.city || 'Seçilen yer';
  const alt = [pr.district || pr.locality, pr.city !== 'İstanbul' ? pr.city : pr.county].filter((x, i, a) => x && a.indexOf(x) === i && x !== ad).join(', ');
  return { ad, alt };
}

// ---------- harita tıklama
let popup = null;
map.on('click', (e) => {
  if (S.ucus) return;
  const fa = map.getLayer('avm') ? map.queryRenderedFeatures(e.point, { layers: ['avm'] })[0] : null;
  const f = fa || map.queryRenderedFeatures(e.point, { layers: ['durak', 'durak-oto'] })[0];
  const p = f ? { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], ad: f.properties.ad } : { lat: e.lngLat.lat, lon: e.lngLat.lng, ad: 'İşaretli nokta' };
  if (popup) popup.remove();
  const d = document.createElement('div');
  const dk = !fa && f ? DURAKLAR[f.id] : null;
  const alt = fa ? 'AVM' : dk ? `<span class="rozetler">${tekil(dk.hatlar).slice(0, 12).map(rozet).join('')}</span>` : f ? 'Durak' : p.lat.toFixed(4) + ', ' + p.lon.toFixed(4);
  d.innerHTML = `<div class="baslik">${esc(p.ad)}</div><div class="alt">${alt}</div><div class="pb"><button class="pa">Buradan başla</button><button class="pz">Buraya git</button></div><button class="pv">+ Ara durak yap</button>
    <div class="py"><small>Buradan en yakın</small><div>${YAKIN_TUR.map(([k, ad, renk]) => `<button data-yt="${k}"><i style="background:${renk}"></i>${ad}</button>`).join('')}</div></div>`;
  d.querySelector('.pa').onclick = () => { popup.remove(); yerAta('A', p); if (!f) adresBul('A'); };
  d.querySelector('.pz').onclick = () => { popup.remove(); yerAta('B', p); if (!f) adresBul('B'); };
  d.querySelector('.pv').onclick = () => { popup.remove(); araGoster(true); yerAta('V', p); if (!f) adresBul('V'); };
  d.querySelector('.py').onclick = (ev) => { const b = ev.target.closest('[data-yt]'); if (!b) return; popup.remove(); enYakinTur(b.dataset.yt, p); if (!f) adresBul('A'); };
  // telefonda alttaki panel menüyü örtmesin: menü noktanın üstünde açılsın, yer yoksa harita aşağı kaysın
  const tel = mobil();
  popup = new maplibregl.Popup({ className: 'popup', offset: 12, maxWidth: '260px', ...(tel ? { anchor: 'bottom' } : {}) }).setLngLat(e.lngLat).setDOMContent(d).addTo(map);
  if (tel) { const h = popup.getElement().offsetHeight + 24; if (e.point.y < h) map.panBy([0, -(h - e.point.y)], { duration: 300 }); }
});

// ---------- arama / öneriler
const oneriUl = $('#oneri');
let aktifGir = null, oneriler = [], oneriSec = -1, aramaZaman = 0, aramaNo = 0;
function oneriGoster() {
  if (!oneriler.length) { oneriUl.hidden = true; return; }
  oneriUl.innerHTML = oneriler.map((o, i) => `<li role="option" data-i="${i}" aria-selected="${i === oneriSec}">${o.adres ? EV : o.yakin ? `<i class="tur-nokta" style="background:${o.renk}"></i>` : o.avm ? CANTA : o.hatlar ? `<span class="rozetler">${[...new Set(tekil(o.hatlar).map(rozet))].slice(0, 3).join('')}</span>` : '<svg viewBox="0 0 24 24" style="width:20px;height:20px;flex:none;color:#a8958c"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>'}<span><span class="ad">${esc(o.ad)}</span><span class="alt">${esc(o.alt || '')}</span></span></li>`).join('');
  oneriUl.style.top = (aktifGir.closest('.alan').offsetTop + 54) + 'px';
  oneriUl.hidden = false;
}
function oneriSecildi(o) {
  if (!o || o.bekliyor) return;
  const uc = aktifGir.id.slice(3);
  oneriUl.hidden = true; oneriler = []; hayaletSil(aktifGir);
  aktifGir.blur();
  if (o.yakin) { $('#girB').value = ''; return enYakinTur(o.yakin); }
  yerAta(uc, { lat: o.lat, lon: o.lon, ad: o.ad });
}
oneriUl.addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); oneriSecildi(oneriler[+li.dataset.i]); } });
for (const g of [$('#girA'), $('#girV'), $('#girB')]) {
  g.addEventListener('focus', () => { aktifGir = g; g.select(); if (mobil()) panelBoy('buyuk'); });
  g.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== g) { if (aktifGir === g) oneriUl.hidden = true; hayaletSil(g); } }, 150));
  g.addEventListener('input', () => {
    aktifGir = g; const q = trN(g.value); oneriSec = -1;
    if (q.length < 2) { adresNo++; oneriler = []; oneriGoster(); hayaletSil(g); return; }
    // yazım hatasını affeden yerel arama (duraklar, semtler, AVM'ler)
    const yerel = dizinAl().ara(g.value, 7).map(({ k, duzeltme }, i) => ({ ...k, alt: (duzeltme && i === 0 ? 'Bunu mu demek istedin? · ' : '') + k.alt, duz: duzeltme }));
    // "avm" yazınca bütün AVM'ler
    if (q.length >= 3 && ('avm alisveris merkezi'.startsWith(q) || q === 'avm')) yerel.unshift(...AVMLER.slice(0, 8).map(avmOneri));
    // "marmaray", "en yakın metro", "iskele"... → en hızlı varılan o türden durak
    if (g.id === 'girB' && q.length >= 3) {
      const kel = q.split(' ').filter((w) => w.length >= 3 && !['yakin', 'en', 'durak', 'istasyon'].includes(w));
      const yt = YAKIN_TUR.filter(([k, ad, , es]) => kel.some((w) => es.some((e) => e.startsWith(w))));
      yerel.unshift(...yt.map(([k, ad, renk]) => ({ ad: `En yakın ${ad}${k === 'ferry' ? '' : ' durağı'}`, alt: S.A ? `${S.A.ad} noktasından en hızlı varılan` : 'Konumundan en hızlı varılan', yakin: k, renk })));
    }
    // kapı numaralı adres: OpenStreetMap'te ara (yazmayı bitirince)
    const adres = Bul.adresMi(g.value);
    if (adres) yerel.unshift({ ad: 'Adres aranıyor…', alt: Bul.adresCoz(g.value).yol + (Bul.adresCoz(g.value).no ? ' No:' + Bul.adresCoz(g.value).no : ''), adres: true, bekliyor: true });
    oneriler = yerel; oneriGoster(); hayaletCiz(g);
    clearTimeout(aramaZaman); clearTimeout(adresZaman);
    if (adres) {
      const no = ++adresNo, deger = g.value;
      adresZaman = setTimeout(async () => {
        let bul = [];
        try { bul = await Bul.adresBul(deger, (u) => fetch(u).then((r) => r.json())); } catch (e) {}
        if (no !== adresNo || aktifGir !== g) return;
        const yer = bul.map((o) => ({ ...o, adres: true }));
        if (!yer.length) yer.push({ ad: 'Adres bulunamadı', alt: 'Cadde/sokak adını ve ilçeyi kontrol et', adres: true, bekliyor: true });
        oneriler = yer.concat(oneriler.filter((o) => !o.adres)).slice(0, 8); oneriGoster(); hayaletCiz(g);
        if (adresBekle === g) { adresBekle = null; if (!yer[0].bekliyor) oneriSecildi(yer[0]); }
      }, adresBekle === g ? 0 : 650);
    }
    const no = ++aramaNo;
    aramaZaman = setTimeout(async () => {
      try {
        const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(g.value)}&limit=6&lat=41.02&lon=28.99&bbox=27.95,40.78,29.95,41.6`);
        const j = await r.json(); if (no !== aramaNo) return;
        const uzak = (j.features || []).map((f) => ({ ...photonAd(f.properties), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }))
          .filter((o) => !yerel.some((y) => R.mesafe([y.lat, y.lon], [o.lat, o.lon]) < 150));
        oneriler = oneriler.filter((o) => o.adres).concat(yerel.filter((o) => !o.adres), uzak).slice(0, 8); oneriGoster(); hayaletCiz(g);
      } catch (e) {}
    }, 280);
  });
  g.addEventListener('keydown', (e) => {
    if ((e.key === 'Tab' || (e.key === 'ArrowRight' && g.selectionStart === g.value.length)) && hayalet.has(g) && !e.shiftKey) {
      e.preventDefault(); oneriSecildi(hayalet.get(g)); return;
    }
    if (e.key === 'Enter' && oneriler.length && aktifGir === g) {
      e.preventDefault(); const o = oneriler[oneriUl.hidden ? 0 : Math.max(0, oneriSec)];
      // adres hâlâ aranıyorsa bulununca kendisi seçilsin
      if (o && o.bekliyor && o.ad === 'Adres aranıyor…') adresBekle = g; else oneriSecildi(o);
      return;
    }
    if (oneriUl.hidden || !oneriler.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); oneriSec = (oneriSec + (e.key === 'ArrowDown' ? 1 : -1) + oneriler.length) % oneriler.length; oneriGoster(); }
    else if (e.key === 'Enter') { e.preventDefault(); oneriSecildi(oneriler[Math.max(0, oneriSec)]); }
    else if (e.key === 'Escape') { oneriUl.hidden = true; }
  });
}
$('#degis').onclick = () => { [S.A, S.B] = [S.B, S.A]; $('#girA').value = S.A ? S.A.ad : ''; $('#girB').value = S.B ? S.B.ad : ''; isaretKoy('A'); isaretKoy('B'); if (S.A && S.B) hesapla(true); };
$('#temizle').onclick = () => { takipBitir(); S.paylasilan = null; if (isaret.P) { isaret.P.remove(); isaret.P = null; } urlTemizle(); S.A = S.B = S.V = null; isaretKoy('A'); isaretKoy('B'); isaretKoy('V'); araGoster(false); $('#girA').value = $('#girB').value = $('#girV').value = ''; S.sonuclar = []; rotaCiz(null); bosGoster(); };
$('#konum').onclick = () => benimKonumAl();
function uyar(t) { const s = $('#sonuc'); const n = document.createElement('div'); n.className = 'not'; n.textContent = t; s.prepend(n); setTimeout(() => n.remove(), 6000); }

// ---------- tercihler
function tercihSec(t) {
  S.tercih = t;
  document.querySelectorAll('[data-tercih]').forEach((x) => { const s = x.dataset.tercih === t; x.classList.toggle('secili', s); x.setAttribute('aria-checked', s); });
}
tercihSec(S.tercih);
document.querySelectorAll('[data-tercih]').forEach((b) => {
  b.onclick = () => { tercihSec(b.dataset.tercih); kayit.koy('tercih', S.tercih); if (S.A && S.B) hesapla(false); };
});
$('#turler').innerHTML = TURLER.map(([k, ad, r]) => `<button class="tur" data-tur="${k}" aria-pressed="${S.turler.has(k)}"><i style="background:${r}"></i>${ad}</button>`).join('');
$('#turler').onclick = (e) => {
  const b = e.target.closest('.tur'); if (!b) return;
  const k = b.dataset.tur; S.turler.has(k) ? S.turler.delete(k) : S.turler.add(k);
  b.setAttribute('aria-pressed', S.turler.has(k)); kayit.koy('turler', [...S.turler]);
  if (S.A && S.B) hesapla(false);
};
$('#saat').onchange = () => { if (S.A && S.B) hesapla(false); };
const cikisDk = () => { const [h, m] = ($('#saat').value || '12:00').split(':').map(Number); return h * 60 + m; };

// ---------- hesap
const optAl = () => { const saat = cikisDk() / 60; return { saat, turler: S.turler, yuruKatsayi: S.tercih === 'azyuru' ? 2.4 : 1, aktarmaCeza: S.tercih === 'azaktarma' ? 12 : 2.5 }; };
// ara duraklı rota: A → V ve V → B ayrı hesaplanır, ikinci bacak varış saatinden başlar
function birlestir(r1, r2) {
  const l1 = r1.legs.map((l) => (l.tip === 'yuru' && l.hedef === 'Varış' ? { ...l, hedef: S.V.ad, ara: true } : l));
  return { legs: [...l1, { tip: 'mola', sure: 0 }, ...r2.legs], toplam: r1.toplam + r2.toplam, yuruDk: r1.yuruDk + r2.yuruDk, aktarma: r1.aktarma + r2.aktarma, imza: r1.imza + '|' + r2.imza };
}
function araliSecenekler(opt) {
  const A = [S.A.lat, S.A.lon], V = [S.V.lat, S.V.lon], B = [S.B.lat, S.B.lon];
  const s1 = R.secenekler(ag, A, V, opt); if (!s1.length) return [];
  const s2 = R.secenekler(ag, V, B, { ...opt, saat: (opt.saat + s1[0].toplam / 60) % 24 }); if (!s2.length) return [];
  const ciftler = [[0, 0], ...s1.slice(1).map((_, i) => [i + 1, 0]), ...s2.slice(1).map((_, j) => [0, j + 1])];
  const goruldu = new Set();
  return ciftler.map(([i, j]) => birlestir(s1[i], s2[j])).sort((x, y) => x.toplam - y.toplam)
    .filter((r) => !goruldu.has(r.imza) && goruldu.add(r.imza)).slice(0, 4);
}
function hesapla(kamera, imza) {
  const opt = optAl(), saat = opt.saat;
  S.sonuclar = S.V ? araliSecenekler(opt) : R.secenekler(ag, [S.A.lat, S.A.lon], [S.B.lat, S.B.lon], opt);
  S.sonuclar.forEach((r) => r.legs.forEach((l) => { if (l.tip === 'yuru') l.geom = [[l.from[1], l.from[0]], [l.to[1], l.to[0]]]; }));
  S.secili = Math.max(0, imza ? S.sonuclar.findIndex((r) => r.imza === imza) : 0); S.gece = !(saat >= 6 || saat < 0.5);
  sonucCiz(); rotaCiz(S.sonuclar[S.secili], kamera); urlYaz();
  if (mobil()) panelBoy('');
  yuruyusIyilestir(S.sonuclar); otobusIyilestir(S.sonuclar);
}
function ozet(r) {
  const tum = r.toplam;
  const serit = r.legs.map((l) => {
    if (l.tip === 'yuru') return `<span class="w" style="flex:${l.sure}"></span>`;
    if (l.tip === 'mola') return '<span class="mola"></span>';
    const h = HATLAR[l.h];
    return `<span class="bk" style="flex:${l.bekle}"></span><span style="flex:${l.sure};background:${h.color}"></span>`;
  }).join('');
  const kisa = r.legs.map((l) => l.tip === 'mola' ? '<i class="tur-nokta" style="background:#5fd7ff" title="Ara durak"></i>' : l.tip === 'yuru' ? `<span class="yuruk">${YURU_IKON}${Math.max(1, Math.round(l.sure))}</span>` : rozet(HATLAR[l.h])).join('<span class="ok">›</span>');
  return { serit, kisa, tum };
}
function etiketler() {
  const e = {}; if (!S.sonuclar.length) return e;
  e[0] = 'En hızlı';
  const az = S.sonuclar.reduce((m, r, i) => (r.yuruDk < S.sonuclar[m].yuruDk - 3 ? i : m), 0);
  if (az !== 0) e[az] = 'En az yürüme';
  S.sonuclar.forEach((r, i) => { if (r.imza === 'yuru' && !e[i]) e[i] = 'Yürüyerek'; });
  return e;
}
function sonucCiz() {
  const s = $('#sonuc'), et = etiketler(), cik = cikisDk();
  if (!S.sonuclar.length) { s.innerHTML = `<div class="bos"><b>Rota bulunamadı</b>Seçili ulaşım türleriyle bu iki nokta arasında yol çıkmadı. Birkaç türü yeniden açmayı dene.</div>`; return; }
  let h = '';
  if (S.takip) h += `<div id="takipKart" class="takip">${takipHtml()}</div>`;
  if (S.gece) h += `<div class="not">Gece saati: metro, tramvay ve vapur kapalı kabul edildi. Metrobüs 24 saat çalışır.</div>`;
  S.sonuclar.forEach((r, i) => {
    const o = ozet(r), sec = i === S.secili;
    h += `<button class="secenek${sec ? ' secili' : ''}" data-i="${i}" aria-expanded="${sec}">
      <div class="sec-ust"><span class="dk">${Math.round(r.toplam)}<small>dk</small></span><span class="varis">${saatYaz(cik + r.toplam)} varış</span>${et[i] ? `<span class="etiket${r.imza === 'yuru' ? ' yuru' : ''}">${et[i]}</span>` : ''}</div>
      <div class="serit">${o.serit}</div>
      <div class="adimlar-kisa">${o.kisa}</div>
      <div class="meta">${r.imza === 'yuru' ? mYaz(r.legs[0].m) + ' yürüyüş' : `${Math.round(r.yuruDk)} dk yürüme · ${r.aktarma ? r.aktarma + ' aktarma' : 'aktarmasız'}`}</div>
    </button>`;
    if (sec) h += detay(r);
  });
  s.innerHTML = h;
}
function yon(h, l) {
  if (h.kind === 'ferry') return h.stops[l.b][0].replace(' İskelesi', '') + ' vapuruna bin';
  if (h.loop) return 'Moda yönüne bin';
  if (h.kind === 'bus') return `${h.yon} yönüne bin`;
  const son = l.b > l.a ? h.stops[h.stops.length - 1][0] : h.stops[0][0];
  return son + ' yönüne bin';
}
function detay(r) {
  let t = cikisDk(), h = `<div class="detay"><div class="detay-bas"><button class="btn ana" data-ucus><svg viewBox="0 0 24 24"><path d="M3 11l18-8-8 18-2-8z"/></svg>${S.ucus ? 'Durdur' : '3D izle'}</button><button class="btn ikinci" data-sigdir><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>Tümünü gör</button><button class="btn ikinci" data-paylas><svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>Paylaş</button></div><ol class="zaman">`;
  const adim = (cls, renk, saat, baslik, alt, ek = '') => `<li class="adim ${cls}" style="--c:${renk}"><span class="saatc">${saat}</span><span class="cizgi"><i></i></span><div class="ic"><b>${baslik}</b><span>${alt}</span>${ek}</div></li>`;
  h += adim('', '#c8322b', saatYaz(t), esc(S.A.ad), 'Başlangıç');
  for (const l of r.legs) {
    if (l.tip === 'mola') { h += adim('mola', '#5fd7ff', saatYaz(t), esc(S.V.ad), 'Ara durak'); continue; }
    if (l.tip === 'yuru') {
      h += adim('yuru', '#a8958c', '', `Yürü · ${dkYaz(l.sure)}`, `${mYaz(l.m)} · ${esc(l.hedef === 'Varış' ? S.B.ad : l.hedef)} ${l.hedef === 'Varış' || l.ara ? 'noktasına' : 'durağına'}`);
      t += l.sure;
    } else {
      const H = HATLAR[l.h], n = H.stops.length - (H.loop ? 1 : 0);
      const ara = []; const yonu = l.b > l.a ? 1 : -1;
      for (let s = l.a; s !== l.b + yonu; s += yonu) ara.push(H.stops[((s % n) + n) % n][0]);
      t += l.bekle;
      h += adim('', H.color, saatYaz(t), `${rozet(H)} ${esc(yon(H, l))}`,
        `${esc(ara[0])} → ${esc(ara[ara.length - 1])} · ${l.durak} durak · ${dkYaz(l.sure)}${l.bekle >= 1 ? ` · bekleme ~${Math.round(l.bekle)} dk` : ''}`,
        ara.length > 2 ? `<details><summary>Duraklar (${ara.length})</summary><ol>${ara.map((a) => `<li>${esc(a)}</li>`).join('')}</ol></details>` : '');
      t += l.sure;
    }
  }
  h += adim('son', '#ffcf3a', saatYaz(t), esc(S.B.ad), 'Varış');
  return h + '</ol></div>';
}
$('#sonuc').addEventListener('click', (e) => {
  if (e.target.closest('[data-ucus]')) { S.ucus ? ucusBitir() : ucusBasla(); return; }
  if (e.target.closest('[data-paylas]')) { paylasAc('rota'); return; }
  if (e.target.closest('[data-avmgit]')) { enYakinAvm(); return; }
  const yb = e.target.closest('[data-yt]'); if (yb) { enYakinTur(yb.dataset.yt); return; }
  if (e.target.closest('[data-takipbitir]')) { takipBitir(); urlYaz(); sonucCiz(); return; }
  const pk = e.target.closest('[data-pk]');
  if (pk) { const p = S.paylasilan; if (pk.dataset.pk === 'git') { yerAta('B', { lat: p.lat, lon: p.lon, ad: p.ad ? p.ad + ' (konum)' : 'Paylaşılan konum' }); if (!S.A) benimKonumAl(); } else map.flyTo({ center: [p.lon, p.lat], zoom: 16, pitch: 60 }); return; }
  if (e.target.closest('[data-sigdir]')) { sigdir(S.sonuclar[S.secili]); return; }
  const hz = e.target.closest('[data-hizli]');
  if (hz) { const [ad, la, lo] = HIZLI[+hz.dataset.hizli]; yerAta(S.A ? 'B' : 'A', { lat: la, lon: lo, ad }); return; }
  const k = e.target.closest('.secenek'); if (!k || e.target.closest('details')) return;
  const i = +k.dataset.i; if (i === S.secili) return;
  ucusBitir(); S.secili = i; sonucCiz(); rotaCiz(S.sonuclar[i], true); urlYaz();
});
function bosGoster() {
  const s = $('#sonuc');
  s.innerHTML = `<div class="bos"><b>${S.A ? 'Şimdi nereye?' : 'Nereden başlıyoruz?'}</b>Yerini yaz, haritaya dokun ya da konum düğmesine bas. Efendi Rota metro, Marmaray, tramvay, Metrobüs ve vapuru yürüyüşle birleştirip en hızlı yolu bulur.
    <div class="yakin-yer"><small>En yakın</small>${YAKIN_TUR.map(([k, ad, renk]) => `<button data-yt="${k}"><i style="background:${renk}"></i>${ad}</button>`).join('')}</div>
    <div class="hizli-yer"><button data-avmgit class="avm-cip">${CANTA}En yakın AVM</button>${HIZLI.map((h, i) => `<button data-hizli="${i}">${esc(h[0])}</button>`).join('')}</div></div>`;
  if (S.paylasilan) s.insertAdjacentHTML('afterbegin', paylasilanKart());
}

// ---------- rota çizimi
function binisGeom(l) {
  if (l.yolGeom) return l.yolGeom;
  const h = HATLAR[l.h], n = h.segs.length, c = [];
  if (l.b > l.a) for (let s = l.a; s < l.b; s++) { const g = h.segs[s % n]; c.push(...(c.length ? g.slice(1) : g)); }
  else for (let s = l.a; s > l.b; s--) { const g = h.segs[s - 1].slice().reverse(); c.push(...(c.length ? g.slice(1) : g)); }
  return c;
}
let yol = null; // akış animasyonu için tam yol
function rotaCiz(r, kamera) {
  if (!map.getSource('rota')) return;
  const sol = !!r;
  map.setPaintProperty('hat', 'line-opacity', sol ? 0.22 : 0.95);
  map.setPaintProperty('hat-isik', 'line-opacity', sol ? 0.08 : 0.35);
  map.setPaintProperty('vapur', 'line-opacity', sol ? 0.25 : 0.7);
  map.setPaintProperty('durak', 'circle-opacity', sol ? 0.35 : 1);
  map.setPaintProperty('durak', 'circle-stroke-opacity', sol ? 0.35 : 1);
  map.setPaintProperty('durak-oto', 'circle-stroke-opacity', sol ? 0.3 : 1);
  if (!r) { ['rota', 'rota-uc', 'akis'].forEach((s) => map.getSource(s).setData(bosFC())); yol = null; return; }
  const fs = [], uc = [], tum = [];
  for (const l of r.legs) {
    if (l.tip === 'mola') continue;
    const g = l.tip === 'yuru' ? l.geom : binisGeom(l);
    const renk = l.tip === 'yuru' ? '#ffcf3a' : HATLAR[l.h].color;
    fs.push({ type: 'Feature', properties: { tip: l.tip, renk }, geometry: { type: 'LineString', coordinates: g } });
    tum.push(...g);
    if (l.tip === 'bin') {
      const H = HATLAR[l.h], n = H.stops.length - (H.loop ? 1 : 0);
      for (const s of [l.a, l.b]) { const st = H.stops[s % n]; uc.push({ type: 'Feature', properties: { ad: st[0], renk: H.color }, geometry: { type: 'Point', coordinates: [st[2], st[1]] } }); }
    }
  }
  map.getSource('rota').setData({ type: 'FeatureCollection', features: fs });
  map.getSource('rota-uc').setData({ type: 'FeatureCollection', features: uc });
  yol = yolHazirla(tum);
  if (kamera) sigdir(r);
}
// panelin kapladığı alanı haritaya kalıcı boşluk olarak ver; ortalamalar görünen alana göre olsun
function padGuncelle() {
  map.setPadding(mobil() ? { top: 0, bottom: $('#panel').offsetHeight, left: 0, right: 0 } : { top: 0, bottom: 0, left: 420, right: 0 });
}
const harPad = () => (mobil() ? { top: 90, bottom: 40, left: 36, right: 70 } : { top: 70, bottom: 70, left: 50, right: 90 });
addEventListener('resize', padGuncelle);
function sigdir(r) {
  if (!r) return;
  const b = new maplibregl.LngLatBounds();
  r.legs.forEach((l) => l.tip !== 'mola' && (l.tip === 'yuru' ? l.geom : binisGeom(l)).forEach((c) => b.extend(c)));
  map.fitBounds(b, { padding: harPad(), pitch: 50, bearing: map.getBearing(), duration: 1400, maxZoom: 16.5 });
}
function yolHazirla(c) {
  const d = [0];
  for (let i = 1; i < c.length; i++) d.push(d[i - 1] + R.mesafe([c[i - 1][1], c[i - 1][0]], [c[i][1], c[i][0]]));
  return { c, d, L: d[d.length - 1] || 1 };
}
function noktaAl(y, m) {
  let lo = 0, hi = y.d.length - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (y.d[mid] <= m) lo = mid; else hi = mid; }
  const f = (m - y.d[lo]) / ((y.d[hi] - y.d[lo]) || 1), a = y.c[lo], b = y.c[hi];
  return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], yon: Math.atan2((b[0] - a[0]) * Math.cos(a[1] * Math.PI / 180), b[1] - a[1]) * 180 / Math.PI };
}
// sürekli akan ışık + yürüme noktalarının kayması
let t0 = performance.now(), dash = 0;
const azHareket = matchMedia('(prefers-reduced-motion:reduce)').matches;
const DASH = [[0, 1.8], [0.45, 1.8], [0.9, 1.8], [1.35, 1.8]];
function kare(t) {
  requestAnimationFrame(kare);
  if (!yol || !map.getSource('akis')) return;
  if (S.ucus) {
    const u = S.ucus, k = Math.min(1, (t - u.bas) / u.sure), m = k * yol.L;
    const { p, yon: y } = noktaAl(yol, m);
    u.bear += ((((y - u.bear) % 360) + 540) % 360 - 180) * 0.04;
    map.jumpTo({ center: p, bearing: u.bear, pitch: 66, zoom: u.zoom });
    map.getSource('akis').setData({ type: 'Point', coordinates: p });
    if (k >= 1) ucusBitir(true);
    return;
  }
  if (azHareket) return;
  const per = Math.max(4500, Math.min(11000, yol.L / 2.2));
  const { p } = noktaAl(yol, (((t - t0) % per) / per) * yol.L);
  map.getSource('akis').setData({ type: 'Point', coordinates: p });
  const di = Math.floor(t / 140) % DASH.length;
  if (di !== dash) { dash = di; try { map.setPaintProperty('rota-yuru', 'line-dasharray', DASH[di]); } catch (e) {} }
}
requestAnimationFrame(kare);
function ucusBasla() {
  if (!yol) return;
  if (mobil()) panelBoy('kucuk');
  S.ucus = { bas: performance.now() + 900, sure: Math.max(14000, Math.min(42000, yol.L * 1.4)), bear: map.getBearing(), zoom: yol.L > 15000 ? 14.6 : 15.8 };
  map.flyTo({ center: yol.c[0], zoom: S.ucus.zoom, pitch: 66, duration: 900 });
  document.querySelectorAll('[data-ucus]').forEach((b) => (b.lastChild.textContent = 'Durdur'));
}
function ucusBitir(sonaGeldi) {
  if (!S.ucus) return;
  S.ucus = null;
  document.querySelectorAll('[data-ucus]').forEach((b) => (b.lastChild.textContent = '3D izle'));
  if (sonaGeldi) setTimeout(() => sigdir(S.sonuclar[S.secili]), 600);
}
map.on('dragstart', () => ucusBitir());

// ---------- yürüme yollarını gerçek sokaklardan al (OSRM)
const yuruOnbellek = new Map();
async function yuruyusIyilestir(liste) {
  const isler = [];
  liste.forEach((r) => r.legs.forEach((l) => { if (l.tip === 'yuru' && l.m > 60) isler.push([r, l]); }));
  let i = 0;
  const isci = async () => {
    while (i < isler.length) {
      const [r, l] = isler[i++];
      const key = l.from.map((x) => x.toFixed(5)) + ';' + l.to.map((x) => x.toFixed(5));
      try {
        let j = yuruOnbellek.get(key);
        if (!j) {
          const res = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${l.from[1]},${l.from[0]};${l.to[1]},${l.to[0]}?overview=full&geometries=geojson`);
          j = await res.json(); yuruOnbellek.set(key, j);
        }
        const rt = j.routes && j.routes[0];
        if (!rt || liste !== S.sonuclar) continue;
        // servis yolu kuş uçuşunun çok üstündeyse (yanlış yere oturtma) kendi tahminimizde kal
        if (rt.distance > R.mesafe(l.from, l.to) * 2.5 + 150) continue;
        const eski = l.sure;
        l.geom = [[l.from[1], l.from[0]], ...rt.geometry.coordinates, [l.to[1], l.to[0]]];
        l.m = rt.distance; l.sure = rt.distance / R.YURUME;
        r.toplam += l.sure - eski; r.yuruDk += l.sure - eski;
        guncelle();
      } catch (e) {}
    }
  };
  await Promise.all([isci(), isci(), isci()]);
}
let gz = 0;
function guncelle() { cancelAnimationFrame(gz); gz = requestAnimationFrame(() => { const acik = [...document.querySelectorAll('.detay details')].map((d) => d.open); sonucCiz(); document.querySelectorAll('.detay details').forEach((d, i) => (d.open = !!acik[i])); rotaCiz(S.sonuclar[S.secili], false); }); }

// ---------- harita düğmeleri
let uc3 = true;
$('#boyut').textContent = '2D';
$('#boyut').onclick = () => { uc3 = !uc3; $('#boyut').textContent = uc3 ? '2D' : '3D'; map.easeTo({ pitch: uc3 ? 60 : 0, duration: 900 }); if (map.getLayer('bina3d')) map.setPaintProperty('bina3d', 'fill-extrusion-opacity', uc3 ? 0.88 : 0.55); };
$('#pusula').onclick = () => map.easeTo({ bearing: 0, duration: 700 });
map.on('rotate', () => { $('#pusula').firstChild.style.transform = `rotate(${-map.getBearing()}deg)`; });
const hatPanel = $('#hatlar');
$('#hatBtn').onclick = () => { hatPanel.hidden = !hatPanel.hidden; };
$('#hatKapat').onclick = () => { hatPanel.hidden = true; hatVurgu(null); };
$('#hatListe').innerHTML = TURLER.map(([k, ad]) => {
  const hs = RAYLI.filter((h) => h.kind === k); if (!hs.length) return '';
  return `<div class="grup">${ad}</div>` + hs.map((h) => `<button class="hat-sat" data-hat="${h.id}">${rozet(h)}<span>${esc(h.name)}<small>${h.stops.length - (h.loop ? 1 : 0)} durak · her ~${h.hw} dk</small></span></button>`).join('');
}).join('');
let vurgulu = null;
function hatVurgu(id) {
  vurgulu = id;
  document.querySelectorAll('.hat-sat').forEach((b) => b.classList.toggle('secili', b.dataset.hat === id));
  const f = id ? ['==', ['get', 'id'], id] : null;
  ['hat', 'hat-isik'].forEach((l) => map.setPaintProperty(l, 'line-opacity', id ? ['case', f, l === 'hat' ? 1 : 0.6, 0.08] : (l === 'hat' ? 0.95 : 0.35)));
  if (!id) return;
  const h = RAYLI.find((x) => x.id === id), b = new maplibregl.LngLatBounds();
  h.stops.forEach((s) => b.extend([s[2], s[1]]));
  map.fitBounds(b, { padding: mobil() ? { top: 60, bottom: 60, left: 30, right: 30 } : { top: 60, bottom: 60, left: 50, right: 380 }, duration: 1200, maxZoom: 15 });
}
$('#hatListe').onclick = (e) => { const b = e.target.closest('.hat-sat'); if (b) hatVurgu(vurgulu === b.dataset.hat ? null : b.dataset.hat); };

// ---------- telefon çekmecesi
const panel = $('#panel');
function panelBoy(s) { panel.classList.remove('kucuk', 'buyuk'); if (s) panel.classList.add(s); }
panel.addEventListener('transitionend', (e) => { if (e.propertyName === 'height') padGuncelle(); });
{
  const tut = $('#tutamac'); let y0 = null, h0 = 0;
  tut.addEventListener('pointerdown', (e) => { y0 = e.clientY; h0 = panel.offsetHeight; panel.style.transition = 'none'; tut.setPointerCapture(e.pointerId); });
  tut.addEventListener('pointermove', (e) => { if (y0 === null) return; panel.style.height = Math.max(120, Math.min(innerHeight - 60, h0 - (e.clientY - y0))) + 'px'; });
  tut.addEventListener('pointerup', (e) => {
    if (y0 === null) return;
    const dy = e.clientY - y0; y0 = null; panel.style.transition = ''; panel.style.height = '';
    const s = panel.classList.contains('kucuk') ? 'kucuk' : panel.classList.contains('buyuk') ? 'buyuk' : '';
    if (Math.abs(dy) < 6) return panelBoy(s === 'kucuk' ? '' : 'kucuk');
    panelBoy(dy > 0 ? (s === 'buyuk' ? '' : 'kucuk') : (s === 'kucuk' ? '' : 'buyuk'));
  });
}
['contextmenu', 'selectstart'].forEach((ev) => document.addEventListener(ev, (e) => { if (!e.target.closest('input')) e.preventDefault(); }));
// ---------- AVM'ler
const CANTA = '<svg class="canta" viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z" fill="#ffcf3a" stroke="#ffcf3a"/><path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="#ffcf3a"/></svg>';
const AVMLER = (window.AVMLER || []).map(([ad, lat, lon]) => {
  let yakin = null;
  for (const d of DURAKLAR) { if (d.otobus || d.hatlar[0].kind === 'ferry') continue; const m = R.mesafe([lat, lon], [d.lat, d.lon]); if (!yakin || m < yakin.m) yakin = { d, m }; }
  return { ad, lat, lon, n: trN(ad), yakin };
});
function avmKatman() {
  // altın alışveriş çantası simgesi
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#0d0709'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
  g.fillStyle = '#ffcf3a'; g.beginPath(); g.moveTo(16, 24); g.lineTo(48, 24); g.lineTo(45, 52); g.lineTo(19, 52); g.closePath(); g.fill();
  g.strokeStyle = '#ffcf3a'; g.lineWidth = 4; g.beginPath(); g.arc(32, 22, 8, Math.PI, 0); g.stroke();
  g.fillStyle = '#c8322b'; g.fillRect(19, 30, 26, 4);
  map.addImage('canta', g.getImageData(0, 0, 64, 64), { pixelRatio: 2 });
  map.addSource('avm', { type: 'geojson', data: { type: 'FeatureCollection', features: AVMLER.map((a, i) => ({ type: 'Feature', properties: { ad: a.ad, i }, geometry: { type: 'Point', coordinates: [a.lon, a.lat] } })) } });
  map.addLayer({ id: 'avm-isik', type: 'circle', source: 'avm', minzoom: 9.5, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 8, 15, 24], 'circle-color': '#ffcf3a', 'circle-opacity': 0.16, 'circle-blur': 0.7 } }, 'rota-isik');
  map.addLayer({ id: 'avm', type: 'symbol', source: 'avm', minzoom: 9.5, layout: { 'icon-image': 'canta', 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.55, 15, 1], 'icon-allow-overlap': true,
    'text-field': ['step', ['zoom'], '', 11.8, ['get', 'ad']], 'text-font': FONT_B, 'text-size': 12, 'text-offset': [0, 1.5], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': '#ffcf3a', 'text-halo-color': '#0d0709', 'text-halo-width': 1.6 } }, 'rota-isik');
  map.on('mouseenter', 'avm', () => (map.getCanvas().style.cursor = 'pointer'));
  map.on('mouseleave', 'avm', () => (map.getCanvas().style.cursor = ''));
}
const avmPanel = $('#avmPanel');
function avmSureler() {
  if (!S.A) return null;
  const opt = optAl(), A = [S.A.lat, S.A.lon];
  const sure = R.agac(ag, A, opt);   // bir kez tara, her AVM'ye süreyi oku
  return AVMLER.map((a) => sure([a.lat, a.lon]));
}
function avmListe() {
  const q = trN($('#avmAra').value || ''), sure = avmSureler();
  let l = AVMLER.map((a, i) => ({ a, i, t: sure ? sure[i] : null })).filter((x) => !q || x.a.n.includes(q));
  if (sure) l.sort((x, y) => x.t - y.t); else l.sort((x, y) => x.a.ad.localeCompare(y.a.ad, 'tr'));
  $('#avmBilgi').textContent = sure ? `${S.A.ad} noktasından süreye göre sıralı.` : 'Başlangıç seçersen AVM\'leri varış süresine göre sıralarım.';
  $('#avmListe').innerHTML = l.map(({ a, i, t }) => `<button class="hat-sat avm-sat" data-avm="${i}">${CANTA}<span>${esc(a.ad)}<small>${a.yakin ? esc(a.yakin.d.ad) + ' ' + tekil(a.yakin.d.hatlar).slice(0, 2).map(rozet).join(' ') + ' · ' + mYaz(a.yakin.m) : ''}</small></span>${t != null && isFinite(t) ? `<em>${Math.round(t)} dk</em>` : ''}</button>`).join('') || '<p class="avm-bilgi">Bu adla AVM bulamadım.</p>';
}
function avmGit(i) {
  const a = AVMLER[i];
  if (mobil()) avmPanel.hidden = true;
  yerAta('B', { lat: a.lat, lon: a.lon, ad: a.ad });
  if (!S.A) benimKonumAl();
}
function enYakinAvm() {
  if (!S.A) return benimKonumAl(() => enYakinAvm(), () => { avmPanel.hidden = false; avmListe(); uyar('Önce nereden çıkacağını seç ya da konum izni ver, sonra en hızlı AVM\'yi bulayım.'); });
  const t = avmSureler(); let en = 0; t.forEach((x, i) => { if (x < t[en]) en = i; });
  avmGit(en);
  uyar(`En hızlı varılan AVM: ${AVMLER[en].ad} (~${Math.round(t[en])} dk)`);
}
$('#avmBtn').onclick = () => { avmPanel.hidden = !avmPanel.hidden; $('#hatlar').hidden = true; if (!avmPanel.hidden) avmListe(); };
$('#avmKapat').onclick = () => { avmPanel.hidden = true; };
$('#avmAra').oninput = avmListe;
$('#avmListe').onclick = (e) => { const b = e.target.closest('[data-avm]'); if (b) avmGit(+b.dataset.avm); };
$('#enYakinAvm').onclick = enYakinAvm;
$('#hatBtn').addEventListener('click', () => { avmPanel.hidden = true; });

// ---------- konum
function benimKonumAl(tamam, olmadi) {
  if (!navigator.geolocation) { olmadi && olmadi(); return; }
  $('#konum').style.color = '#ffcf3a';
  navigator.geolocation.getCurrentPosition((p) => {
    $('#konum').style.color = '';
    S.benim = { lat: p.coords.latitude, lon: p.coords.longitude, h: p.coords.accuracy };
    yerAta('A', { lat: S.benim.lat, lon: S.benim.lon, ad: 'Konumum' });
    tamam && tamam(S.benim);
  }, () => { $('#konum').style.color = ''; olmadi ? olmadi() : uyar('Konum izni alınamadı. Haritaya dokunarak başlangıç seçebilirsin.'); }, { enableHighAccuracy: true, timeout: 10000 });
}

// ---------- link (URL) ile rota / konum / yolculuk
const SITE = '@@SITE@@';
const webde = /^https?:$/.test(location.protocol);
const taban = () => SITE || (webde ? location.origin + location.pathname : '');
const f5 = (x) => x.toFixed(5);
function rotaParam(ek) {
  const p = new URLSearchParams(), r = S.sonuclar[S.secili];
  p.set('a', f5(S.A.lat) + ',' + f5(S.A.lon)); p.set('an', S.A.ad);
  p.set('b', f5(S.B.lat) + ',' + f5(S.B.lon)); p.set('bn', S.B.ad);
  if (S.V) { p.set('v', f5(S.V.lat) + ',' + f5(S.V.lon)); p.set('vn', S.V.ad); }
  p.set('t', $('#saat').value);
  if (S.tercih !== 'hizli') p.set('p', S.tercih);
  const kapali = TURLER.map((t) => t[0]).filter((k) => !S.turler.has(k)); if (kapali.length) p.set('x', kapali.join(','));
  if (r) p.set('s', r.imza);
  for (const k in ek || {}) p.set(k, ek[k]);
  return p;
}
function urlYaz() {
  if (!webde || S.takip || !S.A || !S.B) return;
  try { history.replaceState(null, '', location.pathname + '?' + rotaParam()); } catch (e) {}
}
function urlTemizle() { if (webde) try { history.replaceState(null, '', location.pathname); } catch (e) {} }
function urlOku() {
  const q = new URLSearchParams(location.search);
  const ll = (s) => { const [a, b] = String(s || '').split(',').map(Number); return isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && s ? [a, b] : null; };
  const ad = (s, d) => String(s || d).slice(0, 60);
  const k = ll(q.get('k'));
  if (k) { konumGoster({ lat: k[0], lon: k[1], ad: ad(q.get('n'), ''), z: +q.get('z') || 0, h: +q.get('h') || 0 }); return true; }
  const a = ll(q.get('a')), b = ll(q.get('b'));
  if (!a || !b) return false;
  S.A = { lat: a[0], lon: a[1], ad: ad(q.get('an'), 'Başlangıç') }; S.B = { lat: b[0], lon: b[1], ad: ad(q.get('bn'), 'Varış') };
  $('#girA').value = S.A.ad; $('#girB').value = S.B.ad; isaretKoy('A'); isaretKoy('B');
  const v = ll(q.get('v'));
  if (v) { S.V = { lat: v[0], lon: v[1], ad: ad(q.get('vn'), 'Ara durak') }; araGoster(true); $('#girV').value = S.V.ad; isaretKoy('V'); }
  if (['hizli', 'azyuru', 'azaktarma'].includes(q.get('p'))) tercihSec(q.get('p'));
  if (q.get('x')) { q.get('x').split(',').forEach((t) => S.turler.delete(t)); document.querySelectorAll('.tur').forEach((x) => x.setAttribute('aria-pressed', S.turler.has(x.dataset.tur))); }
  const yol = +q.get('yol');
  if (yol > 1e9) {
    const d = new Date(yol * 1000);
    $('#saat').value = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    S.takip = { bas: yol * 1000, n: ad(q.get('n'), 'Arkadaşın') };
  } else if (/^\d\d:\d\d$/.test(q.get('t') || '')) $('#saat').value = q.get('t');
  hesapla(true, q.get('s'));
  return true;
}

// ---------- paylaşılan konumu göster
function onceYaz(z) {
  if (!z) return '';
  const dk = Math.round((Date.now() / 1000 - z) / 60);
  return dk < 1 ? 'az önce' : dk < 60 ? dk + ' dk önce' : dk < 1440 ? Math.round(dk / 60) + ' saat önce' : new Date(z * 1000).toLocaleDateString('tr-TR');
}
function paylasilanKart() {
  const p = S.paylasilan;
  return `<div class="takip konum-kart"><div class="tk-ust"><span class="canli mavi"></span><b>${esc(p.ad ? p.ad + ' burada' : 'Paylaşılan konum')}</b></div><p>${onceYaz(p.z) ? onceYaz(p.z) + ' paylaşıldı' : 'Linkle gönderilen konum'}${p.h ? ' · ±' + Math.round(p.h) + ' m' : ''}</p><div class="detay-bas"><button class="btn ana" data-pk="git"><svg viewBox="0 0 24 24"><path d="M3 11l18-8-8 18-2-8z"/></svg>Oraya rota çiz</button><button class="btn ikinci" data-pk="goster">Haritada göster</button></div></div>`;
}
function kisiPin(renk) {
  const d = document.createElement('div'); d.className = 'kisi'; d.style.setProperty('--r', renk);
  d.innerHTML = '<span></span><i></i>'; return d;
}
function konumGoster(p) {
  S.paylasilan = p;
  if (isaret.P) isaret.P.remove();
  isaret.P = new maplibregl.Marker({ element: kisiPin('#5fd7ff') }).setLngLat([p.lon, p.lat]).addTo(map);
  map.flyTo({ center: [p.lon, p.lat], zoom: 16, pitch: 60, duration: 2200 });
  bosGoster();
}

// ---------- yolculuk takibi (paylaşılan "Yoldayım" linki)
function geomNokta(c, f) { const y = yolHazirla(c); return noktaAl(y, Math.max(0, Math.min(1, f)) * y.L).p; }
function takipDurum() {
  const T = S.takip, r = S.sonuclar[S.secili]; if (!T || !r) return null;
  const gecen = (Date.now() - T.bas) / 60000, top = r.toplam;
  const ilerleme = Math.max(0, Math.min(1, gecen / top)), varis = new Date(T.bas + top * 60000);
  const sonuc = (p, yazi) => ({ p, yazi, ilerleme, varis });
  if (gecen < 0) return sonuc([S.A.lon, S.A.lat], 'Henüz yola çıkmadı.');
  let t = 0;
  for (const l of r.legs) {
    if (l.tip === 'mola') continue;
    if (l.tip === 'yuru') {
      if (gecen < t + l.sure) return sonuc(geomNokta(l.geom, (gecen - t) / l.sure), `${l.hedef === 'Varış' ? esc(S.B.ad) : l.ara ? esc(l.hedef) : esc(l.hedef) + ' durağına'} doğru yürüyor.`);
      t += l.sure; continue;
    }
    const H = HATLAR[l.h], n = H.stops.length - (H.loop ? 1 : 0), st = (i) => H.stops[((i % n) + n) % n];
    if (gecen < t + l.bekle) return sonuc([st(l.a)[2], st(l.a)[1]], `${esc(st(l.a)[0])} durağında ${rozet(H)} bekliyor.`);
    t += l.bekle;
    if (gecen < t + l.sure) {
      const f = (gecen - t) / l.sure, kalan = Math.max(1, l.durak - Math.floor(f * l.durak));
      return sonuc(geomNokta(binisGeom(l), f), `${rozet(H)} içinde, ${esc(st(l.b)[0])} durağına ${kalan} durak kaldı.`);
    }
    t += l.sure;
  }
  return Object.assign(sonuc([S.B.lon, S.B.lat], `${esc(S.B.ad)} noktasına varmış olmalı.`), { bitti: true });
}
function takipHtml() {
  const d = takipDurum(); if (!d) return '';
  const sa = String(d.varis.getHours()).padStart(2, '0') + ':' + String(d.varis.getMinutes()).padStart(2, '0');
  return `<div class="tk-ust"><span class="canli${d.bitti ? ' bitti' : ''}"></span><b>${esc(S.takip.n)} ${d.bitti ? 'vardı' : 'yolda'}</b><span class="tk-eta">${d.bitti ? '' : 'Tahmini varış '}${sa}</span></div>
    <div class="tk-bar"><i style="width:${(d.ilerleme * 100).toFixed(1)}%"></i></div><p>${d.yazi}</p>
    <small>Konum, paylaşılan rotaya ve sefer sıklığına göre tahmin edilir; canlı GPS değildir.</small>
    <button class="btn ikinci kucuk-btn" data-takipbitir>Takibi kapat</button>`;
}
function takipGuncelle() {
  if (!S.takip) return;
  const d = takipDurum(); if (!d) return;
  if (!isaret.T) isaret.T = new maplibregl.Marker({ element: kisiPin('#ffcf3a') }).setLngLat(d.p).addTo(map);
  else isaret.T.setLngLat(d.p);
  const k = $('#takipKart'); if (k) k.innerHTML = takipHtml();
}
function takipBitir() { S.takip = null; if (isaret.T) { isaret.T.remove(); isaret.T = null; } }
setInterval(takipGuncelle, 4000);
map.on('idle', () => { if (S.takip && !isaret.T) takipGuncelle(); });

// ---------- paylaş penceresi
const pm = $('#paylas'); let sekme = 'rota', qrYuklu = null;
function paylasAc(s) { sekme = s; pm.hidden = false; $('#pAd').value = kayit.al('ad', ''); sekmeCiz(); }
function paylasKapat() { pm.hidden = true; }
$('#pKapat').onclick = paylasKapat;
pm.addEventListener('click', (e) => { if (e.target === pm) paylasKapat(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pm.hidden) paylasKapat(); });
pm.querySelector('.p-sekme').onclick = (e) => { const b = e.target.closest('[data-sekme]'); if (b && !b.disabled) { sekme = b.dataset.sekme; sekmeCiz(); } };
$('#pAd').oninput = () => { kayit.koy('ad', $('#pAd').value.trim()); sekmeCiz(true); };
$('#konumPaylasBtn').onclick = () => paylasAc('konum');
let pMetin = '';
async function sekmeCiz(sadeceLink) {
  const rotaVar = !!(S.A && S.B && S.sonuclar.length);
  pm.querySelectorAll('[data-sekme]').forEach((b) => { b.setAttribute('aria-selected', b.dataset.sekme === sekme); b.disabled = b.dataset.sekme !== 'konum' && !rotaVar; });
  if (!rotaVar && sekme !== 'konum') sekme = 'konum';
  const ad = $('#pAd').value.trim(), r = S.sonuclar[S.secili];
  let link = '', acik = '';
  if (sekme === 'rota') {
    acik = 'Linki açan kişi aynı rotayı haritada adım adım görür.';
    link = '?' + rotaParam();
    pMetin = `${S.A.ad} → ${S.B.ad}: ${Math.round(r.toplam)} dk'lık rota`;
  } else if (sekme === 'yol') {
    const simdi = Date.now();
    acik = 'Şu an yola çıktığını varsayar. Linki açan kişi tahmini nerede olduğunu ve varış saatini görür.';
    link = '?' + rotaParam({ yol: Math.floor(simdi / 1000), ...(ad ? { n: ad } : {}) });
    const v = new Date(simdi + r.toplam * 60000);
    pMetin = `${ad || 'Ben'} yoldayım: ${S.B.ad}, tahmini varış ${String(v.getHours()).padStart(2, '0')}:${String(v.getMinutes()).padStart(2, '0')}. Nerede olduğumu buradan izle`;
  } else {
    acik = 'Şu anki konumun bir linke dönüşür. Açan kişi seni haritada görür ve sana rota çizebilir.';
    if (!S.benim) {
      if (sadeceLink) return;
      $('#pLink').value = 'Konum alınıyor…'; $('#pNot').textContent = '';
      $('#pAcik').textContent = acik; $('#pQr').innerHTML = '';
      return benimKonumAl(() => { if (!pm.hidden) sekmeCiz(); }, () => { $('#pLink').value = ''; $('#pNot').textContent = 'Konum izni alınamadı. Tarayıcı ayarlarından bu siteye konum izni ver.'; });
    }
    const p = new URLSearchParams({ k: f5(S.benim.lat) + ',' + f5(S.benim.lon), z: Math.floor(Date.now() / 1000), h: Math.round(S.benim.h || 0) });
    if (ad) p.set('n', ad);
    link = '?' + p;
    pMetin = `${ad || 'Ben'} buradayım`;
  }
  const tam = (taban() || '') + link;
  $('#pAcik').textContent = acik;
  $('#pLink').value = tam;
  $('#pWa').href = 'https://wa.me/?text=' + encodeURIComponent(pMetin + ': ' + tam);
  $('#pSistem').hidden = !navigator.share;
  $('#pNot').textContent = taban() ? '' : 'Bu sayfa bilgisayarındaki dosyadan açıldı; link başkasında ancak site yayınlanınca açılır.';
  qrCiz(tam);
}
function qrCiz(metin) {
  const kutu = $('#pQr');
  const ciz = () => { try { const q = window.qrcode(0, 'M'); q.addData(metin); q.make(); kutu.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) + '<span>Telefonla okut</span>'; } catch (e) { kutu.innerHTML = ''; } };
  if (window.qrcode) return ciz();
  if (!qrYuklu) { qrYuklu = new Promise((ok, hata) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'; sc.onload = ok; sc.onerror = hata; document.head.appendChild(sc); }); }
  qrYuklu.then(ciz, () => {});
}
$('#pKopya').onclick = async () => {
  const v = $('#pLink').value; if (!/^(https?:|\?)/.test(v)) return;
  try { await navigator.clipboard.writeText(v); } catch (e) { $('#pLink').select(); try { document.execCommand('copy'); } catch (_) {} }
  $('#pKopya').textContent = 'Kopyalandı'; setTimeout(() => ($('#pKopya').textContent = 'Kopyala'), 1600);
};
$('#pSistem').onclick = async () => { try { await navigator.share({ title: 'Efendi Rota', text: pMetin, url: $('#pLink').value }); } catch (e) {} };

// ---- kendini yenileme: sitede yeni sürüm yayınlanınca fark et ----
const SURUM = '@@SURUM@@';
let yeniVar = false;
async function surumBak() {
  if (!webde || yeniVar) return;
  try {
    const r = await fetch('surum.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const { surum } = await r.json();
    if (!surum || surum === SURUM) return;
    yeniVar = true;
    // ekranda kimse yokken sessizce yenile; açıkken küçük bir şerit göster
    if (document.hidden) return location.reload();
    const d = document.createElement('button');
    d.className = 'yeni-surum'; d.type = 'button';
    d.innerHTML = '<b>Yeni sürüm geldi</b> <span>Yenile</span>';
    d.onclick = () => location.reload();
    document.body.appendChild(d);
  } catch (e) {}
}
setInterval(surumBak, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && yeniVar) location.reload(); else if (!document.hidden) surumBak();
});
setTimeout(surumBak, 4000);

// ---------- en yakın Marmaray / metro / Metrobüs / tramvay / iskele
// "yakın" = en çabuk varılan: kuş uçuşu en yakın 12 durağı gerçek rotayla dener, en kısa süreyi seçer
function enYakinTur(tur, bas) {
  if (bas) { S.A = bas; $('#girA').value = bas.ad; isaretKoy('A'); }
  const [, ad] = YAKIN_TUR.find((t) => t[0] === tur);
  if (!S.A) return benimKonumAl(() => enYakinTur(tur), () => uyar(`Önce nereden çıkacağını seç (haritaya dokun ya da konum izni ver), sonra en yakın ${ad} durağını bulayım.`));
  const A = [S.A.lat, S.A.lon], opt = optAl();
  const aday = DURAKLAR.filter((d) => !d.otobus && d.hatlar.some((h) => (tur === 'marmaray' ? h.id === 'MR' : h.kind === tur))).map((d) => [d, R.mesafe(A, [d.lat, d.lon])]).sort((x, y) => x[1] - y[1]).slice(0, 25);
  let en = null;
  if (aday.length && aday[0][1] < 60) en = { d: aday[0][0], t: 0 }; // zaten durağın dibindesin
  else { const sure = R.agac(ag, A, opt); for (const [d] of aday) { const t = sure([d.lat, d.lon]); if (isFinite(t) && (!en || t < en.t)) en = { d, t }; } }
  if (!en) return uyar(`Yakında ${ad} durağı bulamadım.`);
  if (en.t === 0) { uyar(`Zaten ${en.d.ad} durağındasın.`); return; }
  const hedefAd = tur === 'ferry' ? en.d.ad : `${en.d.ad} (${ad})`;
  yerAta('B', { lat: en.d.lat, lon: en.d.lon, ad: hedefAd });
  uyar(`En hızlı varılan ${ad}: ${en.d.ad} · ~${Math.round(en.t)} dk`);
}

// ---------- ara durak (3 nokta: A → ara durak → B)
function araGoster(acik) {
  $('#araSatir').hidden = !acik; $('#araEkle').hidden = acik;
  document.querySelector('.arama').classList.toggle('ucnokta', acik);
}
$('#araEkle').onclick = () => { araGoster(true); $('#girV').focus(); };
$('#araSil').onclick = () => {
  S.V = null; isaretKoy('V'); $('#girV').value = ''; araGoster(false);
  if (S.A && S.B) hesapla(true); else urlYaz();
};

// ---------- otobüs bacaklarını gerçek yol üzerinden çiz (duraklar arası düz çizgi yerine)
const otoOnbellek = new Map();
async function otobusIyilestir(liste) {
  const isler = [];
  liste.forEach((r) => r.legs.forEach((l) => { if (l.tip === 'bin' && HATLAR[l.h].kind === 'bus' && !l.yolGeom) isler.push(l); }));
  for (const l of isler) {
    const H = HATLAR[l.h], st = H.stops.slice(Math.min(l.a, l.b), Math.max(l.a, l.b) + 1);
    // çok duraklı bacakta her durağı değil, aralıklı noktaları ver (servis sınırı)
    const adim = Math.max(1, Math.ceil(st.length / 40)), nk = st.filter((_, i) => i % adim === 0 || i === st.length - 1);
    const key = H.id + ':' + l.a + '-' + l.b;
    try {
      let j = otoOnbellek.get(key);
      if (!j) {
        const res = await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${nk.map((s) => s[2] + ',' + s[1]).join(';')}?overview=full&geometries=geojson`);
        j = await res.json(); otoOnbellek.set(key, j);
      }
      const rt = j.routes && j.routes[0];
      if (!rt || liste !== S.sonuclar) return;
      const duz = nk.reduce((t, s, i) => (i ? t + R.mesafe([nk[i - 1][1], nk[i - 1][2]], [s[1], s[2]]) : 0), 0);
      if (rt.distance > duz * 2 + 500) continue;   // saçma dolambaç: düz çizgide kal
      l.yolGeom = rt.geometry.coordinates;
      guncelle();
    } catch (e) { return; }
  }
}

// ---------- arama sözlüğü ve yazarken tamamlama
let dizin = null, adresZaman = 0, adresNo = 0, adresBekle = null;
const EV = '<svg viewBox="0 0 24 24" style="width:20px;height:20px;flex:none;color:#ffcf3a;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>';
const avmOneri = (a) => ({ ad: a.ad, alt: 'AVM' + (a.yakin ? ' · ' + a.yakin.d.ad + ' durağına ' + mYaz(a.yakin.m) : ''), lat: a.lat, lon: a.lon, avm: true, oncelik: 0.5 });
function dizinAl() {
  if (dizin) return dizin;
  const durak = DURAKLAR.map((d) => ({ ad: d.ad, alt: [...new Set(d.hatlar.map((h) => TUR_AD[h.kind]))].join(' · ') + ' durağı', lat: d.lat, lon: d.lon, hatlar: d.hatlar, otobus: d.otobus, oncelik: d.otobus ? 2 : 0 }));
  const yer = (window.YERLER || []).map(([ad, lat, lon, tur]) => ({ ad, alt: tur === 'Yer' ? 'İstanbul' : tur, lat, lon, oncelik: 0.3 }));
  return (dizin = Bul.dizin(yer.concat(AVMLER.map(avmOneri), durak)));
}
// yazılanın devamını kutunun içinde soluk göster; Tab ya da → ile kabul
const hayalet = new Map();
function hayaletSil(g) { hayalet.delete(g); const h = g.parentNode.querySelector('.hayalet'); if (h) h.textContent = ''; }
function hayaletCiz(g) {
  const o = oneriler[0], v = g.value;
  if (!o || o.duz || o.yakin || document.activeElement !== g || g.selectionStart !== v.length) return hayaletSil(g);
  // Türkçe harf farkını yok say (besikt → Beşiktaş), harf sayısı aynı kalsın
  const kat = (x) => x.toLocaleLowerCase('tr').replace(/[ığüşöç]/g, (c) => 'igusoc'['ığüşöç'.indexOf(c)]);
  if (!kat(o.ad).startsWith(kat(v)) || o.ad.length === v.length) return hayaletSil(g);
  let h = g.parentNode.querySelector('.hayalet');
  if (!h) { h = document.createElement('span'); h.className = 'hayalet'; h.setAttribute('aria-hidden', 'true'); g.parentNode.insertBefore(h, g); }
  h.style.left = g.offsetLeft + 'px'; h.style.width = g.offsetWidth + 'px';
  h.innerHTML = `<i>${esc(v)}</i>${esc(o.ad.slice(v.length))}`;
  hayalet.set(g, o);
}
}
