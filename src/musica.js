// Música en las notas (como Instagram): se busca en el catálogo de Apple Music (iTunes Search API, sin llave)
// y se reproducen sus 30 segundos de vista previa desde los servidores de Apple. No se guarda audio ni se
// gasta cuota de Firestore: la nota solo guarda { t, a, art, p, u } (~300 letras).
// Condiciones de Apple: vista previa solo en streaming, con el crédito y el enlace a Apple Music.
const API = 'https://itunes.apple.com/search';

export async function buscarMusica(q) {
  q = (q || '').trim(); if (q.length < 2) return [];
  const url = `${API}?term=${encodeURIComponent(q)}&media=music&entity=song&limit=8&country=GT`;
  const r = await fetch(url); if (!r.ok) throw new Error('itunes ' + r.status);
  const j = await r.json();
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
