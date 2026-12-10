# İBB açık verisinden hat/durak verisini derler -> src/data.js
# Kaynaklar: Raylı Sistem İstasyon Noktaları (GeoJSON), Toplu Taşıma GTFS (şekiller, vapurlar), İETT GTFS (Metrobüs)
import csv, io, json, math, os, sys, collections

D = sys.argv[1]  # indirilen verilerin klasörü
OUT = os.path.join(os.path.dirname(__file__), 'data.js')

def hav(a, b):
    R = 6371000
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    x = math.sin((la2-la1)/2)**2 + math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2
    return 2*R*math.asin(math.sqrt(x))

# ---- raylı istasyonlar
poi = json.load(open(os.path.join(D, 'st.geojson')))
P = collections.defaultdict(dict)
for f in poi['features']:
    p = f['properties']
    if p['PROJE_ASAMA'] != 'Mevcut Hattaki İstasyon':
        continue
    lon, lat = f['geometry']['coordinates']
    P[p['PROJE_ADI'].split(' ')[0]][' '.join(p['ISTASYON'].split())] = (lat, lon)

def from_poi(key, names):
    out = []
    for n in names:
        if n not in P[key]:
            raise SystemExit('eksik istasyon: %s / %s' % (key, n))
        out.append((n, P[key][n]))
    return out

M1 = ['Yenikapı', 'Aksaray', 'Emniyet - Fatih', 'Topkapı - Ulubatlı', 'Bayrampaşa', 'Sağmalcılar', 'Kocatepe', 'Otogar']
L = []
def line(id, name, kind, color, hw, stops, speed=None, fixed=None, loop=False, gtfs=None):
    L.append(dict(id=id, name=name, kind=kind, color=color, hw=hw, stops=stops, speed=speed, fixed=fixed, loop=loop, gtfs=gtfs))

line('M1A', 'Yenikapı – Atatürk Havalimanı', 'metro', '#e32119', 6,
     from_poi('M1A', M1 + ['Terazidere', 'Davutpaşa - YTÜ', 'Merter', 'Zeytinburnu', 'Bakırköy', 'Bahçelievler', 'Ataköy - Şirinevler', 'Yenibosna', 'Dünya Ticaret Merkezi', 'Havaalanı']), 38, gtfs='1296')
line('M1B', 'Yenikapı – Kirazlı', 'metro', '#f0645a', 6,
     from_poi('M1A', M1) + from_poi('M1B', ['Esenler', 'Menderes', 'Üçyüzlü', 'Bağcılar Meydan', 'Kirazlı']), 38, gtfs='1293')
line('M2', 'Yenikapı – Hacıosman', 'metro', '#00a14b', 4,
     from_poi('M2', ['Yenikapı', 'Vezneciler - İstanbul Ünv.', 'Haliç', 'Şişhane - Zemin İstanbul', 'Taksim', 'Osmanbey', 'Şişli', 'Gayrettepe', 'Levent', '4. Levent', 'Sanayi Mah.', 'İTÜ Ayazağa', 'Atatürk Oto Sanayi', 'Darüşşafaka', 'Hacıosman']), 40, gtfs='1298')
line('M3', 'Bakırköy Sahil – Kayaşehir', 'metro', '#28a9e0', 7,
     from_poi('M3', ['Bakırköy Sahil', 'Özgürlük Meydanı', 'İncirli', 'Haznedar', 'İlkyuva', 'Yıldıztepe', 'Molla Gürani', 'Kirazlı', 'Yeni Mahalle', 'Mahmutbey', 'İstoç', 'İkitelli Sanayi', 'Turgut Özal', 'Siteler', 'Başak Konutları', 'Başakşehir - Metrokent', 'Onurkent', 'Şehir Hastanesi', 'Toplu Konutlar', 'Kayaşehir Merkez']), 40, gtfs='1297')
