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

// Apple (iTunes) primero; si no responde desde el celular, Deezer (también gratis y sin llave, por JSONP)
async function deApple(q) {
  const url = `${API}?term=${encodeURIComponent(q)}&media=music&entity=song&limit=8&country=GT`;
  let j; try { j = await directo(url); } catch (e) { j = await jsonp(url, 6000); }
  return (j.results || []).filter(x => x.previewUrl).map(x => ({
    t: (x.trackName || '').slice(0, 80), a: (x.artistName || '').slice(0, 60),
    art: (x.artworkUrl100 || x.artworkUrl60 || '').replace(/^http:/, 'https:'),
    p: x.previewUrl.replace(/^http:/, 'https:'), u: (x.trackViewUrl || '').split('?')[0],
  }));
}
const DZ = 'https://api.deezer.com';
async function deDeezer(q) {
  const j = await jsonp(`${DZ}/search?q=${encodeURIComponent(q)}&limit=8&output=jsonp`, 8000);
  if (j && j.error) throw new Error('deezer');
  return (j.data || []).filter(x => x.preview).map(x => ({
    t: (x.title || '').slice(0, 80), a: ((x.artist || {}).name || '').slice(0, 60),
    art: ((x.album || {}).cover_medium || (x.album || {}).cover || '').replace(/^http:/, 'https:'),
    p: x.preview.replace(/^http:/, 'https:'), u: (x.link || '').split('?')[0], src: 'dz', dz: x.id,
  }));
}
export let musFallo = '';
export async function buscarMusica(q) {
  q = (q || '').trim(); if (q.length < 2) return [];
  let e1 = '';
  try { const r = await deApple(q); if (r.length) return r; } catch (e) { e1 = 'A:' + (e.message || 'x'); }
  try { musFallo = ''; return await deDeezer(q); } catch (e) { musFallo = `${e1 || 'A:0'} D:${e.message || 'x'}`; throw e; }
}
// Las vistas previas de Deezer vencen a las pocas horas: al reproducir se pide el enlace nuevo
async function previaFresca(m) {
  try { const j = await jsonp(`${DZ}/track/${encodeURIComponent(m.dz)}?output=jsonp`, 6000); return j && j.preview ? j.preview.replace(/^http:/, 'https:') : m.p; } catch (e) { return m.p; }
}

// Un solo reproductor para toda la app. Suena la parte elegida (m.s, en segundos) durante 15 s y se repite,
// como en Instagram. Apple y Deezer solo dan 30 s de vista previa, así que la parte va de 0 a 15.
export const MUS_LARGO = 15, MUS_MAX = 15;
let AUD = null, CUR = '', INI = 0;
export const musSonando = () => !!(AUD && !AUD.paused && CUR);
export const musActual = () => CUR;
const irA = t => { try { AUD.currentTime = t; } catch (e) { } };
export function tocarMusica(m, onChange) {
  if (!m || !m.p) return;
  if (!AUD) {
    AUD = new Audio(); AUD.preload = 'auto';
    AUD.addEventListener('timeupdate', () => { if (CUR && (AUD.currentTime >= INI + MUS_LARGO || AUD.currentTime < INI - 1)) irA(INI); });
    AUD.addEventListener('loadedmetadata', () => { if (CUR && Math.abs(AUD.currentTime - INI) > 1) irA(INI); });
  }
  AUD.onpause = AUD.onplay = () => onChange && onChange();
  AUD.onended = () => { if (CUR) { irA(INI); const p = AUD.play(); if (p && p.catch) p.catch(() => { }); } };
  if (CUR === m.p && !AUD.paused) { AUD.pause(); return; }
  const ya = CUR === m.p;
  INI = Math.max(0, Math.min(MUS_MAX, +m.s || 0));
  if (!ya) { AUD.src = m.p; CUR = m.p; }
  irA(INI);
  const pr = AUD.play(); if (pr && pr.catch) pr.catch(() => { });
  // Deezer: se arranca de una vez (el iPhone exige que sea al tocar) y luego se cambia al enlace vigente
  if (!ya && m.dz) previaFresca(m).then(u => { if (CUR !== m.p || !u || u === AUD.src) return; const t = AUD.currentTime; AUD.src = u; irA(t > INI ? t : INI); const p2 = AUD.play(); if (p2 && p2.catch) p2.catch(() => { }); });
}
// Cambiar la parte mientras suena
export function musInicio(m, s, onChange) {
  INI = Math.max(0, Math.min(MUS_MAX, +s || 0));
  if (AUD && CUR === m.p) { irA(INI); if (AUD.paused) { const p = AUD.play(); if (p && p.catch) p.catch(() => { }); } }
  else tocarMusica({ ...m, s: INI }, onChange);
}
export function pararMusica() { if (AUD && !AUD.paused) AUD.pause(); }
