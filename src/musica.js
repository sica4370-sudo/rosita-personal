// Música en las notas (como Instagram): se busca en el catálogo de Apple Music (iTunes Search API, sin llave)
// y se reproducen sus 30 segundos de vista previa desde los servidores de Apple. No se guarda audio ni se
// gasta cuota de Firestore: la nota solo guarda { t, a, art, p, u } (~300 letras).
// Condiciones de Apple: vista previa solo en streaming, con el crédito y el enlace a Apple Music.
const API = 'https://itunes.apple.com/search';

// En iPhone (Safari) la lectura directa a veces se bloquea entre sitios; por eso, si falla,
// se pide lo mismo como <script> (JSONP, que Apple también ofrece con &callback=)
function jsonp(url, ms = 9000) {
  return new Promise((ok, mal) => {
    const cb = 'rtMus' + Date.now() + Math.floor(Math.random() * 1e4), sc = document.createElement('script');
    const fin = () => { delete window[cb]; sc.remove(); clearTimeout(to); };
    const to = setTimeout(() => { fin(); mal(new Error('tiempo')); }, ms);
    window[cb] = j => { fin(); ok(j); };
    sc.onerror = () => { fin(); mal(new Error('script')); };
    sc.src = `${url}&callback=${cb}`; document.head.appendChild(sc);
  });
}
async function directo(url, ms = 7000) {
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const to = setTimeout(() => ac && ac.abort(), ms);
  try { const r = await fetch(url, ac ? { signal: ac.signal } : {}); if (!r.ok) throw new Error('itunes ' + r.status); return await r.json(); }
  finally { clearTimeout(to); }
}

export async function buscarMusica(q) {
  q = (q || '').trim(); if (q.length < 2) return [];
  const url = `${API}?term=${encodeURIComponent(q)}&media=music&entity=song&limit=8&country=GT`;
  let j; try { j = await directo(url); } catch (e) { j = await jsonp(url); }
  return (j.results || []).filter(x => x.previewUrl).map(x => ({
    t: (x.trackName || '').slice(0, 80), a: (x.artistName || '').slice(0, 60),
    art: (x.artworkUrl100 || x.artworkUrl60 || '').replace(/^http:/, 'https:'),
    p: x.previewUrl.replace(/^http:/, 'https:'), u: (x.trackViewUrl || '').split('?')[0],
  }));
}

// Un solo reproductor para toda la app
let AUD = null, CUR = '';
export const musSonando = () => !!(AUD && !AUD.paused && CUR);
export const musActual = () => CUR;
export function tocarMusica(m, onChange) {
  if (!m || !m.p) return;
  if (!AUD) { AUD = new Audio(); AUD.preload = 'none'; }
  AUD.onended = AUD.onpause = AUD.onplay = () => onChange && onChange();
  if (CUR === m.p && !AUD.paused) { AUD.pause(); return; }
  if (CUR !== m.p) { AUD.src = m.p; CUR = m.p; }
  const pr = AUD.play(); if (pr && pr.catch) pr.catch(() => { });
}
export function pararMusica() { if (AUD && !AUD.paused) AUD.pause(); }