line('M4', 'Kadıköy – Sabiha Gökçen', 'metro', '#e4007c', 5,
     from_poi('M4', ['Kadıköy', 'Ayrılık Çeşmesi', 'Acıbadem', 'Ünalan', 'Göztepe', 'Yenisahra', 'Kozyatağı', 'Bostancı', 'Küçükyalı', 'Maltepe', 'Huzurevi', 'Gülsuyu', 'Esenkent', 'Hastane - Adliye', 'Soğanlık', 'Kartal', 'Yakacık - Adnan Kahveci', 'Pendik', 'Tavşantepe', 'Fevzi Çakmak - Hastane', 'Yayalar - Şeyhli', 'Kurtköy', 'Sabiha Gökçen']), 42, gtfs='1294')
line('M5', 'Üsküdar – Sultanbeyli', 'metro', '#8b4fa5', 6,
     from_poi('M5', ['Üsküdar', 'Fıstık Ağacı', 'Bağlarbaşı', 'Altunizade', 'Kısıklı', 'Bulgurlu', 'Ümraniye', 'Çarşı', 'Yamanevler', 'Çakmak', 'Ihlamurkuyu', 'Altınşehir', 'İmam Hatip', 'Dudullu', 'Necip Fazıl', 'Çekmeköy', 'Meclis', 'Sarıgazi', 'Sancaktepe Şehir Hastanesi', 'Sancaktepe', 'Samandıra Merkez', 'Veysel Karani', 'Hasanpaşa', 'Sultanbeyli']), 42, gtfs='7098')
line('M6', 'Levent – Boğaziçi Ü./Hisarüstü', 'metro', '#c9a46a', 8,
     from_poi('M6', ['Levent', 'Nispetiye', 'Etiler', 'Rumeli Hisarüstü']), 30, gtfs='3811')
line('M7', 'Yıldız – Mahmutbey', 'metro', '#f49ac1', 6,
     from_poi('M7', ['Yıldız', 'Fulya', 'Mecidiyeköy', 'Çağlayan', 'Kağıthane', 'Nurtepe', 'Alibeyköy', 'Çırçır', 'Veysel Karani - Akşemsettin', 'Yeşilpınar', 'Kazım Karabekir', 'Yenimahalle', 'Karadeniz Mah.', 'Tekstilkent - Giyimkent', 'Oruc Reis', 'Göztepe Mah.', 'Mahmutbey']), 40, gtfs='28189')
line('M8', 'Bostancı – Parseller', 'metro', '#2f7fd1', 7,
     from_poi('M8', ['Bostancı', 'Emin Ali Paşa', 'Ayşe Kadın', 'Kozyatağı', 'Küçükbakkalköy', 'İçerenköy', 'Kayışdağı', 'Mevlana', 'İmes', 'Modoko - Keyap', 'Dudullu', 'Huzur', 'Parseller']), 38, gtfs='28193')
line('M9', 'Ataköy – Olimpiyat', 'metro', '#f6c700', 10,
     from_poi('M9', ['Ataköy', 'Yenibosna', 'Çobançeşme', '29 Ekim - Cumhuriyet', 'Doğu Sanayi', 'Mimar Sinan', '15 Temmuz', 'Halkalı Caddesi', 'Atatürk Mahallesi', 'Bahariye', 'Masko', 'İkitelli Sanayi', 'Ziya Gökalp Mahallesi', 'Olimpiyat']), 38, gtfs='28190')
line('M11', 'Gayrettepe – İstanbul Havalimanı – Halkalı', 'metro', '#7b5ea7', 10,
     from_poi('M11', ['Gayrettepe', 'Kağıthane', 'Hasdal', 'Kemerburgaz', 'Göktürk', 'İhsaniye', 'Yeni Havalimanı - 2', 'Yeni Havalimanı - 1', 'Kargo Terminali', 'Taşoluk', 'Arnavutköy', 'Fenertepe', 'Kayaşehir Merkez', 'Olimpiyat', 'Tema Park', 'Halkalı']), 80)
