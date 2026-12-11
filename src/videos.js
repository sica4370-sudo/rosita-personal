// Videos de TikTok y reels de Instagram en el muro (dic 2026).
// Solo se guarda el enlace en la publicación (posts/{id}.vid); el video lo sirve TikTok o Instagram
// con su reproductor oficial, así que no gasta espacio ni lecturas de Firestore.
// El reproductor se carga solo cuando alguien toca "ver" (carga diferida).

const TT_FULL = /https?:\/\/(?:www\.|m\.)?tiktok\.com\/(?:@[\w.\-]+\/(?:video|photo)\/|v\/|embed\/(?:v2\/)?|player\/v1\/)(\d{8,25})[^\s]*/i;
const TT_SHORT = /https?:\/\/(?:(?:vm|vt)\.tiktok\.com\/|(?:www\.)?tiktok\.com\/t\/)[\w\-]+\/?[^\s]*/i;
const IG = /https?:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w\-]{5,40})[^\s]*/i;

export const VID_NAME = { tt: 'TikTok', ig: 'Instagram' };

// Busca el primer enlace de video en un texto. Devuelve { v, url } o null.
// v = { p:'tt', id, u } | { p:'tt', u } (enlace corto aún sin resolver) | { p:'ig', k:'reel'|'p'|'tv', id, u }
export function findVideo(tx) {
  if (!tx) return null;
  let m = tx.match(TT_FULL);
  if (m) return { v: { p: 'tt', id: m[1], u: m[0].split('?')[0] }, url: m[0] };
  m = tx.match(IG);
  if (m) { const k = m[1].toLowerCase().startsWith('reel') ? 'reel' : m[1].toLowerCase(); return { v: { p: 'ig', k, id: m[2], u: m[0].split('?')[0] }, url: m[0] }; }
  m = tx.match(TT_SHORT);
  if (m) return { v: { p: 'tt', u: m[0] }, url: m[0] };
  return null;
}

// Los enlaces cortos que comparte la app de TikTok (vm.tiktok.com/…) no traen el número del video.
// Se lo pedimos al oEmbed público de TikTok; si no responde, la publicación queda con el enlace para abrirlo en TikTok.
export async function resolveTikTok(v) {
  if (v.p !== 'tt' || v.id) return v;
  try {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(v.u), { signal: ctl.signal });
    clearTimeout(to);
    if (!r.ok) return v;
    const j = await r.json(), id = String(j.embed_product_id || ((j.html || '').match(/data-video-id="(\d+)"/) || [])[1] || '');
    return /^\d{8,25}$/.test(id) ? { ...v, id } : v;
  } catch (e) { return v; }
}

// solo = arranca solo al bajar por el muro: en silencio (los celulares no dejan sonar sin un toque) y en bucle
export function vidSrc(v, auto, solo) {
  if (v.p === 'tt') return `https://www.tiktok.com/player/v1/${v.id}?autoplay=${auto ? 1 : 0}&rel=0&music_info=1&description=1${solo ? '&muted=1&loop=1' : ''}`;
  return `https://www.instagram.com/${/^(reel|p|tv)$/.test(v.k) ? v.k : 'reel'}/${v.id}/embed/captioned/`;
}
// Solo enlaces https de TikTok o Instagram (el documento lo podría escribir cualquiera del equipo)
const SAFE_U = /^https:\/\/([\w-]+\.)*(tiktok|instagram)\.com\/[^\s"'<>]*$/i;
export const vidUrl = v => v.p === 'ig' ? `https://www.instagram.com/${/^(reel|p|tv)$/.test(v.k) ? v.k : 'reel'}/${v.id}/` : SAFE_U.test(v.u || '') ? v.u : v.id ? `https://www.tiktok.com/embed/v2/${v.id}` : '';
export const vidOk = v => !!(v && v.id && (v.p === 'tt' ? /^\d{8,25}$/.test(v.id) : v.p === 'ig' && /^[\w\-]{5,40}$/.test(v.id)));
