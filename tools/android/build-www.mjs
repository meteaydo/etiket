// Android uygulamasına girecek web dosyalarını www/ klasörüne kopyalar.
// Çalıştırma: npm run www  (npm run sync bunu da yapar)
//
// Web uygulamasıyla aynı dosyalar kullanılır; yalnızca Capacitor'ın çalışma zamanı
// (capacitor.js) eklenir ve index.html'e yüklenir. Testler, araçlar ve belgeler girmez.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'www');
const INCLUDE = ['index.html', 'manifest.webmanifest', 'css', 'js', 'fonts', 'icons', 'vendor'];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const item of INCLUDE) {
  const from = join(root, item);
  if (existsSync(from)) cpSync(from, join(out, item), { recursive: true });
}

const runtime = join(root, 'node_modules', '@capacitor', 'core', 'dist', 'capacitor.js');
if (!existsSync(runtime)) {
  console.error('node_modules yok: önce "npm install" çalıştırın.');
  process.exit(1);
}
cpSync(runtime, join(out, 'capacitor.js'));

const indexPath = join(out, 'index.html');
const html = readFileSync(indexPath, 'utf8');
const tag = '<script src="capacitor.js"></script>';
if (!html.includes(tag)) {
  const at = html.indexOf('<script type="module"');
  if (at < 0) throw new Error('index.html içinde uygulama betiği bulunamadı');
  writeFileSync(indexPath, `${html.slice(0, at)}${tag}\n  ${html.slice(at)}`);
}
console.log('www/ hazır');