line('MR', 'Marmaray · Halkalı – Gebze', 'marmaray', '#3fb6e8', 10,
     from_poi('Halkalı', ['Halkalı', 'Mustafa Kemal', 'Küçükçekmece', 'Florya', 'Florya Akvaryum', 'Yeşilköy', 'Yeşilyurt', 'Ataköy', 'Bakırköy', 'Yenimahalle', 'Zeytinburnu', 'Kazlıçeşme', 'Yenikapı', 'Sirkeci', 'Üsküdar', 'Ayrılık Çeşmesi', 'Söğütlüçeşme', 'Feneryolu', 'Göztepe', 'Erenköy', 'Suadiye', 'Bostancı', 'Küçükyalı', 'İdealtepe', 'Süreyya Plajı', 'Maltepe', 'Cevizli', 'Atalar', 'Başak', 'Kartal', 'Yunus', 'Pendik', 'Kaynarca', 'Tersane', 'Güzelyalı', 'Aydıntepe', 'İçmeler', 'Tuzla', 'Çayırova', 'Fatih', 'Osmangazi', 'Darıca', 'Gebze']), 58, gtfs='26615')
line('SK', 'Sirkeci – Kazlıçeşme', 'marmaray', '#7fb069', 10,
     from_poi('Sirkeci', ['Sirkeci', 'Cankurtaran', 'Kumkapı', 'Yenikapı', 'Cerrahpaşa', 'Kocamustafapaşa', 'Yedikule', 'Kazlıçeşme']), 35)
line('T1', 'Kabataş – Bağcılar', 'tram', '#1f6fd0', 5,
     from_poi('T1', ['Kabataş', 'Fındıklı', 'Tophane', 'Karaköy', 'Eminönü', 'Sirkeci', 'Gülhane', 'Sultanahmet', 'Çemberlitaş', 'Beyazıt', 'Üniversite-Laleli', 'Aksaray', 'Yusufpaşa', 'Haseki', 'Fındıkzade', 'Çapa', 'Pazartekke', 'Topkapı', 'Cevizlibağ', 'Merkezefendi', 'Seyitnizam', 'Akşemsettin', 'Mithatpaşa', 'Zeytinburnu', 'Mehmet Akif', 'Merter Tekstil Merkezi', 'Güngören', 'Akıncılar', 'Soğanlı', 'Yavuz Selim Camii', 'Güneştepe', 'Bağcılar']), 19, gtfs='4065')
line('T3', 'Kadıköy – Moda', 'tram', '#a0522d', 15,
     from_poi('T3', ['İskele', 'Çarşı', 'Altıyol', 'Bahariye', 'Kilise', 'Moda İlkokulu', 'Moda', 'Mühürdar', 'Damga Sk.', 'İDO', 'İskele']), 12, loop=True, gtfs='2048')
line('T4', 'Topkapı – Mescid-i Selam', 'tram', '#f39200', 7,
     from_poi('T4', ['Fetihkapı', 'Vatan', 'Edirnekapı', 'Şehitlik', 'Demirkapı', 'Topçular', 'Rami', 'Uluyol-Bereç', 'Sağmalcılar-Pancar Motor', 'Bosna Çukurçeşme', 'Ali Fuat Başgil', 'Taşköprü', 'Karadeniz', 'Metris', 'Cumhuriyet Mah.', '50.Yıl', 'Hacı Şükrü', 'Yenimahalle', 'Sultançifliği', 'Cebeci', 'Mescid-i Selam', 'Habibler']), 22, gtfs='1289')
line('T5', 'Eminönü – Alibeyköy', 'tram', '#9b59b6', 10,
     from_poi('T5', ['Eminönü', 'Küçükpazar', 'Cibali', 'Fener', 'Balat', 'Ayvansaray', 'Feshane', 'Eyüpsultan Teleferik', 'Eyüpsultan Devlet Hastanesi', 'Silahtarağa Mahallesi', 'Üniversite', 'Alibeyköy Merkez', 'Alibeyköy Metro', 'Alibeyköy Cep Otogarı']), 20)
