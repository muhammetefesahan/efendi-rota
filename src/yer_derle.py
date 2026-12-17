# İlçe, semt ve bilinen yer adlarını Photon ile konumlandırır → src/yerler.js
# Aramanın yazım hatalarını düzeltebilmesi için "sözlük" görevi görür.
# kullanım: python3 yer_derle.py
import json, os, time, urllib.parse, urllib.request

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'yerler.js')
BBOX = (27.95, 40.78, 29.95, 41.6)

ILCE = '''Adalar Arnavutköy Ataşehir Avcılar Bağcılar Bahçelievler Bakırköy Başakşehir Bayrampaşa Beşiktaş Beykoz Beylikdüzü
Beyoğlu Büyükçekmece Çatalca Çekmeköy Esenler Esenyurt Eyüpsultan Fatih Gaziosmanpaşa Güngören Kadıköy Kağıthane Kartal
Küçükçekmece Maltepe Pendik Sancaktepe Sarıyer Silivri Sultanbeyli Sultangazi Şile Şişli Tuzla Ümraniye Üsküdar Zeytinburnu'''.split()

SEMT = '''Taksim|Nişantaşı|Mecidiyeköy|Levent|Etiler|Bebek|Ortaköy|Moda|Fenerbahçe|Suadiye|Bostancı|Caddebostan|Göztepe|Erenköy
|Acıbadem|Altunizade|Kuzguncuk|Beylerbeyi|Çengelköy|Kandilli|Anadoluhisarı|Rumelihisarı|Emirgan|İstinye|Tarabya|Yeniköy|Kilyos
|Florya|Yeşilköy|Ataköy|Merter|Topkapı|Aksaray|Laleli|Beyazıt|Eminönü|Karaköy|Galata|Cihangir|Tophane|Kasımpaşa|Balat|Fener
|Eyüp|Sultanahmet|Kumkapı|Samatya|Yenikapı|Vezneciler|Şehzadebaşı|Cağaloğlu|Sirkeci|Unkapanı|Harbiye|Maçka|Teşvikiye|Osmanbey
|Kurtuluş|Feriköy|Gayrettepe|Zincirlikuyu|Esentepe|Maslak|Ayazağa|Seyrantepe|Alibeyköy|Kemerburgaz|Göktürk|Halkalı|Sefaköy
|Bahçeşehir|İkitelli|Mahmutbey|Kirazlı|Yenibosna|Şirinevler|Kozyatağı|İçerenköy|Küçükyalı|İdealtepe|Soğanlık|Yakacık|Kurtköy
|Çamlıca|Kısıklı|Bulgurlu|Dudullu|Yukarı Dudullu|Kavacık|Paşabahçe|Sarıgazi|Cevizli|Bağlarbaşı|Selimiye|Harem|Haydarpaşa
|Söğütlüçeşme|Hasanpaşa|Koşuyolu|Kalamış|Feneryolu|Ayrılık Çeşmesi|Ünalan|Yenisahra|Kayışdağı|Atakent|Avcılar Merkez|Gürpınar
|Kumburgaz|Hadımköy|Arnavutköy Merkez|Habipler|Okmeydanı|Piyalepaşa|Dolapdere|Şişhane|Tünel|Kabataş|Fındıklı|Beşiktaş Çarşı
|Akaretler|Balmumcu|Dikilitaş|Ulus|Ortabahçe|Baltalimanı|Boyacıköy|Sarıyer Merkez|Rumelikavağı|Anadolukavağı|Bahçeköy'''.replace('\n', '').split('|')

YER = '''Sabiha Gökçen Havalimanı|İstanbul Havalimanı|Atatürk Havalimanı|Büyükada|Heybeliada|Burgazada|Kınalıada|Dolmabahçe Sarayı
|Topkapı Sarayı|Ayasofya|Sultanahmet Camii|Kapalıçarşı|Mısır Çarşısı|Galata Kulesi|Kız Kulesi|Pierre Loti|Miniatürk|Vialand
|Belgrad Ormanı|Emirgan Korusu|Yıldız Parkı|Maçka Parkı|Gülhane Parkı|Fenerbahçe Parkı|İstiklal Caddesi|Bağdat Caddesi
|Tüpraş Stadyumu|Ülker Stadyumu|Rams Park|Atatürk Olimpiyat Stadyumu|Boğaziçi Üniversitesi|İstanbul Teknik Üniversitesi Ayazağa
|İstanbul Üniversitesi Beyazıt|Yıldız Teknik Üniversitesi|Marmara Üniversitesi Göztepe|Harem Otogarı|Büyük İstanbul Otogarı
|Haydarpaşa Garı|Sirkeci Garı|Çamlıca Kulesi|Çamlıca Camii|Rahmi Koç Müzesi|İstanbul Modern|Pera Müzesi|Süleymaniye Camii
|Yerebatan Sarnıcı|Eyüp Sultan Camii|Rumeli Hisarı|Anadolu Hisarı|Ortaköy Camii|Bebek Sahili|Moda Sahili|Kadıköy Çarşı
|Beşiktaş İskelesi|Kadıköy İskelesi|Üsküdar İskelesi|Eminönü İskelesi|Karaköy İskelesi|Kabataş İskelesi|Bostancı İskelesi
|Acıbadem Hastanesi Kozyatağı|Cerrahpaşa Tıp Fakültesi|Çapa Tıp Fakültesi|Şişli Etfal Hastanesi|Okmeydanı Hastanesi
|Bakırköy Sahil|Florya Sahili|Caddebostan Sahili|Maltepe Sahil|Kartal Sahil|Pendik Sahil|Tuzla Marina|Viaport Marina
|İstanbul Kongre Merkezi|Harbiye Açıkhava Tiyatrosu|Lütfi Kırdar|Zorlu PSM|Volkswagen Arena|Sinan Erdem Spor Salonu|Ataköy Marina'''.replace('\n', '').split('|')


def bul(ad):
    # Nominatim (OpenStreetMap): saniyede en fazla bir sorgu
    q = urllib.parse.urlencode({'q': ad + ', İstanbul', 'format': 'jsonv2', 'limit': 3, 'countrycodes': 'tr',
                                'viewbox': ','.join(map(str, BBOX)), 'bounded': 1})
    req = urllib.request.Request('https://nominatim.openstreetmap.org/search?' + q, headers={'User-Agent': 'efendi-rota-veri/1.0'})
    with urllib.request.urlopen(req, timeout=25) as r:
        j = json.load(r)
    for f in j:
        la, lo = float(f['lat']), float(f['lon'])
        if BBOX[0] < lo < BBOX[2] and BBOX[1] < la < BBOX[3]:
            return round(la, 5), round(lo, 5)
    return None


# aynı adlı başka mahalleye oturanlar: elle düzelt
DUZELT = {'Fener': (41.03410, 28.94970), 'Ulus': (41.06360, 29.03830)}

out, gor = [], set()
for tur, liste in (('İlçe', ILCE), ('Semt', SEMT), ('Yer', YER)):
    for ad in liste:
        ad = ad.strip()
        if not ad or ad in gor:
            continue
        gor.add(ad)
        try:
            p = bul(ad)
        except Exception as e:
            p = None
        p = DUZELT.get(ad, p)
        if p:
            out.append([ad, p[0], p[1], tur])
        else:
            print('bulunamadı:', ad)
        time.sleep(1.1)

with open(OUT, 'w') as f:
    f.write('window.YERLER=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(out), 'yer yazıldı')
