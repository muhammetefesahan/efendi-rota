// src/ içindeki parçaları tek dosyalık index.html'e gömer (çift tıklayınca çalışsın diye)
// kullanım: node yap.mjs        → index.html üretir
//           node yap.mjs --kontrol → index.html güncel mi diye bakar
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const kok = dirname(fileURLToPath(import.meta.url));
const oku = (f) => readFileSync(join(kok, 'src', f), 'utf8');
const ham = oku('index.src.html')
  .replace('/*@@CSS@@*/', () => oku('stil.css'))
  .replace('/*@@DATA@@*/', () => oku('data.js'))
  .replace('/*@@AVM@@*/', () => oku('avm.js'))
  .replace('/*@@OTOBUS@@*/', () => oku('otobus.js'))
  .replace('/*@@YERLER@@*/', () => oku('yerler.js'))
  .replace('/*@@BUL@@*/', () => oku('bul.js'))
  .replace('/*@@ROTA@@*/', () => oku('rota.js'))
  .replace('/*@@APP@@*/', () => oku('uygulama.js'))
  // site adresi (ör. https://kullanici.github.io/efendi-rota/), yoksa boş: linkler sayfanın kendi adresinden üretilir
  .replaceAll('@@SITE@@', existsSync(join(kok, 'site.txt')) ? readFileSync(join(kok, 'site.txt'), 'utf8').trim() : '');
// sürüm damgası: içerik değişince değişir; açık sayfalar surum.json'a bakıp yeniliği fark eder
const surum = createHash('sha1').update(ham).digest('hex').slice(0, 10);
const html = ham.replaceAll('@@SURUM@@', surum);
const hedef = join(kok, 'index.html');
if (process.argv.includes('--kontrol')) {
  const ok = existsSync(hedef) && readFileSync(hedef, 'utf8') === html;
  console.log(ok ? 'index.html güncel' : 'index.html ESKİ, node yap.mjs çalıştır');
  process.exit(ok ? 0 : 1);
}
writeFileSync(hedef, html);
writeFileSync(join(kok, 'surum.json'), JSON.stringify({ surum }) + '\n');
console.log('index.html yazıldı', (html.length / 1024).toFixed(0) + ' KB');