line('F1', 'Taksim – Kabataş', 'funicular', '#8aa33a', 5, from_poi('F1', ['Taksim', 'Kabataş']), fixed=[2.5])
line('F2', 'Tünel · Karaköy – Beyoğlu', 'funicular', '#b08d57', 5, from_poi('F2', ['Karaköy', 'Tünel']), fixed=[1.5])
line('F3', 'Seyrantepe – Vadistanbul', 'funicular', '#6fa36f', 6, from_poi('Cendere', ['Seyrantepe', 'Vadi İstanbul']), fixed=[2])
line('F4', 'Hisarüstü – Aşiyan', 'funicular', '#c4a35a', 6, from_poi('F4', ['Rumeli Hisarüstü', 'Aşiyan']), fixed=[2])
line('TF1', 'Maçka – Taşkışla', 'cable', '#e07a5f', 5, from_poi('TF1', ['Maçka', 'Taşkışla']), fixed=[3])
line('TF2', 'Eyüp – Piyerloti', 'cable', '#e07a5f', 5, from_poi('TF2', ['Eyüp', 'Pier Loti']), fixed=[3])

# ---- Metrobüs (İETT GTFS, 34G)
def co(v):
    v = v.replace('.', '')
    return float(v[:2] + '.' + v[2:])
def fx(s):
    try:
        return s.encode('cp1252').decode('utf-8')
    except Exception:
        return s
istops = {s['stop_id']: s for s in csv.DictReader(open(os.path.join(D, 'i/stops.csv'), encoding='utf-8-sig'), delimiter=';')}
trip = None
for t in csv.DictReader(open(os.path.join(D, 'i/trips.csv'), encoding='utf-8-sig'), delimiter=';'):
    if t['route_id'] == '57361':
        trip = t['trip_id']; break
rows = []
with open(os.path.join(D, 'i/stop_times.txt'), encoding='utf-8-sig') as fh:
    h = fh.readline().strip().split(',')
    for ln in fh:
        p = ln.rstrip('\r\n').split(',')
        if p[0] == trip:
            rows.append(dict(zip(h, p)))
rows.sort(key=lambda r: int(r['stop_sequence']))
TITLE = lambda s: ' '.join(w[:1] + w[1:].lower().replace('i̇', 'i') if w not in ('İBB', 'H.', 'B.') else w for w in s.replace('İ', 'İ').split())
def tr_title(s):
    s = ' '.join(s.split())
    out = []
    for w in s.split(' '):
        if w in ('İBB', '-', '/'): out.append(w); continue
        lw = w.replace('I', 'ı').replace('İ', 'i').lower()
        f = lw[:1]
        f = {'i': 'İ', 'ı': 'I'}.get(f, f.upper())
        out.append(f + lw[1:])
    return ' '.join(out)
mb = []
for r in rows:
    s = istops[r['stop_id']]
    mb.append((tr_title(fx(s['stop_name'])).replace('Mrk.ünv.kmp.', 'Merkez Üniversite').replace('B.sondurak', 'Beylikdüzü Sondurak').replace('H.sanayi', 'Hadımköy Sanayi').replace('B.belediye', 'Beylikdüzü Belediye').replace('Cihangir - Ünıv.mah.', 'Cihangir - Üniversite Mah.').replace('Ünıv', 'Üniv').replace('Üniv.mah.', 'Üniversite Mah.'), (co(s['stop_lat']), co(s['stop_lon']))))
mb.reverse()  # Söğütlüçeşme -> Beylikdüzü
line('MB', 'Metrobüs · Söğütlüçeşme – Beylikdüzü', 'metrobus', '#d9d9d9', 2, mb, 27)

