# İETT GTFS'inden otobüs hatlarını çıkarır → src/otobus.js
# kullanım: python3 otobus_derle.py <İETT gtfs klasörü (routes.csv, trips.csv, stops.csv, stop_times.txt)>
# Her hat yönü için en çok seferi olan güzergâh alınır. Sefer sıklığı hafta içi sefer sayısından,
# duraklar arası süre GTFS'teki saatli duraklardan; saat yoksa ortalama otobüs hızından tahmin edilir.
import csv, json, math, sys, collections, os

D = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'otobus.js')
HIZ = 17 * 1000 / 60      # saatli durak yoksa ortalama otobüs hızı (m/dk), duraklar dahil
YOL = 1.22                 # duraklar arası kuş uçuşu → yol katsayısı
METROBUS = {'34', '34A', '34AS', '34BZ', '34C', '34G', '34Z', '34U'}  # Metrobüs zaten ayrı modelleniyor


def fx(s):
    # UTF-8 baytları cp1252 sanılıp okunmuş metni düzeltir (cp1252'de olmayan baytlar ham kalmış olabilir)
    b = bytearray()
    for c in s:
        try:
            b += c.encode('cp1252')
        except UnicodeEncodeError:
            if ord(c) < 256: b.append(ord(c))
            else: return s
    try:
        return b.decode('utf-8')
    except UnicodeDecodeError:
        return s


def co(v):  # "410.191.700.005.564" → 41.0191700005564
    d = v.replace('.', '')
    return float(d[:2] + '.' + d[2:])


def hav(a, b):
    r = math.pi / 180
    x = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(x))


def dk(t):
    h, m, s = t.split(':')
    return int(h) * 60 + int(m) + int(s) / 60


def baslik(s):
    s = fx(s).strip()
    kel = []
    for w in s.split():
        w = w.replace('I', 'ı').replace('İ', 'i').lower()
        kel.append(w[:1].replace('i', 'İ').replace('ı', 'I').upper() + w[1:] if w not in ('ve',) else w)
    return ' '.join(kel)


rd = lambda f: csv.DictReader(open(os.path.join(D, f), encoding='utf-8-sig'), delimiter=';')

durak = {}
for r in rd('stops.csv'):
    try:
        durak[r['stop_id']] = (baslik(r['stop_name']), co(r['stop_lat']), co(r['stop_lon']))
    except Exception:
        pass

rota = {}
for r in rd('routes.csv'):
    kisa = fx(r['route_short_name']).strip()
    if r['route_type'] != '3' or kisa in METROBUS:
        continue
    yon = r['route_code'].split('_')[1] if r['route_code'].count('_') >= 2 else '?'
    rota[r['route_id']] = (kisa, fx(r['route_long_name']).strip(), yon)

sefer = collections.defaultdict(list)   # route_id → [(trip, service, headsign)]
for t in rd('trips.csv'):
    if t['route_id'] in rota:
        sefer[t['route_id']].append((t['trip_id'], t['service_id'], t['trip_headsign']))

# her (hat, yön) için en çok seferi olan güzergâh
grup = collections.defaultdict(list)
for rid, ts in sefer.items():
    kisa, uzun, yon = rota[rid]
    grup[(kisa, yon)].append((len(ts), rid))
secili = {max(v)[1] for v in grup.values()}

# sayım için hafta içi (en kalabalık servis) seferleri
servis = collections.Counter(s for rid in secili for _, s, _ in sefer[rid]).most_common(1)[0][0]
say_trip = {}
ornek = {}
ana = {max(v)[1]: [r for _, r in v] for v in grup.values()}   # ana güzergâh → hat+yöndeki tüm güzergâhlar
for rid, hepsi in ana.items():
    for r2 in hepsi:
        ts = sefer[r2]
        for t in ts:
            if t[1] == servis: say_trip[t[0]] = rid
    gun = [t for t in sefer[rid] if t[1] == servis] or sefer[rid]
    ornek[rid] = gun[len(gun) // 2][0]   # gün ortasındaki bir sefer güzergâh örneği
ornek_set = set(ornek.values())

kalkis = collections.defaultdict(list)  # rid → ilk durak kalkış dakikaları
satir = collections.defaultdict(list)   # örnek trip → [(seq, stop, saat|None)]
with open(os.path.join(D, 'stop_times.txt'), encoding='utf-8-sig') as f:
    for r in csv.reader(f):
        tid = r[0]
        if tid in ornek_set:
            satir[tid].append((int(r[2]), r[1], dk(r[4] or r[3]) if (r[4] or r[3]) else None))
        if r[2] == '1' and tid in say_trip and (r[4] or r[3]):
            kalkis[say_trip[tid]].append(dk(r[4] or r[3]))

dlist, dindex, hatlar = [], {}, []
def di(sid):
    if sid not in dindex:
        ad, la, lo = durak[sid]
        dindex[sid] = len(dlist)
        dlist.append([ad, round(la, 5), round(lo, 5)])
    return dindex[sid]

for rid in sorted(secili, key=lambda x: (rota[x][0], rota[x][2])):
    tid = ornek[rid]
    st = sorted(satir.get(tid, []))
    st = [s for s in st if s[1] in durak]
    if len(st) < 2 or len(kalkis[rid]) < 2:
        continue
    pts = [durak[s[1]][1:] for s in st]
    seg = [hav(pts[i], pts[i + 1]) * YOL for i in range(len(pts) - 1)]
    # saatli duraklar arasında mesafeye göre paylaştır
    zaman = [None] * len(seg)
    tp = [i for i, s in enumerate(st) if s[2] is not None]
    for a, b in zip(tp, tp[1:]):
        sure, mes = st[b][2] - st[a][2], sum(seg[a:b])
        hiz = mes / sure if sure > 0 else 0
        if 150 < hiz < 700:   # makul hız (9–42 km/s)
            for i in range(a, b):
                zaman[i] = seg[i] / hiz
    zaman = [round(z if z is not None else s / HIZ, 1) for z, s in zip(zaman, seg)]
    zaman = [max(0.4, z) for z in zaman]
    k = sorted(kalkis[rid])
    bas, son = k[0], k[-1]
    gunduz = [x for x in k if 7 * 60 <= x <= 21 * 60]
    hw = (14 * 60 / len(gunduz)) if len(gunduz) >= 2 else max(20, (son - bas) / max(1, len(k) - 1))
    hw = round(min(90, max(3, hw)), 1)
    kisa, uzun, yon = rota[rid]
    bas_ad = baslik(sefer[rid][0][2] or uzun.split(' - ')[-1])
    hatlar.append([kisa, baslik(uzun), bas_ad, hw, round(bas / 60, 2), round(son / 60, 2), [di(s[1]) for s in st], zaman])

with open(OUT, 'w') as f:
    f.write('window.OTOBUS=' + json.dumps({'d': dlist, 'h': hatlar}, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(hatlar), 'otobüs hattı yönü,', len(dlist), 'durak,', os.path.getsize(OUT) // 1024, 'KB')