# ---- vapurlar (Şehir Hatları / Turyol / Dentur GTFS'ten seçilmiş hatlar)
PIER = {
 'Karaköy': (41.0218, 28.9766), 'Kadıköy': (40.9928, 29.0222), 'Eminönü': (41.0181, 28.9738),
 'Üsküdar': (41.0280, 29.0155), 'Beşiktaş': (41.0410, 29.0074), 'Kabataş': (41.0355, 28.9942),
 'Ortaköy': (41.0472, 29.0257), 'Kasımpaşa': (41.0304, 28.9662), 'Fener': (41.0310, 28.9527),
 'Balat': (41.0348, 28.9493), 'Hasköy': (41.0406, 28.9491), 'Ayvansaray': (41.0408, 28.9448),
 'Sütlüce': (41.0466, 28.9407), 'Eyüp': (41.0473, 28.9378), 'Arnavutköy': (41.0668, 29.0434),
 'Bebek': (41.0763, 29.0446), 'Kandilli': (41.0746, 29.0582), 'Anadolu Hisarı': (41.0833, 29.0665),
 'Kanlıca': (41.1003, 29.0653), 'Emirgan': (41.1031, 29.0561), 'İstinye': (41.1133, 29.0613),
 'Sarıyer': (41.1663, 29.0576), 'Beykoz': (41.1343, 29.0903), 'Paşabahçe': (41.1168, 29.0932),
 'Çubuklu': (41.1075, 29.0804), 'Çengelköy': (41.0510, 29.0514), 'Beylerbeyi': (41.0450, 29.0445),
 'Kınalıada': (40.9106, 29.0555), 'Burgazada': (40.8811, 29.0706), 'Heybeliada': (40.8771, 29.1020),
 'Büyükada': (40.8758, 29.1280), 'Bostancı': (40.9515, 29.0941), 'Sirkeci': (41.0167, 28.9768),
 'Harem': (41.0110, 29.0101), 'Yenikapı': (41.0020, 28.9564), 'Bakırköy': (40.9731, 28.8781),
}
def ferry(id, name, hw, seq, times):
    line(id, name, 'ferry', '#5fd7ff', hw, [(n + ' İskelesi', PIER[n]) for n in seq], fixed=times)
ferry('V1', 'Karaköy – Kadıköy', 20, ['Karaköy', 'Kadıköy'], [20])
ferry('V2', 'Eminönü – Kadıköy', 20, ['Eminönü', 'Kadıköy'], [20])
ferry('V3', 'Eminönü – Üsküdar', 20, ['Eminönü', 'Üsküdar'], [15])
ferry('V4', 'Beşiktaş – Kadıköy', 20, ['Beşiktaş', 'Kadıköy'], [25])
ferry('V5', 'Beşiktaş – Üsküdar', 15, ['Beşiktaş', 'Üsküdar'], [11])
ferry('V6', 'Kabataş – Üsküdar', 20, ['Kabataş', 'Üsküdar'], [12])
ferry('V7', 'Kabataş – Kadıköy', 30, ['Kabataş', 'Kadıköy'], [25])
ferry('V8', 'Karaköy – Üsküdar', 20, ['Karaköy', 'Üsküdar'], [20])
ferry('V9', 'Haliç Hattı', 60, ['Üsküdar', 'Karaköy', 'Kasımpaşa', 'Fener', 'Balat', 'Hasköy', 'Ayvansaray', 'Sütlüce', 'Eyüp'], [15, 10, 5, 5, 5, 5, 5, 5])
ferry('V10', 'Boğaz · Eminönü – Sarıyer', 60, ['Eminönü', 'Beşiktaş', 'Arnavutköy', 'Emirgan', 'İstinye', 'Sarıyer'], [15, 15, 5, 15, 25])
ferry('V11', 'Beykoz – Üsküdar', 45, ['Beykoz', 'Paşabahçe', 'Çubuklu', 'Kanlıca', 'Anadolu Hisarı', 'Çengelköy', 'Beylerbeyi', 'Üsküdar'], [10, 10, 10, 10, 15, 10, 10])
ferry('V12', 'Çengelköy – İstinye', 60, ['Çengelköy', 'Arnavutköy', 'Bebek', 'Kandilli', 'Anadolu Hisarı', 'Kanlıca', 'Emirgan', 'İstinye'], [10, 5, 5, 10, 10, 5, 10])
ferry('V13', 'Adalar · Eminönü – Büyükada', 60, ['Eminönü', 'Kadıköy', 'Kınalıada', 'Burgazada', 'Heybeliada', 'Büyükada'], [20, 30, 15, 15, 15])
ferry('V14', 'Bostancı – Adalar', 60, ['Bostancı', 'Heybeliada', 'Büyükada'], [27, 16])
ferry('V15', 'Sirkeci – Harem', 20, ['Sirkeci', 'Harem'], [13])
ferry('V16', 'İstinye – Çubuklu', 20, ['İstinye', 'Çubuklu'], [8])
ferry('V17', 'Bostancı – Kadıköy – Yenikapı – Bakırköy', 90, ['Bostancı', 'Kadıköy', 'Yenikapı', 'Bakırköy'], [20, 10, 20])

# ---- GTFS şekilleri (raylı hatların gerçek güzergâhı)
def rd(f):
    return list(csv.DictReader(io.StringIO(open(os.path.join(D, 'g', f), 'rb').read().decode('cp1254'))))
shape_of = collections.defaultdict(set)
for t in rd('trips.csv'):
    shape_of[t['route_id']].add(t['shape_id'])
SH = collections.defaultdict(list)
need = set()
for l in L:
    if l['gtfs']:
        need |= shape_of[l['gtfs']]
for r in rd('shapes.csv'):
    if r['shape_id'] in need:
        SH[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_pt_lat']), float(r['shape_pt_lon'])))
for k in SH:
    SH[k] = [(a, b) for _, a, b in sorted(SH[k])]

def nearest(shape, p):
    best = (1e18, -1)
    for i, q in enumerate(shape):
        d = hav(p, q)
        if d < best[0]: best = (d, i)
    return best

def plen(pts):
    return sum(hav(pts[i], pts[i+1]) for i in range(len(pts)-1))

out = []
for l in L:
    stops = l['stops']
    shapes = [SH[s] for s in shape_of.get(l['gtfs'], []) if SH.get(s)] if l['gtfs'] else []
    shapes.sort(key=len, reverse=True)
    segs, times = [], []
    for i in range(len(stops)-1):
        a, b = stops[i][1], stops[i+1][1]
        straight = hav(a, b)
        seg = None
        for sh in shapes[:4]:
            da, ia = nearest(sh, a); db, ib = nearest(sh, b)
            if da < 300 and db < 300 and ia != ib:
                part = sh[min(ia, ib):max(ia, ib)+1]
                if ia > ib: part = part[::-1]
                if plen(part) < straight*2.2 + 200:
                    seg = [a] + part + [b]
                    break
        if seg is None:
            seg = [a, b]
        segs.append([[round(y, 5), round(x, 5)] for x, y in seg])
        dist = plen(seg)
        if l['fixed']:
            t = l['fixed'][i]
        else:
            t = dist/1000/l['speed']*60 + (0.6 if l['kind'] in ('metro', 'marmaray') else 0.4)
        times.append(round(t, 2))
    out.append(dict(id=l['id'], name=l['name'], kind=l['kind'], color=l['color'], hw=l['hw'], loop=l['loop'],
                    stops=[[n, round(p[0], 5), round(p[1], 5)] for n, p in stops], segs=segs, times=times))
    print('%-4s %2d durak %5.1f dk  şekilli seg: %d/%d' % (l['id'], len(stops), sum(times), sum(1 for s in segs if len(s) > 2), len(segs)))

open(OUT, 'w').write('// İBB Açık Veri Portalı verisinden derlendi (veri_derle.py)\nwindow.HATLAR=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('yazıldı', OUT, os.path.getsize(OUT))
