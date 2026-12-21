import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword as _createUser, signOut, onAuthStateChanged, updatePassword as _updatePassword, connectAuthEmulator, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache, connectFirestoreEmulator, doc, getDoc, getDocs, setDoc as _setDoc, updateDoc as _updateDoc, deleteDoc as _deleteDoc, addDoc as _addDoc, collection, query, where, orderBy, limit, onSnapshot, writeBatch as _writeBatch, serverTimestamp, deleteField, documentId, increment, FieldPath, getCountFromServer } from 'firebase/firestore';
import { getMessaging, getToken, isSupported as msgSupported } from 'firebase/messaging';
import { streak, storeStreak, earned, BADGES, COMODINES_MES, COMODIN_MAX, VENTANA } from './rachas.js';
import qrcode from 'qrcode-generator';
import { firebaseConfig, LOGIN_DOMAIN, TZ, VERSION } from './config.js';
import { buscarMusica, tocarMusica, pararMusica, musSonando, musActual, musFallo, musInicio, MUS_LARGO, MUS_MAX } from './musica.js';
import { findVideo, resolveTikTok, vidSrc, vidUrl, vidOk, VID_NAME } from './videos.js';
import { ROLES, ROLE_ORDER, PUESTOS, PUESTOS_TIENDA, PUESTOS_OFICINA, DEPTS, DIAS, DIAS_C, MESES, STORES_SEED, HORARIOS_SEED, RCATS, FTAGS, NEMO, COLORS, RX, worksOn, restReason, codPrefijo, COD_PREFIJO, CODIGOS_INI, INICIO_OFICIAL, H_LIBRE, H_LIBRE_DOC, H_TIENDA, TURNOS, TURNO_C, SEMANA, turnoHoras, turnosDe, asigResumen, horAsig, fueraAten, fueraHora, atenDe, LETRAS, lunesDe, esTurnos, horasTurno, letraDe, diaCambio, TIPOS_DIA, horaDeCod, codHora, esPorPersona } from './data.js';

/* ================== FIREBASE ================== */
const EMU = /[?&]emu=1/.test(location.search) || location.hostname === 'localhost' && /[?&]emu/.test(location.search);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
let db;
try { db = initializeFirestore(app, { localCache: EMU ? memoryLocalCache() : persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (e) { db = initializeFirestore(app, { localCache: memoryLocalCache() }); }
if (EMU) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }

// iPhone ignora user-scalable=no: se bloquea el zoom con los dedos para que la app no se mueva como página
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
const pw = pin => `rp-${pin}-dlr`;
const D = (...p) => doc(db, ...p);
const C = (...p) => collection(db, ...p);

/* ================== UTILIDADES ================== */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nl = s => esc(s).replace(/\n/g, '<br>');
function nowParts() {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const p = Object.fromEntries(f.formatToParts(new Date()).map(x => [x.type, x.value]));
  const hh = p.hour === '24' ? '00' : p.hour;
  return { day: `${p.year}-${p.month}-${p.day}`, hm: `${hh}:${p.minute}`, min: (+hh) * 60 + (+p.minute) };
}
const toMin = hm => { const [h, m] = (hm || '0:0').split(':').map(Number); return h * 60 + m; };
const fmtMin = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const addDays = (ds, n) => { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const niceDate = ds => { const d = new Date(ds + 'T12:00:00'); return `${DIAS_C[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`; };
const ini = n => (n || '?').split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const first = n => (n || '').split(' ')[0];
const colorOf = id => { let h = 0; for (const c of id || '') h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
const av = (p, cls = '') => p ? `<div class="av ${cls}" style="background:${colorOf(p.id)}">${p.photo ? `<img src="${p.photo}" alt="">` : ini(p.n)}</div>` : '<div class="av">?</div>';
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20);
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ago = ms => { const d = Math.max(0, Math.round((Date.now() - ms) / 60000)); return d < 1 ? 'ahora' : d < 60 ? `hace ${d} min` : d < 1440 ? `hace ${Math.floor(d / 60)} h` : `hace ${Math.floor(d / 1440)} d`; };
const tsMs = t => t && t.toMillis ? t.toMillis() : (typeof t === 'number' ? t : Date.now());
const ICONS = {
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  in: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  lunch: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  back: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4 12 14.01l-3-3"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  gear: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  heart: '<path d="M16.8 3.9A5 5 0 0 1 21.5 9.1c0 3.1-2.7 5-5.2 7.2-2.5 2.2-3.9 3.5-4.3 3.8-.5-.3-2.1-1.8-4.3-3.8C5.1 14.1 2.5 12.2 2.5 9.1a5 5 0 0 1 4.7-5.2 4.2 4.2 0 0 1 3.7 1.9c.8 1.2 1 1.8 1.1 1.8s.3-.6 1.1-1.8a4.2 4.2 0 0 1 3.7-1.9Z"/>',
  comment: '<path d="M20.7 17A10 10 0 1 0 17.1 20.6L22 22Z"/>',
  plus: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
  dots: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  swap: '<path d="M16 3h5v5"/><path d="M21 3 14 10"/><path d="M8 21H3v-5"/><path d="m3 21 7-7"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  store: '<path d="M3 9h18l-1.5-5h-15Z"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>'
};
const ico = k => `<svg class="i" viewBox="0 0 24 24">${ICONS[k] || ''}</svg>`;
function toast(t) { if (S.prueba && Date.now() - pruebaBloq < 4000) t = '🧪 Modo prueba: no se guardó nada'; document.querySelectorAll('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2800); }
function compress(file, size, q) {
  return new Promise((res, rej) => {
    const r = new FileReader(); r.onerror = rej;
    r.onload = () => { const img = new Image(); img.onerror = rej; img.onload = () => { const c = document.createElement('canvas'), m = Math.min(img.width, img.height), s = Math.min(size, m); c.width = c.height = s; c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s); res(c.toDataURL('image/jpeg', q)); }; img.src = r.result; };
    r.readAsDataURL(file);
  });
}
const geo = () => new Promise(res => {
  if (!navigator.geolocation) return res({ ok: false });
  navigator.geolocation.getCurrentPosition(p => res({ ok: true, lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }), () => res({ ok: false }), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
});
const dist = (a, b) => { const R = 6371000, t = x => x * Math.PI / 180, dLa = t(b.lat - a.lat), dLo = t(b.lng - a.lng); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2; return Math.round(2 * R * Math.asin(Math.sqrt(h))); };

/* ================== ESTADO ================== */
const S = {
  phase: 'boot', setup: null, dir: [], stores: {}, horarios: {}, staff: {}, me: null, uid: null,
  pick: null, pinbuf: '', zone: 'Todas', q: '', tab: 'inicio', sub: null, sheet: null, busy: false,
  posts: [], notes: {}, today: null, myMarks: [], cambios: [], scope: 'todo', liveMarks: [], unsub: []
};

/* ===== MODO PRUEBA (solo el Administrador) =====
   Gerencia ve la app como la vería cada puesto: el menú, las pestañas y los botones cambian según ese puesto.
   Mientras está activo NO se guarda nada: toda escritura a la base de datos y a las cuentas se bloquea aquí.
   No hace lecturas nuevas: usa lo que la app de Gerencia ya tiene cargado y lo filtra como lo haría para ese puesto. */
let ultToque = 0;
document.addEventListener('pointerdown', () => { ultToque = Date.now(); }, true);
let pruebaAviso = 0, pruebaBloq = 0;
const bloqueo = () => {
  if (Date.now() - ultToque < 4000) pruebaBloq = Date.now();
  // Solo avisa si la persona tocó algo (las escrituras automáticas se bloquean en silencio)
  if (Date.now() - ultToque < 4000 && Date.now() - pruebaAviso > 1500) { pruebaAviso = Date.now(); toast('🧪 Modo prueba: no se guardó nada'); }
  const e = new Error('Modo prueba: no se guarda nada'); e.code = 'modo-prueba'; return Promise.reject(e);
};
const setDoc = (...a) => S.prueba ? bloqueo() : _setDoc(...a);
const updateDoc = (...a) => S.prueba ? bloqueo() : _updateDoc(...a);
const deleteDoc = (...a) => S.prueba ? bloqueo() : _deleteDoc(...a);
const addDoc = (...a) => S.prueba ? bloqueo() : _addDoc(...a);
const updatePassword = (...a) => S.prueba ? bloqueo() : _updatePassword(...a);
const createUserWithEmailAndPassword = (...a) => S.prueba ? bloqueo() : _createUser(...a);
function writeBatch(d) {
  if (!S.prueba) return _writeBatch(d);
  const b = { set: () => b, update: () => b, delete: () => b, commit: bloqueo };
  return b;
}
const RECENT_KEY = 'rp_recent';
const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch (e) { return []; } };
const pushRecent = sid => { try { localStorage.setItem(RECENT_KEY, JSON.stringify([sid, ...recent().filter(x => x !== sid)].slice(0, 4))); } catch (e) { } };
const P = sid => S.staff[sid] || S.dir.find(x => x.id === sid);
const storeN = k => (S.stores[k] || {}).n || '—';
// Horario de una persona: su plantilla o, si la jefa de Ventas le asignó días (y Gerencia lo aprobó), el horario de su tienda
const asigHoy = p => p.asigN && p.asigNDesde && p.asigNDesde <= nowParts().day ? p.asigN : p.asig;
const horMemo = new Map();
function horP(p) {
  if (!p) return null;
  const a = asigHoy(p);
  if (Array.isArray(a) && (p.horario === H_TIENDA || a === p.asigN)) {
    const st = S.stores[p.store], k = `${p.id}|${a.join('')}|${p.store}|${JSON.stringify((st || {}).hor || null)}`;
    if (!horMemo.has(k)) { if (horMemo.size > 400) horMemo.clear(); horMemo.set(k, horAsig({ ...p, asig: a }, st)); }
    const h = horMemo.get(k); if (h) return h;
  }
  return S.horarios[p.horario] || null;
}
const myHor = () => horP(S.me);
// Día(s) de descanso para mostrar: con asignación son los días marcados como descanso
const descTxt = p => { const h = horP(p); if (h && h.asig) { const ds = SEMANA.filter(wd => !h.porDia(wd)); return ds.length ? ds.map(d => DIAS_C[d]).join(' ') : '—'; } return p.descanso >= 0 ? DIAS_C[p.descanso] : '—'; };
// Punto de corte del medio día: el que se le asignó a la persona o la mitad del turno
// Horario flexible: sin hora ni días fijos, sin tardanzas ni horas extra (se paga por avance)
const isFlex = p => !!(p && (horP(p) || {}).flex);
// ¿Se espera hoy a esta persona? Las de horario flexible solo cuentan si ya llegaron
const expected = (p, day, arr) => worksOn(p, horP(p), day, S.cambios) && (!isFlex(p) || !!(arr || {})[p.id]);
const fixedIn = h => !!h && (!h.flex || !!h.flexIni);
// Semana de práctica: antes del arranque oficial los marcajes son de prueba
const practica = (day = nowParts().day) => day < INICIO_OFICIAL;
const inicioTx = () => { const d = new Date(INICIO_OFICIAL + 'T12:00:00'); return `${DIAS[d.getDay()].toLowerCase()} ${d.getDate()} de ${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][d.getMonth()]}`; };
const esOficina = p => !!p && ['of', 'ol'].includes(p.store);
const horLbl = h => !h ? 'sin horario' : h.resumen ? h.resumen : h.temporal ? 'solo entrada y salida' : h.flex ? (h.flexIni ? `entra ${h.ini} · salida libre` : 'horario flexible') : `${h.ini}–${h.fin}`;
const corte = (p, h) => p.medioH || fmtMin(Math.round((toMin(h.ini) + toMin(h.fin)) / 2 / 30) * 30);
// Horario real de una persona en una fecha: considera sus días de medio día y los permisos de medio día
function horBase(p, day) {
  // Semana de práctica: fuera de oficina los horarios asignados aún no cuentan (solo entrada y salida, sin tardanzas)
  if (p && practica(day) && !esOficina(p) && horP(p)) return { ...H_LIBRE_DOC, id: H_LIBRE };
  let h = p && horP(p); if (!h || h.flex) return h || null;
  const wd = new Date(day + 'T12:00:00').getDay();
  if (h.porDia) { const td = h.porDia(wd, day); if (td) h = { ...h, ini: td.ini, fin: td.fin }; }
  // Día especial (p. ej. un domingo) o cambio de turno aprobado con una compañera: esas horas mandan ese día
  const dc = diaCambio(p, day, S.cambios); if (dc && !dc.libre) h = { ...h, ini: dc.ini, fin: dc.fin, dcam: dc.k };
  const cut = corte(p, h);
  const perm = S.cambios.find(c => c.sid === p.id && c.tipo === 'permiso' && c.estado === 'aprobado' && c.rest === day && c.medio && c.medio !== 'horas');
  let t = null, why = '';
  if (perm) { t = perm.medio === 'am' ? 'pm' : 'am'; why = 'permiso'; }
  else if ((p.medios || []).includes(wd)) { t = p.medioT || 'am'; why = 'medio'; }
  if (!t) return h;
  return { ...h, ini: t === 'am' ? h.ini : cut, fin: t === 'am' ? cut : h.fin, lunch: 0, medio: t, why };
}
// Permiso por horas aprobado de una persona en una fecha
const permHoras = (sid, day) => S.cambios.find(c => c.sid === sid && c.tipo === 'permiso' && c.estado === 'aprobado' && c.rest === day && c.medio === 'horas');
// Horario real con permiso por horas: si cubre el inicio entra más tarde, si cubre el final sale antes; a media jornada marca salida y regreso
function horDe(p, day) {
  const h = horBase(p, day), ph = h && !h.flex && permHoras(p.id, day);
  if (!ph) return h;
  const a = toMin(ph.desde), b = toMin(ph.hasta), i = toMin(h.ini), f = toMin(h.fin);
  if (a <= i && b > i) return { ...h, ini: ph.hasta, perm: ph, permT: 'entra' };
  if (b >= f && a < f) return { ...h, fin: ph.desde, perm: ph, permT: 'sale' };
  return { ...h, perm: ph, permT: 'medio' };
}
// ¿Esta persona está fuera con permiso ahora? (marcó salida con permiso y aún no regresa)
const permFuera = (marks, day) => { const m = marks.filter(x => x.day === day && ['permsal', 'permreg'].includes(x.type)); const l = m[m.length - 1]; return l && l.type === 'permsal' ? l : null; };
const medioTxt = p => { const h = horP(p); if (!h || !(p.medios || []).length) return ''; return `Medio día ${p.medios.map(d => DIAS_C[d]).join(', ')} (${(p.medioT || 'am') === 'am' ? `${h.ini}–${corte(p, h)}` : `${corte(p, h)}–${h.fin}`})`; };
const role = () => S.me ? S.me.role : null;
const isAdmin = () => role() === 'admin';
const isMgr = () => ['admin', 'jefe'].includes(role());
const canVideo = () => ['admin', 'fundador', 'jefe'].includes(role()); // videos en el muro: solo Gerencia y jefes
// Todo el personal publica textos y fotos; anuncios y reconocimientos solo quienes dirigen
const canPost = () => !!S.me;
const canLead = () => ['admin', 'jefe', 'encargada', 'fundador', 'sistemas'].includes(role());
const canUsers = () => ['admin', 'sistemas'].includes(role());
// Gerencia y fundadores supervisan: no marcan horario ni cuentan en el equipo de ninguna tienda
const SUP = ['admin', 'fundador'];
// La administradora de planilla tampoco marca (su puesto lleva noMarca)
const isSup = (p = S.me) => !!p && (SUP.includes(p.role) || !!(PUESTOS[p.pto] || {}).noMarca);
const canSeeLive = () => ['admin', 'jefe', 'fundador', 'sistemas'].includes(role());
// Quién puede dar la salida a quien olvidó marcarla: Gerencia, jefes (de su área) y Sistemas (a todo el personal)
const canSal = () => isMgr() || role() === 'sistemas';
// Jefa de Ventas: asigna horarios y ve a todo el personal de tiendas
const isJefeVentas = () => role() === 'jefe' && !!S.me && S.me.dept === 'ventas';
// Roles que solo Gerencia puede dar o quitar
const ROLES_ALTOS = ['admin', 'fundador', 'jefe', 'sistemas'];
// Puesto en la empresa: el que asignó Gerencia (pto) o, si aún no lo asigna, uno sugerido por su rol, área y horario
const PTO_JEFE = { ventas: 'jventas', mercadeo: 'jmercadeo', operaciones: 'joperaciones', contabilidad: 'contadora' };
function ptoOf(p) {
  if (!p) return 'asesora'; if (PUESTOS[p.pto]) return p.pto;
  const r = p.role;
  if (r === 'admin') return 'administrador'; if (r === 'fundador') return 'fundador'; if (r === 'sistemas') return 'sistemas'; if (r === 'encargada') return 'encargada';
  if (r === 'jefe') return PTO_JEFE[p.dept] || 'jventas';
  if (r === 'apoyo') return /planilla/i.test(p.puesto || '') ? 'planilla' : p.dept === 'contabilidad' ? 'auxiliar' : 'oficina';
  return esSemanalHor(p) ? 'marsab' : 'asesora';
}
// Texto que se muestra como puesto: el de la lista; Oficina conserva su detalle si lo tiene (p. ej. "Bodega")
const GENERICOS = new Set([...Object.values(ROLES).map(r => r.l), ...Object.values(PUESTOS).map(x => x.l)]);
const ptoTxt = (k, detalle) => { const P = PUESTOS[k], d = String(detalle || '').trim(); return k === 'oficina' && d && !GENERICOS.has(d) ? d : P.l; };
// Quién asigna puestos: Gerencia todos (menos el suyo); la jefa de Ventas los de tienda (encargada, asesora, martes y sábado) de su gente
const canPtos = () => isAdmin() || isJefeVentas();
const ptoEditable = p => isAdmin() ? p.id !== S.me.id : isJefeVentas() && canGrant(p.id) && !!PUESTOS[ptoOf(p)].ventas;
/* El puesto dice dónde se trabaja: encargada, asesora y martes y sábado, en una tienda; los demás puestos, en Oficina (u On line).
   Si al cambiar el puesto la persona queda en un lugar que no le toca, se le pide a Gerencia que elija dónde trabaja. */
const ptoDeTienda = k => PUESTOS_TIENDA.includes(k);
const lugarOk = (k, store) => !!S.stores[store] && (ptoDeTienda(k) ? store !== 'of' : esOficina({ store }));
const ptoOpciones = () => isAdmin() ? Object.keys(PUESTOS) : PUESTOS_TIENDA;

/* ================== ARRANQUE ================== */
async function boot() {
  render();
  try {
    const sd = await getDoc(D('meta', 'setup'));
    S.setup = sd.exists() ? sd.data() : null;
    await loadPublic();
  } catch (e) { console.error(e); S.phase = 'error'; S.err = 'No se pudo conectar. Revisa tu internet.'; render(); return; }
  onAuthStateChanged(auth, async u => {
    if (u && S.setup) {
      try {
        const ud = await getDoc(D('uids', u.uid));
        if (!ud.exists()) { await signOut(auth); toast('Tu acceso fue desactivado. Habla con Sistemas.'); S.phase = 'login'; render(); return; }
        S.uid = u.uid; await enter(ud.data().sid);
      } catch (e) { console.error(e); S.phase = 'login'; render(); }
    } else { stopListeners(); S.me = null; S.phase = S.setup ? 'login' : 'setup'; render(); if (S.setup) { try { await loadPublic(); render(); } catch (e) { } } }
  });
}
async function loadPublic() {
  const [dirS, stS] = await Promise.all([getDocs(C('directory')), getDocs(C('stores'))]);
  S.dir = dirS.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.active !== false);
  S.stores = Object.fromEntries(stS.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
}
async function enter(sid) {
  S.phase = 'loading'; render();
  const [stf, hor] = await Promise.all([getDocs(C('staff')), getDocs(C('horarios'))]);
  S.staff = Object.fromEntries(stf.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
  S.horarios = Object.fromEntries(hor.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
  S.me = S.staff[sid];
  if (!S.me) { await signOut(auth); return; }
  S.me.photo = (S.dir.find(x => x.id === sid) || {}).photo;
  cargarBorrador();
  pushRecent(sid);
  startListeners();
  setTimeout(() => { S.phase = 'app'; S.tab = 'inicio'; render(); handleDeep(); checkSalGer(); autoCodigos(); promoverAsig(); if (PUSH_OK() && Notification.permission === 'granted') pushToken(false); }, 600);
}
function stopListeners() { S.unsub.forEach(f => { try { f(); } catch (e) { } }); S.unsub = []; S.plSub = null; S.salSub = false; }
// Última conexión: se guarda al abrir la app y al volver a ella (máximo una vez cada 3 min)
let lastSeenAt = 0;
function markVisto() { if (!S.me || document.hidden || Date.now() - lastSeenAt < 180e3) return; lastSeenAt = Date.now(); setDoc(D('visto', S.me.id), { at: serverTimestamp() }).catch(() => { lastSeenAt = 0; }); }
const seenTxt = sid => { const v = (S.visto || {})[sid]; if (!v) return '<span style="color:#9a9a9a">sin conexión registrada aún</span>'; const m = tsMs(v.at), mins = (Date.now() - m) / 60000; return mins < 5 ? '<span style="color:#1a7f37">● en línea</span>' : `visto ${ago(m)}`; };
// La campanita se relee completa cada vez que alguien vuelve a la app: cada quien borra sus avisos de más de 14 días (una vez por sesión)
let avisosLimpios = false;
function limpiarAvisos() {
  if (avisosLimpios || !S.me) return; const lim = Date.now() - 14 * 864e5, viejos = (S.avisos || []).filter(a => a.at && tsMs(a.at) < lim);
  avisosLimpios = true; if (!viejos.length) return;
  const b = writeBatch(db); viejos.slice(0, 400).forEach(a => b.delete(D('avisos', a.id))); b.commit().catch(e => { console.error('limpiar avisos', e); });
}
function startListeners() {
  // Si se vuelven a abrir las escuchas (cambio de día), se sale del modo prueba para escuchar como la persona real
  if (S.prueba) { S.me = S.prueba.real; S.prueba = null; delete S.staff[PR_FAKE]; }
  stopListeners();
  const day = nowParts().day; S.listenDay = day;
  markVisto();
  // Última conexión: Gerencia la ve de todos; cada jefe, solo de la gente de su área
  // Gerencia: la última conexión de todos se escucha al abrir la pestaña de equipo (ver liveOn)
  if (isAdmin()) { S.visto = null; }
  else if (role() === 'jefe') { S.visto = {}; teamGente().forEach(p => S.unsub.push(onSnapshot(D('visto', p.id), s => { if (s.exists()) S.visto[p.id] = s.data(); else delete S.visto[p.id]; rerender(); }, () => { }))); }
  S.unsub.push(onSnapshot(query(C('posts'), orderBy('at', 'desc'), limit(25)), s => { S.posts = s.docs.map(d => ({ id: d.id, ...d.data() })); rerender(); handleDeep(); }));
  S.unsub.push(onSnapshot(query(C('avisos'), where('to', '==', S.me.id)), s => { S.avisos = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => tsMs(b.at) - tsMs(a.at)); rerender(); appBadge(); limpiarAvisos(); }, e => console.error('avisos', e)));
  S.unsub.push(onSnapshot(C('notes'), s => { S.notes = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); rerender(); }));
  S.unsub.push(onSnapshot(D('days', day), s => { S.today = s.exists() ? s.data() : {}; if (!s.metadata.fromCache) healDay(); rerender(); }));
  // El directorio (nombres y fotos) ya se leyó al abrir la app (loadPublic): no se escucha en vivo para no releerlo
  // en cada celular cada vez que alguien cambia su foto. Los cambios se ven al volver a abrir la app.
  // Votación en vivo apagada tras los Rossa Awards (Alan, 19 dic 2026). Para volver a usarla: quitar el comentario.
  // vvListen();
  S.unsub.push(onSnapshot(D('arena', 'actual'), s => { S.arena = s.exists() ? s.data() : null; rerender(); }, () => { S.arena = null; }));
  const yday = addDays(day, -1);
  S.unsub.push(onSnapshot(query(C('marks'), where('sid', '==', S.me.id), where('day', 'in', [yday, day])), { includeMetadataChanges: true }, s => {
    // Marcas que siguen solo en el celular (aún no llegan al sistema): se avisa en Inicio para que revise su internet
    S.myPend = s.docs.some(d => d.metadata.hasPendingWrites);
    const all = s.docs.map(d => d.data()).sort((a, b) => tsMs(a.at) - tsMs(b.at));
    S.myMarks = all.filter(m => m.day === day); S.myMarksY = all.filter(m => m.day === yday);
    const cola = salidaDeAyer(S.myMarks); if (cola.length) { S.myMarks = S.myMarks.filter(m => !cola.includes(m)); S.myMarksY = [...S.myMarksY, ...cola]; }
    if (!s.metadata.fromCache) { S.myMarksOk = true; healDay(); } rerender();
  }));
  // Marcas de todos: Gerencia, fundadores, Sistemas y la jefa de Ventas; los demás jefes, solo las de su área
  const liveQ = !canSeeLive() ? null : (role() !== 'jefe' || isJefeVentas()) ? query(C('marks'), where('day', 'in', [yday, day]))
    : (ids => ids.length ? query(C('marks'), where('sid', 'in', ids), where('day', 'in', [yday, day])) : null)(teamGente().map(p => p.id).slice(0, 30));
  // Se escucha solo cuando la persona abre la pestaña de equipo (ver liveOn): Inicio no las necesita y son ~180 lecturas cada vez
  S.liveMarks = []; S.liveQ = liveQ; S.liveOn = false;
  // Visitas a tiendas (quien visita, Gerencia y fundadores): las de los últimos 7 días
  S.visitas = []; S.visOk = false;
  S.visSub = false;
  const visListen = () => { if (S.visSub || !canVerVisitas()) return; S.visSub = true; S.unsub.push(onSnapshot(query(C('visitas'), where('day', '>=', addDays(day, -7))), s => { S.visitas = s.docs.map(d => ({ id: d.id, ...d.data() })); S.visOk = true; rerender(); }, e => console.error('visitas', e))); };
  visListen();
  // Personas que Gerencia autoriza a registrar visitas aunque su puesto no lo traiga (meta/visitantes)
  S.unsub.push(onSnapshot(D('meta', 'visitantes'), s => { S.visAcc = s.exists() ? s.data() : { sids: [] }; visListen(); rerender(); }, () => { S.visAcc = { sids: [] }; }));
  const from = addDays(day, -(VENTANA + 5));
  loadHist();
  S.unsub.push(onSnapshot(query(C('cambios'), where('rest', '>=', from)), s => { S.cambios = s.docs.map(d => ({ id: d.id, ...d.data() })); conMot(); rerender(); }));
  // Motivos (privados): Gerencia escucha los de la ventana; los demás piden solo los que les toca ver (sin índices nuevos)
  S.mots = {}; S.motPedidos = new Set();
  if (isAdmin()) S.unsub.push(onSnapshot(query(C('cambiosMot'), where('rest', '>=', from)), s => { s.docs.forEach(d => { S.mots[d.id] = d.data().mot; }); conMot(); rerender(); }, e => console.error('motivos', e)));
  // Cambios de horario (asignación por la jefa de Ventas, aprobación de Gerencia)
  if (canAsig()) S.unsub.push(onSnapshot(query(C('hcambios'), orderBy('en', 'desc'), limit(30)), s => { S.hcam = s.docs.map(d => ({ id: d.id, ...d.data() })); rerender(); }, e => console.error('hcambios', e)));
  // Novedades que ya vio esta persona
  S.novVistas = null;
  S.bienvSeen = null;
  getDoc(D('privado', S.me.id)).then(d => { S.novVistas = (d.exists() && d.data().nov) || {}; S.bienvSeen = (d.exists() && d.data().bienv) || ''; render(); }).catch(() => { S.novVistas = {}; render(); });
  // Salidas que marcó Gerencia o un jefe por alguien que olvidó marcarla
  if (!isSup()) S.unsub.push(onSnapshot(query(C('salidasGer'), where('sid', '==', S.me.id)), s => { S.salGer = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.day + a.hm).localeCompare(b.day + b.hm)); checkSalGer(); rerender(); }, e => console.error('salidasGer', e)));
  if (canSal()) {
    S.pendDays = {};
    for (let i = 1; i <= SAL_DIAS; i++) { const dd = addDays(day, -i); S.unsub.push(onSnapshot(D('days', dd), s => { S.pendDays[dd] = s.exists() ? s.data() : {}; rerender(); }, () => { })); }
    // Gerencia, Sistemas y la jefa de Ventas ven todas las salidas dadas; los demás jefes, solo las de su área (sin índice nuevo: se filtra por fecha aquí)
    const desde7 = addDays(day, -7), todas = isAdmin() || role() === 'sistemas' || isJefeVentas(), ids = todas ? [] : teamGente().map(p => p.id).slice(0, 30);
    const salQ = todas ? query(C('salidasGer'), where('day', '>=', desde7)) : ids.length ? query(C('salidasGer'), where('sid', 'in', ids)) : null;
    S.salDadas = [];
    if (salQ) S.unsub.push(onSnapshot(salQ, s => { s = { docs: s.docs.filter(d => (d.data().day || '') >= desde7) }; S.salDadas = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => tsMs(b.at) - tsMs(a.at)); rerender(); }, e => console.error('salidasGer', e)));
  }
  // Solicitudes de horas extra: Gerencia ve todas las recientes; cada quien las suyas
  S.extras = [];
  S.unsub.push(onSnapshot(isAdmin() ? query(C('extras'), where('dia', '>=', addDays(day, -14))) : query(C('extras'), where('sid', '==', S.me.id)), s => { S.extras = s.docs.map(d => ({ id: d.id, ...d.data() })); rerender(); }, e => console.error('extras', e)));
  // Solicitudes de PIN nuevo (Gerencia y Sistemas las autorizan)
  S.pinReqs = [];
  if (canUsers()) S.unsub.push(onSnapshot(query(C('pinReq'), where('estado', '==', 'pendiente')), s => { S.pinReqs = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => tsMs(a.at) - tsMs(b.at)); rerender(); }, e => console.error('pinReq', e)));
  // Quién maneja la planilla (para mostrar la pestaña solo a esas personas)
  S.unsub.push(onSnapshot(D('meta', 'planillaAcceso'), s => { S.plAcc = s.exists() ? s.data() : { sids: [] }; rerender(); }, () => { S.plAcc = { sids: [] }; }));
  if (isAdmin()) S.unsub.push(onSnapshot(D('meta', 'calendario'), s => { S.gcal = s.exists() ? s.data() : {}; rerender(); }, () => { S.gcal = null; }));
}
// Historial de llegadas para las rachas (una sola lectura al entrar; hoy llega en vivo)
async function loadHist() {
  try {
    // Los días ya cerrados se guardan en el celular: al abrir la app solo se leen los últimos 3 días
    const hoy = nowParts().day, from = addDays(hoy, -VENTANA), K = 'rp_hist_v2';
    let cache = {}; try { cache = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { cache = {}; }
    const viejos = Object.fromEntries(Object.entries(cache.d || {}).filter(([d]) => d >= from && d < addDays(hoy, -2)));
    const desde = cache.v === 1 && cache.desde && cache.desde <= from ? addDays(hoy, -2) : from;
    const s = await getDocs(query(C('days'), where(documentId(), '>=', desde)));
    S.hist = { ...viejos, ...Object.fromEntries(s.docs.map(d => [d.id, (d.data() || {}).arr || {}])) };
    S.histStart = Object.keys(S.hist).sort()[0] || hoy;
    try { localStorage.setItem(K, JSON.stringify({ v: 1, desde: cache.v === 1 && cache.desde ? (cache.desde < from ? from : cache.desde) : from, d: S.hist })); } catch (e) { }
    RK = null; rerender(); setTimeout(checkBadges, 300);
  } catch (e) { console.error(e); }
}
/* ---- Rachas (se recalculan una vez por cada redibujo) ---- */
let RK = null;
const rkey = () => `${S.histStart}|${nowParts().day}|${JSON.stringify((S.today || {}).arr || {})}|${S.cambios.length}|${Object.keys(S.staff).length}|${S.posts.length}`;
const dayCreated = p => p.createdAt && p.createdAt.toDate ? new Date(p.createdAt.toDate().getTime() - 6 * 3600e3).toISOString().slice(0, 10) : '';
const inRacha = p => !!p && p.active !== false && !isSup(p) && !!horP(p) && fixedIn(horP(p));
function rachas() {
  if (!S.hist) return null;
  const k = rkey(); if (RK && RK.k === k) return RK;
  const today = nowParts().day, arrOf = d => d === today ? ((S.today || {}).arr || {}) : (S.hist[d] || {});
  const per = {};
  Object.values(S.staff).filter(inRacha).forEach(p => {
    const h = horP(p), cd = dayCreated(p);
    per[p.id] = streak({ sid: p.id, today, start: [cd, S.histStart, INICIO_OFICIAL].sort().pop(), arrOf, expected: d => worksOn(p, h, d, S.cambios), iniOf: d => (horDe(p, d) || {}).ini, flexOnlyIfCame: !!h.flex });
  });
  const stores = {};
  Object.keys(S.stores).forEach(id => { const rs = Object.values(S.staff).filter(p => p.store === id && per[p.id]).map(p => per[p.id]); if (rs.length) stores[id] = { ...storeStreak(rs, today), n: rs.length }; });
  RK = { k, per, stores }; return RK;
}
const myRacha = () => { const r = rachas(); return r && r.per[S.me.id]; };
function badgesFor(sid) {
  const r = rachas(), p = S.staff[sid]; if (!p) return new Set();
  const e = r ? earned(r.per[sid], { recos: S.posts.filter(x => x.kind === 'reco' && x.to === sid).length, storeBest: ((r.stores || {})[p.store] || {}).best || 0 }) : new Set();
  Object.keys((S.notes[sid] || {}).ins || {}).forEach(x => e.add(x));
  return e;
}
// Guarda las insignias nuevas de la persona y se las celebra
async function checkBadges() {
  if (!S.me || isSup() || !S.hist || S.sheet) return;
  const have = (S.notes[S.me.id] || {}).ins || {}, now = badgesFor(S.me.id), nue = [...now].filter(x => !have[x] && !(S._insSent || {})[x]);
  if (!nue.length) return;
  S._insSent = { ...(S._insSent || {}), ...Object.fromEntries(nue.map(x => [x, 1])) };
  const day = nowParts().day;
  try { await setDoc(D('notes', S.me.id), { ins: Object.fromEntries(nue.map(x => [x, day])) }, { merge: true }); } catch (e) { console.error(e); return; }
  S.sheet = { kind: 'insignia', keys: nue }; render();
}
const fireDots = days => days.slice(-7).map(x => { const wd = DIAS_C[new Date(x.d + 'T12:00:00').getDay()][0]; const ic = { ok: '🔥', com: '🛡️', late: '✕', miss: '✕', off: '·', pend: '' }[x.s]; return `<div class="rd ${x.s}"><i>${ic}</i><span>${wd}</span></div>`; }).join('');
// Inicio limpio: la racha es una franja corta pegada a la tarjeta de jornada; el detalle (semana, comodines, ranking) vive en Perfil
function rachaStrip() {
  if (isSup() || !inRacha(S.me)) return '';
  const r = rachas(); if (!r) return `<button class="hstrip" data-tab="perfil"><span>🔥 <b>…</b> Calculando tu racha…</span></button>`;
  const m = r.per[S.me.id], sr = r.stores[S.me.store];
  return `<button class="hstrip" data-tab="perfil"><span class="hsf ${m.cur ? 'on' : ''}">🔥 <b>${m.cur}</b> ${m.cur ? (m.cur === 1 ? 'día de racha' : 'días de racha') : 'Empieza tu racha hoy'}</span><span class="hsx">🛡️ ${m.left}</span>${sr && sr.cur ? `<span class="hsx">🏪 ${esc(storeN(S.me.store))} 🔥${sr.cur}</span>` : ''}<i>›</i></button>`;
}
// Solo cuando hay algo que hacer: racha en peligro o racha apagada
function rachaAvisos() {
  if (isSup() || !inRacha(S.me)) return '';
  const m = myRacha(); return m ? rachaPeligro(m) + compromisoCard(m) : '';
}
// Detalle de la racha para Perfil (antes estaba en Inicio)
function rachaDetalle() {
  if (isSup() || !inRacha(S.me)) return '';
  const r = rachas(); if (!r) return '';
  const m = r.per[S.me.id], sr = r.stores[S.me.store];
  const top = Object.entries(r.stores).filter(([, x]) => x.cur > 0).sort((a, b) => b[1].cur - a[1].cur).slice(0, 6);
  return `<div class="h3">Mi racha</div><div class="rcard" style="margin:0!important;cursor:default"><div class="rfire ${m.cur ? 'on' : ''}">🔥<b>${m.cur}</b></div><div class="rtx"><b>${m.cur ? `${m.cur} ${m.cur === 1 ? 'día' : 'días'} de racha` : 'Empieza tu racha hoy'}</b>
    <small>🛡️ ${m.left} ${m.left === 1 ? 'comodín' : 'comodines'} este mes · cubren hasta ${COMODIN_MAX} min</small><div class="rweek">${fireDots(m.days)}</div></div></div>
    ${sr ? `<div class="rstore" style="margin:8px 0 0!important">🏪 <b>${esc(storeN(S.me.store))}</b> · ${sr.cur ? `🔥 ${sr.cur} ${sr.cur === 1 ? 'día' : 'días'} con todo el equipo a tiempo` : 'el equipo empieza su racha hoy'}</div>` : ''}
    ${top.length ? `<div class="rtop" style="margin:8px 0 0!important">${top.map(([id, x], i) => `<span class="${id === S.me.store ? 'me' : ''}">${['🥇', '🥈', '🥉'][i] || '🔥'} ${esc(storeN(id))} <b>${x.cur}</b></span>`).join('')}</div>` : ''}`;
}
/* ---- Racha en peligro: le toca entrar pronto y todavía no marca ---- */
function rachaPeligro(m) {
  if (!m || m.cur < 1 || ((S.today || {}).arr || {})[S.me.id]) return '';
  const day = nowParts().day, h = horDe(S.me, day); if (!h || h.flex || !worksOn(S.me, horP(S.me), day, S.cambios)) return '';
  const now = nowParts().min, i = toMin(h.ini), tol = h.tol || 5; if (now < i - 30 || now >= i + tol) return '';
  const f = i - now;
  return `<button class="rpel" data-tab="marcar"><span>⏳</span><div><b>¡Tu racha de ${m.cur} ${m.cur === 1 ? 'día' : 'días'} está en peligro!</b><small>${f > 0 ? `Faltan ${f} min para tu entrada (${h.ini}).` : `Tu entrada es a las ${h.ini}: todavía estás a tiempo.`} Marca al llegar.</small></div></button>`;
}
/* ---- "Me comprometo": quien perdió su racha se compromete en público a llegar puntual ---- */
// Próximo día que le toca trabajar (hoy si todavía no llega)
function proxDia() {
  const day = nowParts().day, hor = horP(S.me);
  if (!((S.today || {}).arr || {})[S.me.id] && worksOn(S.me, hor, day, S.cambios) && nowParts().min < toMin((horDe(S.me, day) || {}).ini || '00:00')) return day;
  for (let k = 1; k <= 7; k++) { const d = addDays(day, k); if (worksOn(S.me, hor, d, S.cambios)) return d; }
  return addDays(day, 1);
}
const cuandoTx = (d, hoy = nowParts().day) => d === hoy ? 'hoy' : d === addDays(hoy, 1) ? 'mañana' : `el ${niceDate(d)}`;
const miCompromiso = () => S.posts.find(x => x.kind === 'compromiso' && x.by === S.me.id && x.para >= nowParts().day && x.res !== 'no');
function compromisoCard(m) {
  if (!m || m.cur > 0) return '';
  const real = m.days.filter(x => x.s !== 'off' && x.s !== 'pend'), last = real[real.length - 1];
  if (!last || !['late', 'miss'].includes(last.s) || last.d < addDays(nowParts().day, -3)) return '';
  const c = miCompromiso();
  if (c) return `<div class="rcomp on"><span>💪</span><div><b>Te comprometiste a llegar puntual ${cuandoTx(c.para)}</b><small>${Object.keys(c.likedBy || {}).length ? `${Object.keys(c.likedBy).length} ${Object.keys(c.likedBy).length === 1 ? 'persona te dio' : 'personas te dieron'} ánimo 🔥` : 'Tu equipo ya lo puede ver en Novedades'}</small></div></div>`;
  const d = proxDia();
  return `<div class="rcomp"><span>💔</span><div><b>Tu racha se apagó</b><small>¡Vuelve a encenderla! Comprométete y Rosita te celebra cuando cumplas.</small></div><button class="rbtn" data-comp="${d}" ${S.busy ? 'disabled' : ''}>💪 Me comprometo a llegar puntual ${cuandoTx(d)}</button></div>`;
}
async function comprometerme(para) {
  if (S.busy || miCompromiso()) return;
  S.busy = true; render();
  try {
    await addDoc(C('posts'), { kind: 'compromiso', by: S.me.id, para, tx: `Me comprometo a llegar puntual ${cuandoTx(para)} 💪`, abierto: true, at: serverTimestamp(), likedBy: {} });
    S.busy = false; render(); toast('💪 ¡Compromiso publicado! Tu equipo te va a dar ánimo');
  } catch (e) { console.error(e); S.busy = false; render(); toast('No se pudo publicar. Revisa tu internet.'); }
}
/* ---- Arena D'La Rossa (lo manda el puente de la Arena cada 30 min; sin quetzales) ---- */
const ARENA_URL = 'https://arenadlarossa.netlify.app/';
const sup0 = () => isSup();
const sameN = (a, b) => { a = norm(a).trim(); b = norm(b).trim(); return !!a && !!b && (a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ')); };
const arenaTienda = sid => { const A = S.arena; if (!A) return null; const n = storeN(sid); return (A.tiendas || []).find(t => sameN(t.n, n)) || null; };
function arenaYo() {
  const A = S.arena, u = S.me; if (!A || !u) return null;
  const L = A.liga || [], full = L.filter(x => sameN(x.n, u.n)); if (full.length === 1) return full[0];
  const f = L.filter(x => norm(first(x.n)) === norm(first(u.n)) && (!x.t || sameN(x.t, storeN(u.store)))); return f.length === 1 ? f[0] : null;
}
function arenaCard() {
  const A = S.arena; if (!A || A.mes !== nowParts().day.slice(0, 7)) return '';
  const u = S.me, sup = isSup(), t = sup ? null : arenaTienda(u.store), yo = sup ? null : arenaYo(), L = A.liga || [];
  const sell = ['asesora', 'encargada'].includes(u.role);
  const bar = c => `<div class="abar"><i style="width:${Math.min(100, c / 1.2)}%"></i><b style="left:${95 / 1.2}%"></b><b style="left:${100 / 1.2}%"></b></div>`;
  let h = `<div class="acard"><div class="ahead"><span>🏆 Arena · ${esc(A.mesNombre || '')}</span><a href="${ARENA_URL}" target="_blank" rel="noopener">Abrir Arena ›</a></div>`;
  if (sup && A.global != null) h += `<div class="arow"><b>Toda la empresa</b><span>${A.global}%</span></div>${bar(A.global)}`;
  if (t && t.c != null) h += `<div class="arow"><b>${esc(storeN(u.store))} · Desafío</b><span>${t.c}% · #${t.o}</span></div>${bar(t.c)}<small>${t.c >= 120 ? '🚀 ¡Superaron la meta!' : t.c >= 100 ? '🎯 ¡Meta cumplida!' : t.c >= 95 ? '🔥 ¡Ya van en 95%! Falta poco para el 100%' : `Faltan ${Math.ceil(95 - t.c)} puntos para el 95%`}</small>`;
  if (sell && L.length) {
    if (yo) { const up = L[yo.o - 2]; h += `<div class="aliga">⭐ <b>Vas #${yo.o} en la Liga</b> · ${yo.p} pts${up ? ` · te faltan ${Math.max(1, up.p - yo.p + 1)} pts para el #${yo.o - 1} 🚀` : ' · ¡vas en primer lugar! 👑'}</div>`; }
    else h += `<div class="aliga">⭐ Todavía no sumas puntos en la Liga este mes. ¡Tu primera venta cuenta!</div>`;
  }
  if (L.length) h += `<div class="atop">${L.slice(0, 3).map((x, i) => `<span>${['🥇', '🥈', '🥉'][i]} ${esc(first(x.n))}${x.t ? ` <small>${esc(x.t)}</small>` : ''} <b>${x.p}</b></span>`).join('')}</div>`;
  if (sup) { const ts = (A.tiendas || []).filter(x => x.c != null).slice(0, 3); if (ts.length) h += `<div class="atop">${ts.map((x, i) => `<span>${['🥇', '🥈', '🥉'][i]} ${esc(x.n)} <b>${x.c}%</b></span>`).join('')}</div>`; }
  return h + `<div class="aago">Actualizado ${A.en ? ago(A.en) : ''}</div></div>`;
}
function viewRachas() {
  const r = rachas(); if (!r) return '<div class="empty">Calculando…</div>';
  const ppl = Object.values(S.staff).filter(p => r.per[p.id]).sort((a, b) => r.per[b.id].cur - r.per[a.id].cur || r.per[b.id].best - r.per[a.id].best);
  const st = Object.entries(r.stores).sort((a, b) => b[1].cur - a[1].cur || b[1].best - a[1].best);
  return `<div class="note" style="margin:0 0 12px">La racha cuenta los días seguidos en que la persona llega a tiempo. Cada quien tiene <b>${COMODINES_MES} comodines al mes</b> que cubren una tardanza de hasta ${COMODIN_MAX} min. Descansos y permisos no la rompen. Gerencia, fundadores y horarios sin hora de entrada no cuentan.</div>
  <div class="h3" style="margin-top:0">Tiendas <span>todo el equipo a tiempo</span></div><div class="lcard">${st.map(([id, x], i) => `<div class="lrow"><div class="hic">${['🥇', '🥈', '🥉'][i] || '🏪'}</div><div style="flex:1"><b>${esc(storeN(id))}</b><small>${x.n} ${x.n === 1 ? 'persona' : 'personas'} · mejor: ${x.best}</small></div><span class="st ${x.cur ? 'y' : 'p'}">🔥 ${x.cur}</span></div>`).join('')}</div>
  <div class="h3">Personas</div><div class="lcard">${ppl.map(p => { const m = r.per[p.id], b = badgesFor(p.id); return `<div class="lrow">${av(dirP(p.id))}<div style="flex:1;min-width:0"><b>${esc(p.n)}</b><small>${esc(storeN(p.store))} · mejor: ${m.best} · 🛡️ ${m.left} · ${BADGES.filter(x => b.has(x[0])).map(x => x[1]).join('') || 'sin insignias'}</small></div><span class="st ${m.cur ? 'y' : 'p'}">🔥 ${m.cur}</span></div>`; }).join('')}</div>`;
}
function badgeGrid(sid) {
  const b = badgesFor(sid);
  return `<div class="h3">Insignias <span>${b.size} de ${BADGES.length}</span></div><div class="bgrid">${BADGES.map(([k, e, n, d]) => `<div class="bdg ${b.has(k) ? 'on' : ''}" title="${esc(d)}"><div>${e}</div><b>${n}</b><small>${d}</small></div>`).join('')}</div>`;
}
let rtimer = null;
function rerender() { if (S.phase !== 'app' || S.sheet) return; if (vidBusy()) { S._vidPend = true; return; } if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('plc')) { S._plPend = true; return; } if (salPend().length) return checkSalGer(); clearTimeout(rtimer); rtimer = setTimeout(render, 60); }

/* ================== VISTAS: INGRESO ================== */
const firma = (cls = '') => `<button class="firma ${cls}" data-about>de <img src="rosita.svg" alt=""> <img class="rlwm" src="wordmark.svg" alt="rosita labs"></button>`;
function viewSetup() {
  const sh = S.form || {};
  return `<div class="apphead"><div class="logo"><span class="rlmark"></span></div><div><div class="t">Rosita</div><div class="s">Configuración inicial</div></div></div>
  <div class="body" style="padding:20px">
    <h2 style="margin:0 0 6px;font-size:22px">Bienvenido 👋</h2>
    <p style="color:#65676b;margin:0 0 16px;font-size:14px;line-height:1.5">Vamos a crear la primera cuenta, la de Gerencia. Con ella vas a crear después a todo el personal, sus horarios y sus días de descanso.</p>
    <label class="lbl">Tu nombre completo</label><input id="su_n" class="fin" value="${esc(sh.n || 'Alan Anderson Sic Tzul')}">
    <label class="lbl">Cómo te verán en la app</label><input id="su_c" class="fin" value="${esc(sh.c || 'Alan')}">
    <label class="lbl">Puesto</label><input id="su_p" class="fin" value="${esc(sh.p || 'Gerente General')}">
    <label class="lbl">Crea tu PIN de 4 dígitos</label><input id="su_pin" class="fin pinin" inputmode="numeric" maxlength="4" type="password" placeholder="••••">
    <label class="lbl">Repite tu PIN</label><input id="su_pin2" class="fin pinin" inputmode="numeric" maxlength="4" type="password" placeholder="••••">
    ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}
    <button class="wide" data-setup ${S.busy ? 'disabled' : ''}>${S.busy ? 'Creando…' : 'Crear mi cuenta y empezar'}</button>
    <p class="rsmall" style="text-align:center;margin-top:10px">También se crean las 14 tiendas y 4 horarios de ejemplo, que puedes editar.</p>
  </div>${firmaFoot()}`;
}
const firmaFoot = () => `<div class="foot">${firma()}</div>`;
const ZONES = ['Todas', 'Oficina', 'Salcajá', 'Centros comerciales'];
const zoneOf = k => { const s = S.stores[k]; if (!s) return 'Oficina'; if (k === 'of' || k === 'ol') return 'Oficina'; return s.mall ? 'Centros comerciales' : 'Salcajá'; };
function viewLogin() {
  const sel = S.pick ? S.dir.find(x => x.id === S.pick) : null;
  let h = `<div class="apphead"><div class="logo"><span class="rlmark"></span></div><div><div class="t">Rosita</div><div class="s">${sel ? 'Ingresa tu PIN' : 'Toca tu foto para entrar'}</div></div></div><div class="body${sel ? '' : ' pickbody'}">`;
  if (sel && S.preq && S.preq.sid === sel.id && S.preq.view) h += pinReqView(sel);
  else if (sel) {
    h += `<div class="pinbox">${av(sel, 'big')}<div style="font-weight:700;font-size:17px;margin-top:8px">${esc(sel.n)}</div><div style="font-size:12.5px;color:#65676b">${esc(sel.puesto || '')} · ${esc(storeN(sel.store))}</div>
      <div class="dots" id="dots">${[0, 1, 2, 3].map(i => `<i class="${i < S.pinbuf.length ? 'f' : ''}"></i>`).join('')}</div>
      ${S.err ? `<div class="err" style="text-align:center">${esc(S.err)}</div>` : ''}
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '←', 0, '✕'].map(k => `<button data-k="${k}">${k}</button>`).join('')}</div>
      <button class="peek" data-forgot style="margin-top:12px">¿Olvidaste tu PIN?</button>
      <button class="peek" data-notme style="margin-top:6px">No soy ${esc(first(sel.n))}</button></div>`;
  } else {
    const rec = recent().map(id => S.dir.find(x => x.id === id && x.active !== false)).filter(Boolean);
    if (rec.length) h += `<div class="h3" style="margin-top:0">En este celular</div><div class="recent">${rec.map(p => `<button data-pick="${p.id}">${av(p)}<span>${esc(first(p.n))}</span></button>`).join('')}</div>`;
    if (S.dir.length > 8) h += `<div class="whohead"><div class="search">${ico('search')}<input id="whoq" placeholder="Busca tu nombre" autocomplete="off" value="${esc(S.q)}"></div>
      <div class="zones">${ZONES.map(z => `<button data-zone="${z}" class="${S.zone === z ? 'on' : ''}">${z}</button>`).join('')}</div></div>`;
    h += `<div class="who" id="wholist">`;
    const stores = Object.values(S.stores).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    for (const st of stores) {
      const ppl = S.dir.filter(p => p.store === st.id && p.active !== false).sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.n.localeCompare(b.n));
      if (!ppl.length) continue;
      h += `<div class="wg" data-z="${zoneOf(st.id)}" ${S.zone !== 'Todas' && zoneOf(st.id) !== S.zone ? 'hidden' : ''}><div class="gh">${esc(st.n)}<span>${esc(st.city || '')} · ${ppl.length}</span></div><div class="pgrid">`;
      for (const p of ppl) h += `<button class="pf r-${p.role}" data-pick="${p.id}" data-name="${esc(norm(p.n + ' ' + (p.puesto || '')))}"><div class="ring">${av(p)}</div><b>${esc(first(p.n))}</b><small>${esc((ROLES[p.role] || {}).l || '')}</small></button>`;
      h += `</div></div>`;
    }
    h += `</div><div class="empty" id="whonone" hidden style="text-align:center;padding:24px 0">No encontramos ese nombre.<br>Si acabas de entrar al equipo, pide tu usuario a Sistemas.</div>`;
  }
  return h + `</div>${firmaFoot()}`;
}
function filterWho() {
  const q = norm(S.q).trim(); let any = 0;
  document.querySelectorAll('#wholist .wg').forEach(g => {
    let n = 0; const zOk = q || S.zone === 'Todas' || g.dataset.z === S.zone;
    g.querySelectorAll('[data-name]').forEach(b => { const ok = zOk && (!q || b.dataset.name.includes(q)); b.hidden = !ok; if (ok) n++; });
    g.hidden = !n; any += n;
  });
  const e = $('#whonone'); if (e) e.hidden = !!any;
}
const loadView = () => `<div class="rload"><img class="hop" src="rosita.svg" alt="Cargando"><div class="shadow"></div><div class="txt">Cargando<span class="dots"></span></div></div>`;

/* ================== VISTAS: APP ================== */
function todayInfo(st) {
  const day = nowParts().day, hor = horDe(st, day);
  return { day, hor, works: worksOn(st, horP(st), day, S.cambios) };
}
const XT = ['extra', 'extrafin'];
// Almuerzo desactivado por ahora (solo entrada y salida). Para volver a activarlo: true
const LUNCH_ON = false;
// Horas extra abiertas de una lista de marcas (incluye las que empezaron ayer y siguen de noche)
function openExtra(marks) { const x = marks.filter(m => XT.includes(m.type)); const l = x[x.length - 1]; return l && l.type === 'extra' ? l : null; }
// Minutos extra terminados en el día (cada cierre guarda su duración, aunque haya empezado ayer)
const extraMin = (marks, day) => marks.filter(m => m.type === 'extrafin' && m.day === day).reduce((t, m) => t + (m.extraMin || 0), 0);
const hmin = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`;
/* Jornada que pasa de medianoche (12 dic 2026: Astrid marcó su salida a las 12:56 a. m. y la app la tomó como salida del día nuevo,
   así que en la mañana no la dejaba marcar entrada). Hasta las 6:00 a. m., si la jornada de ayer sigue abierta, la salida es de ayer. */
const MADRUGADA = 6 * 60;
// Salidas de hoy antes de cualquier entrada y antes de las 6:00 a. m.: son de la jornada de ayer (registros viejos)
// Si su marca aún no sale del celular, Gestión todavía no la ve: se le dice para que no crea que ya quedó
const pendTxt = () => S.myPend ? `<p style="color:var(--warn);font-weight:600">⏳ Tu marca aún no llega al sistema. Revisa tu internet y deja la app abierta un momento.</p>` : '';
function salidaDeAyer(marks) {
  const r = [];
  for (const m of marks) { if (m.type === 'entrada') break; if (m.type === 'salida' && !m.por && (m.min ?? 0) < MADRUGADA) r.push(m); }
  return r;
}
// Si son las primeras horas del día, hoy no hay marcas y la jornada de ayer quedó abierta: devuelve las marcas de ayer
function ayerAbierta() {
  if (nowParts().min >= MADRUGADA || S.myMarks.some(x => !XT.includes(x.type))) return null;
  const y = (S.myMarksY || []).filter(x => !XT.includes(x.type)), l = y[y.length - 1];
  return l && l.type !== 'salida' && y.some(x => x.type === 'entrada') ? y : null;
}
function myState() {
  if (openExtra([...(S.myMarksY || []), ...S.myMarks])) return 'extra';
  const m = ayerAbierta() || S.myMarks.filter(x => !XT.includes(x.type)); if (!m.length) return 'fuera';
  const last = m[m.length - 1].type;
  return last === 'salida' ? 'salio' : last === 'almuerzo' ? 'almuerzo' : last === 'permsal' ? 'permiso' : 'trabajando';
}
function heroCard() {
  const u = S.me, { day, hor, works } = todayInfo(u), np = nowParts(), st = myState(), jm = ayerAbierta() || S.myMarks;
  const hr = np.min < 720 ? 'Buen día' : np.min < 1080 ? 'Buenas tardes' : 'Buenas noches';
  if (isSup()) {
    const pend = S.cambios.filter(c => c.estado === 'pendiente' && canDecide(c)).length;
    // Gerencia no marca: una barra corta para que el muro quede a la vista
    return `<div class="supbar"><div class="sbt"><small>${hr}, ${esc(first(u.n))} 👋</small><b>Supervisión${pend ? ` · <em>${pend} por aprobar</em>` : ''}</b></div><button data-tab="equipo">${ico('users')} En vivo</button></div>`;
  }
  if (!hor) return `<div class="hero h-off"><small>${hr}, ${esc(first(u.n))}</small><h2>Sin horario asignado</h2><p>Pídele a Gerencia que te asigne un horario.</p></div>`;
  if (st === 'extra') {
    const o = openExtra([...(S.myMarksY || []), ...S.myMarks]), m = (o.day === day ? 0 : 1440) + np.min - o.min;
    return `<div class="hero h-lunch"><small>🌙 Horas extra</small><h2>${hmin(Math.max(0, m))}</h2><p>Empezaste a las ${o.hm}${o.day !== day ? ' (ayer)' : ''}</p><button class="hbtn" data-mark="extrafin" ${S.busy ? 'disabled' : ''}>${ico('out')} Terminar horas extra</button></div>`;
  }
  const xbtn = xtraBtn(hor, false);
  if (!works && st === 'fuera') {
    const r = restReason(u, hor, day, S.cambios);
    return `<div class="hero h-off"><small>${DIAS[new Date(day + 'T12:00:00').getDay()]}</small><h2>${r.k === 'permiso' ? 'Hoy tienes permiso 📝' : 'Hoy descansas 🌷'}</h2><p>${r.k === 'permiso' ? 'Tu permiso está aprobado. ¡Que te vaya bien!' : r.k === 'cambio' ? (r.c.tipo === 'turno' ? `Cambiaste turno con ${esc(first(dirP(r.c.sid === u.id ? r.c.con : r.c.sid).n || ''))}` : `Cambiaste tu descanso: trabajas el ${niceDate(r.c.work)}`) : r.k === 'descanso' ? 'Es tu día de descanso' : 'Hoy no tienes turno'}</p>${xbtn}</div>`;
  }
  const ini0 = toMin(hor.ini);
  if (st === 'fuera' && hor.flex) { const lt = np.min - toMin(hor.ini); return `<div class="hero h-in"><small>${hr}, ${esc(first(u.n))}</small><h2>${hor.temporal ? 'Marca tu entrada' : !hor.flexIni ? 'Horario flexible' : lt > (hor.tol || 5) ? `Vas ${lt} min tarde` : `Tu entrada es a las ${hor.ini}`}</h2><p>${hor.temporal ? 'Por ahora no tienes horario fijo: marca al llegar y al irte' : hor.flexIni ? 'Tu salida es libre' : 'Marca cuando empieces a trabajar'}</p>
      <button class="hbtn" data-mark="entrada" ${S.busy ? 'disabled' : ''}>${ico('in')} ${S.busy ? 'Verificando ubicación…' : hor.temporal ? 'Marcar entrada' : 'Empezar a trabajar'}</button></div>`; }
  if (st === 'fuera') {
    const late = np.min - ini0, free = ['jefe', 'admin', 'fundador', 'apoyo', 'sistemas'].includes(u.role);
    if (np.min >= toMin(hor.fin)) return `<div class="hero h-in"><small>${hr}, ${esc(first(u.n))}</small><h2>Tu jornada ya terminó</h2><p>Tu horario de hoy: ${hor.ini}–${hor.fin}</p>${needsExtraAut() ? xtraBtn(hor, false) : `<button class="hbtn" data-mark="entrada" ${S.busy ? 'disabled' : ''}>${ico('in')} Marcar</button>`}</div>`;
    return `<div class="hero h-in"><small>${hr}, ${esc(first(u.n))}</small><h2>${late > 120 ? 'No has marcado tu entrada' : late > (hor.tol || 5) ? `Vas ${late} min tarde` : `Tu entrada es a las ${hor.ini}`}</h2>${hor.medio ? `<p>☀️ Hoy trabajas medio día: ${hor.ini}–${hor.fin}</p>` : ''}${hor.perm ? `<p>📝 Hoy tienes permiso de ${hor.perm.desde} a ${hor.perm.hasta}</p>` : ''}
      <p>${ico('pin')} ${free ? 'Desde la oficina, una tienda u otro lugar' : esc(storeN(u.store))}</p>
      <button class="hbtn" data-mark="entrada" ${S.busy ? 'disabled' : ''}>${ico('in')} ${S.busy ? 'Verificando ubicación…' : 'Marcar entrada'}</button>${needsExtraAut() ? xtraBtn(hor, true) : ''}</div>`;
  }
  if (st === 'almuerzo') {
    const o = jm.filter(x => x.type === 'almuerzo').pop(), m = (o.day === day ? 0 : 1440) + np.min - o.min;
    return `<div class="hero h-lunch"><small>En almuerzo</small><h2>${m} de ${hor.lunch} min</h2><div class="hbar"><i style="width:${Math.min(100, m / hor.lunch * 100)}%"></i></div><button class="hbtn" data-mark="regreso" ${S.busy ? 'disabled' : ''}>${ico('back')} Regresé</button></div>`;
  }
  if (st === 'permiso') {
    const o = jm.filter(x => x.type === 'permsal').pop(), ph = hor.perm, rest = ph ? toMin(ph.hasta) - np.min : 0;
    return `<div class="hero h-lunch"><small>📝 Con permiso</small><h2>${!ph ? 'Fuera con permiso' : rest >= 0 ? `Regresas a las ${ph.hasta}` : `Tu regreso era a las ${ph.hasta}`}</h2><p>Saliste a las ${o.hm}</p><button class="hbtn" data-mark="permreg" ${S.busy ? 'disabled' : ''}>${ico('back')} ${S.busy ? 'Verificando ubicación…' : 'Ya regresé'}</button></div>`;
  }
  if (st === 'salio') return `<div class="hero h-done hmini"><h2>Jornada terminada 🌙</h2><p>¡Gracias por tu día, ${esc(first(u.n))}! Hasta mañana${extraMin(S.myMarks, day) ? ` · Extra hoy: ${hmin(extraMin(S.myMarks, day))}` : ''}</p>${xbtn}</div>`;
  if (jm !== S.myMarks) { const e = jm.find(x => x.type === 'entrada');
    return `<div class="hero h-work"><small><i class="dotok"></i>En turno</small><h2>Trabajando</h2><p>Entraste ayer a las ${e.hm} · tu salida cuenta para la jornada de ayer</p><div class="hrow">${salBtn()}</div></div>`; }
  const e = S.myMarks.find(x => x.type === 'entrada'), lunchOk = LUNCH_ON && hor.lunch > 0 && !S.myMarks.some(x => x.type === 'almuerzo');
  const permOk = hor.permT === 'medio' && !S.myMarks.some(x => x.type === 'permsal');
  return `<div class="hero h-work"><small><i class="dotok"></i>En turno</small><h2>Trabajando</h2>${pendTxt()}<p>Entraste ${e.hm}${hor.temporal ? ' · marca tu salida al irte' : hor.flex ? `${hor.flexIni && !e.late ? ' · a tiempo ✓' : ''} · salida libre` : `${e.late ? '' : ' · a tiempo ✓'} · sales a las ${hor.fin}${hor.medio ? ' (medio día)' : hor.permT === 'sale' ? ' (permiso)' : ''}`}</p>${permOk ? `<p>📝 Tienes permiso de ${hor.perm.desde} a ${hor.perm.hasta}</p>` : ''}
    ${permOk ? `<button class="hbtn" data-mark="permsal" style="margin-bottom:8px">📝 Salir con permiso</button>` : ''}<div class="hrow">${lunchOk ? `<button class="hbtn2" data-mark="almuerzo">${ico('lunch')} Almuerzo</button>` : ''}${salBtn()}</div>${xtraBtn(hor, true)}</div>`;
}
/* Evitar salidas por error: quien toca dos veces "Marcar entrada" terminaba marcando su salida, porque el botón de salida aparece en el mismo lugar.
   1) Durante SAL_BLOQ minutos después de la entrada el botón de salida queda bloqueado.
   2) Si la salida es antes de su hora (o muy pronto en horario sin hora fija) se pide confirmar. */
const SAL_BLOQ = 10;
function salBloq() {
  const np = nowParts(), e = S.myMarks.filter(x => x.type === 'entrada' && x.day === np.day).pop();
  return e ? Math.max(0, SAL_BLOQ - (np.min - e.min)) : 0;
}
function salBtn() {
  const f = salBloq();
  return f > 0 ? `<button class="hbtn2" data-salbloq disabled style="opacity:.55">🔒 Salida disponible en ${f} min</button>` : `<button class="hbtn2" data-mark="salida">${ico('out')} Marcar salida</button>`;
}
// ¿Esta salida es antes de tiempo? Devuelve el texto del aviso o null
function salTemprana(hor) {
  const np = nowParts(), e = S.myMarks.filter(x => x.type === 'entrada' && x.day === np.day).pop();
  if (!hor || !e) return null;
  if (!hor.flex && hor.fin && np.min < toMin(hor.fin)) { const f = toMin(hor.fin) - np.min; return `Tu salida es a las <b>${hm12(hor.fin)}</b> y todavía faltan <b>${f >= 60 ? hmin(f) : f + ' min'}</b>.`; }
  if (hor.temporal && np.min - e.min < 240) return `Entraste a las <b>${hm12(e.hm)}</b>, hace apenas <b>${hmin(np.min - e.min)}</b>.`;
  return null;
}
// Reacciones a notas: notes/{sid}.rx = { persona: emoji }
// Emojis de reacción como imagen (Fluent 3D de Microsoft, licencia MIT):
// así se ven iguales en iPhone, Android y PC
const EMO = { '❤️': 'corazon', '👏': 'aplausos', '😂': 'risa', '😮': 'asombro', '🔥': 'fuego', '🙏': 'gracias' };
const emo = (e, c = '') => EMO[e] ? `<img class="emo ${c}" src="emoji/${EMO[e]}.png" alt="${e}" draggable="false">` : e;
// Se cargan de una vez para que la barra de reacciones salga sin esperar
setTimeout(() => Object.values(EMO).forEach(n => { new Image().src = `emoji/${n}.png`; }), 1500);
function noteRxBadge(n) { const v = Object.values(n.rx || {}); if (!v.length) return ''; const c = {}; v.forEach(e => c[e] = (c[e] || 0) + 1); return `<i class="nrxb">${Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => emo(x[0])).join('')}${v.length > 1 ? v.length : ''}</i>`; }
const noteRxList = n => Object.entries(n.rx || {}).map(([sid, e]) => { const p = dirP(sid); return p.n ? `<div class="nrxrow">${av(p)}<b>${esc(p.n)}</b><span>${emo(e)}</span></div>` : ''; }).join('');
function notesRow() {
  const u = S.me, now = Date.now(), alive = n => n && n.tx && n.at && now - tsMs(n.at) < 864e5, live = Object.entries(S.notes).filter(([, n]) => alive(n));
  const mine = alive(S.notes[u.id]) ? S.notes[u.id] : null;
  const others = live.filter(([sid]) => sid !== u.id && P(sid)).map(([sid]) => dirP(sid))
    .sort((a, b) => (b.store === u.store) - (a.store === u.store) || tsMs(S.notes[b.id].at) - tsMs(S.notes[a.id].at));
  const one = (p, me, n) => `<button class="inote ${me ? 'me' : ''} ${n ? '' : 'empty'}" data-note="${p.id}"><div class="nbub"><p>${n ? esc(n.tx) : 'Tu nota…'}${me && !n ? '<b>+</b>' : ''}</p>${n ? noteRxBadge(n) : ''}</div><i class="tail"></i>${av(p)}<span>${me ? 'Tu nota' : esc(first(p.n))}</span></button>`;
  return `<div class="notes">${one({ ...u, photo: S.me.photo }, true, mine)}${others.map(p => one(p, false, S.notes[p.id])).join('')}</div>`;
}
// Muro: una sola fila estilo historias con las notas del día y quién ya llegó (con su fueguito de racha)
// ---- Música en las notas ----
const musCard = (m, opts = {}) => m ? `<div class="mcard ${opts.big ? 'big' : ''}"><img src="${esc(m.art)}" alt="" loading="lazy"><div class="mct"><b>${esc(m.t)}</b><small>${esc(m.a)}</small></div><button class="mplay ${musSonando() && musActual() === m.p ? 'on' : ''}" data-mplay="${esc(opts.who || '')}" title="Escuchar">${musSonando() && musActual() === m.p ? '❚❚' : '▶'}</button>${opts.quit ? '<button class="mquit" data-mquit title="Quitar">✕</button>' : ''}</div>` : '';
const musCredit = m => { if (!m || !m.u) return ''; const dz = m.src === 'dz'; return `<div class="mcred"><a href="${esc(m.u)}" target="_blank" rel="noopener">Escuchar completa en ${dz ? 'Deezer' : 'Apple Music'} ↗</a><span>Vista previa cortesía de ${dz ? 'Deezer' : 'Apple Music'}</span></div>`; };
let MUS_T = null;
// Elegir qué parte de la canción suena (dentro de los 30 s de vista previa)
const mmss = x => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
const musParteTx = s => `Suena de ${mmss(s)} a ${mmss(s + MUS_LARGO)}`;
const musParte = m => { const s = +m.s || 0; return `<div class="mseg"><div class="msegh"><b>✂️ Elige la parte</b><small id="m_st">${musParteTx(s)}</small></div><input type="range" id="m_s" min="0" max="${MUS_MAX}" step="1" value="${s}" style="--v:${s / MUS_MAX * 100}%"></div>`; };
function musRefresh() { if (S.sheet && ["nota", "vernota"].includes(S.sheet.kind)) { const el = $("#mbox"); if (el && !$("#m_q")) el.innerHTML = musBox(); } }
function musBox() {
  const sh = S.sheet; if (!sh) return '';
  if (sh.kind === 'vernota') { const n = S.notes[sh.id] || {}; return n.mus ? musCard(n.mus, { big: true, who: sh.id }) + musCredit(n.mus) : ''; }
  if (sh.mus) return musCard(sh.mus, { quit: true, who: 'yo' }) + musParte(sh.mus);
  if (!sh.msearch && sh.kind !== 'nota') return '<button class="madd" data-mbuscar>🎵 Agregar música</button>';
  return `<input id="m_q" type="search" name="rt-cancion" class="fin" placeholder="Busca una canción o cantante" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" data-1p-ignore value="${esc(sh.mq || '')}"><div id="mres" class="mres">${musRes()}</div>`;
}
const musRes = () => { const sh = S.sheet; if (!sh || (!sh.msearch && sh.kind !== 'nota')) return ''; if (sh.merr) return `<div class="sub" style="margin:8px 2px">No se pudo buscar. Revisa tu internet.<br><small style="opacity:.6">${esc(musFallo)}</small></div>`; if (sh.mbusy) return '<div class="sub" style="margin:8px 2px">Buscando…</div>';
  return (sh.mlist || []).map((m, i) => `<button class="mrow" data-mpick="${i}"><img src="${esc(m.art)}" alt="" loading="lazy"><span><b>${esc(m.t)}</b><small>${esc(m.a)}</small></span><i>＋</i></button>`).join('') || (sh.mq && sh.mq.length > 1 ? '<div class="sub" style="margin:8px 2px">Sin resultados</div>' : ''); };
function musBuscar(q) {
  const sh = S.sheet; sh.mq = q; clearTimeout(MUS_T);
  MUS_T = setTimeout(async () => { sh.mbusy = true; sh.merr = false; const r0 = $('#mres'); if (r0) r0.innerHTML = musRes();
    try { sh.mlist = await buscarMusica(q); } catch (e) { sh.merr = true; } sh.mbusy = false; if (S.sheet === sh) { const r = $('#mres'); if (r) r.innerHTML = musRes(); } }, 400);
}
// ---- "Tu nota" al estilo de Instagram: burbuja grande sobre tu foto y botones redondos abajo ----
const NTOOLS = [
  ['mus', 'Música', '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>'],
  ['emo', 'Emojis', '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M8 14.5s1.5 2 4 2 4-2 4-2"/><path d="M9 9.5h.01M15 9.5h.01" stroke-width="3"/></svg>'],
];
// La canción va dentro de la burbuja, arriba del texto (como en Instagram)
const notaMusLine = m => m ? `<span class="nbmus"><i class="eq"><b></b><b></b><b></b></i> <strong>${esc(m.t)}</strong> · ${esc(m.a)}</span>` : '';
function notaPanel() {
  const sh = S.sheet || {};
  if (sh.tool === 'mus') return `<div id="mbox" class="mbox">${musBox()}</div>`;
  if (sh.tool === 'emo') return `<div class="ideas nemos">${NEMO.map(e => `<button type="button" data-nemo="${e}">${e}</button>`).join('')}</div>`;
  return '<div class="sub nhint">Agrega una canción o un emoji a tu nota</div>';
}
const notaRefresh = () => { const c = $('#nbm'); if (c) c.innerHTML = notaMusLine((S.sheet || {}).mus); };
// La burbuja crece con lo que escribes, sin espacio vacío
const notaAlto = t => { if (!t) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
function trayRow() {
  const u = S.me, now = Date.now(), day = nowParts().day, arr = (S.today || {}).arr || {}, sup = isSup();
  const alive = n => n && n.tx && n.at && now - tsMs(n.at) < 864e5, mine = alive(S.notes[u.id]) ? S.notes[u.id] : null;
  const gente = Object.values(S.staff).filter(p => p.active !== false && !isSup(p) && p.id !== u.id && (sup || p.store === u.store) && expected(p, day, arr));
  const conNota = Object.keys(S.notes).filter(sid => sid !== u.id && P(sid) && alive(S.notes[sid]));
  const vino = Object.keys(arr).filter(sid => sid !== u.id && P(sid) && (sup || arr[sid].st === u.store || (P(sid) || {}).store === u.store));
  const ids = [...new Set([...conNota, ...vino, ...gente.map(p => p.id)])];
  const sc = p => (alive(S.notes[p.id]) ? 2 : 0) + (arr[p.id] ? 1 : 0);
  const ord = ids.map(dirP).sort((a, b) => sc(b) - sc(a) || ((arr[b.id] || {}).t || '').localeCompare((arr[a.id] || {}).t || ''));
  const total = new Set([...gente.map(p => p.id), ...vino]).size, llegaron = vino.length;
  const one = (p, me, n) => { const f = fuegoDe(p.id), lleg = me || arr[p.id];
    return `<button class="ti ${lleg ? 'in' : 'off'} ${n ? 'hn' : ''}" data-${n || me ? 'note' : 'story'}="${p.id}">${n ? `<div class="tbub">${n.mus ? `<span class="tmus"><i class="eq"><b></b><b></b><b></b></i>${esc(n.mus.t)}</span>` : ''}<span class="tbt">${esc(n.tx)}</span>${noteRxBadge(n)}</div>` : me ? '<div class="tbub add"><span class="tbt">Tu nota…</span></div>' : ''}<div class="ring">${av(p)}${me && !n ? '<b class="tadd">+</b>' : ''}${f ? `<i class="tfz">🔥${f}</i>` : ''}</div><span>${me ? 'Tú' : esc(first(p.n))}</span></button>`; };
  return `<div class="tray"><div class="trh">☀️ <b>${sup ? "D'La Rossa" : esc(storeN(u.store))} hoy</b><span>${llegaron ? `${llegaron} de ${total} ya llegaron` : 'Todavía no llega nadie'}</span></div>
    <div class="trs">${one({ ...u, photo: S.me.photo }, true, mine)}${ord.map(p => one(p, false, alive(S.notes[p.id]) ? S.notes[p.id] : null)).join('')}</div></div>`;
}
function tiendaHoy() {
  const u = S.me, day = nowParts().day, arr = (S.today || {}).arr || {};
  if (isSup()) return supCard();
  const team = Object.values(S.staff).filter(p => p.active !== false && !isSup(p) && p.store === u.store && expected(p, day, arr));
  if (!team.find(p => p.id === u.id) && myState() !== 'fuera') team.unshift(u);
  const ok = team.filter(p => arr[p.id]);
  return `<div class="sec"><div class="sech"><b>${esc(storeN(u.store))} hoy</b><span>${ok.length} de ${team.length} ya llegaron</span></div>
    <div class="stories">${team.map(p => `<button class="story ${arr[p.id] ? '' : 'off'}" data-story="${p.id}"><div class="ring">${av(dirP(p.id))}</div><span>${p.id === u.id ? 'Tú' : esc(first(p.n))}</span></button>`).join('') || '<div class="empty">Nadie programado hoy.</div>'}</div></div>`;
}
function supCard() {
  const day = nowParts().day, arr = (S.today || {}).arr || {};
  const exp = Object.values(S.staff).filter(p => p.active !== false && !isSup(p) && expected(p, day, arr));
  const ok = exp.filter(p => arr[p.id]);
  return `<div class="sec"><div class="sech"><b>D'La Rossa hoy</b><span>${ok.length} de ${exp.length} ya llegaron</span></div>
    ${(() => { const r = rachas(); if (!r) return ''; const top = Object.entries(r.stores).filter(([, x]) => x.cur > 0).sort((a, b) => b[1].cur - a[1].cur).slice(0, 6); return top.length ? `<div class="rtop" style="margin:0 14px 8px">${top.map(([id, x], i) => `<span>${['🥇', '🥈', '🥉'][i] || '🔥'} ${esc(storeN(id))} <b>${x.cur}</b></span>`).join('')}</div>` : ''; })()}
    <div class="stories">${ok.slice(0, 12).map(p => `<button class="story" data-story="${p.id}"><div class="ring">${av(dirP(p.id))}</div><span>${esc(first(p.n))}</span></button>`).join('') || '<div class="empty">Todavía no llega nadie.</div>'}</div></div>`;
}
const bioOf = sid => (S.notes[sid] || {}).bio || '';
const dirP = sid => { const s = S.staff[sid] || {}, d = S.dir.find(x => x.id === sid) || {}; return { ...s, ...d, id: sid, n: s.n || d.n }; };
// Reacciones: likedBy guarda { persona: emoji } (los "me gusta" viejos, guardados como true, cuentan como ❤️)
const rxOf = v => v === true ? '❤️' : v;
function rxSummary(it) {
  const cnt = {}; Object.values(it.likedBy || {}).forEach(v => { const e = rxOf(v); cnt[e] = (cnt[e] || 0) + 1; });
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
  return { n: Object.values(cnt).reduce((a, b) => a + b, 0), top };
}

/* ================== RED SOCIAL: menciones, comentarios, visto por, campanita, perfiles, avisos ================== */
// Cómo se escribe a alguien al mencionarlo: nombre y primer apellido (ej. @Astrid Pérez)
const handle = sid => (dirP(sid).n || '').split(' ').filter(Boolean).slice(0, 2).join(' ');
const snip = (s, n = 70) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
// Texto con las @menciones resaltadas; al tocarlas se abre el perfil
function richTx(tx, men) {
  let h = nl(tx || '');
  const ids = [...new Set(men || [])].filter(sid => handle(sid)).sort((a, b) => handle(b).length - handle(a).length), keys = [];
  ids.forEach((sid, i) => { const lb = esc('@' + handle(sid)); if (h.includes(lb)) { h = h.split(lb).join(`\u0001${i}\u0001`); keys[i] = `<button class="men" data-prof="${sid}">${lb}</button>`; } });
  return h.replace(/\u0001(\d+)\u0001/g, (_, i) => keys[i] || '');
}
// Personas mencionadas en un texto (solo las que siguen activas)
const mentionsIn = tx => Object.values(S.staff).filter(p => p.active !== false && handle(p.id) && (tx || '').includes('@' + handle(p.id))).map(p => p.id);
// Sugerencias al escribir "@"
function menQuery(el) { const v = el.value.slice(0, el.selectionStart ?? el.value.length), m = v.match(/(^|\s)@([^\s@]{0,20})$/); return m ? { q: m[2], at: v.length - m[2].length - 1 } : null; }
function menSuggest(el) {
  const box = el.parentElement && el.parentElement.querySelector('.mensug'); if (!box) return;
  const m = menQuery(el); if (!m) { box.innerHTML = ''; S._men = null; return; }
  const q = norm(m.q), list = Object.values(S.staff).filter(p => p.active !== false && p.id !== S.me.id && (!q || norm(p.n).split(' ').some(w => w.startsWith(q))))
    .sort((a, b) => (b.store === S.me.store) - (a.store === S.me.store) || a.n.localeCompare(b.n)).slice(0, 6);
  S._men = { el, at: m.at, len: m.q.length + 1 };
  box.innerHTML = list.map(p => `<button type="button" data-menpick="${p.id}">${av(dirP(p.id))}<b>${esc(handle(p.id))}</b><small>${esc(isSup(p) ? (p.puesto || '') : storeN(p.store))}</small></button>`).join('');
}
const menBox = (inner, cls = '') => `<div class="mwrap ${cls}"><div class="mensug"></div>${inner}</div>`;

// ---- Avisos (campanita): cada quien recibe los suyos en /avisos ----
const PRI = { mention: 4, reco: 4, comment: 3, reply: 2, rx: 1 };
async function avisar(list) {
  const by = {};
  list.forEach(a => { const p = S.staff[a.to]; if (!p || a.to === S.me.id || p.active === false) return; if (!by[a.to] || PRI[a.type] > PRI[by[a.to].type]) by[a.to] = a; });
  const xs = Object.values(by); if (!xs.length) return;
  const b = writeBatch(db);
  xs.forEach(a => b.set(doc(C('avisos')), { to: a.to, from: S.me.id, type: a.type, post: a.post || null, c: !!a.c, tx: snip(a.tx, 120), at: serverTimestamp(), read: false, sent: a.type === 'rx' }));
  try { await b.commit(); } catch (e) { console.error('avisos', e); }
}
const BELL_KEY = () => 'rp_bell_' + S.me.id;
const bellAt = () => { try { return +localStorage.getItem(BELL_KEY()) || 0; } catch (e) { return 0; } };
const setBell = ms => { try { localStorage.setItem(BELL_KEY(), String(ms)); } catch (e) { } };
// ¿Esta persona puede ver esta publicación? (los anuncios de una tienda solo los ve esa tienda)
const canSeePost = it => !(it.kind === 'anuncio' && it.aud && it.aud !== 'all' && it.aud !== S.me.store && !isMgr() && it.by !== S.me.id);
function bellItems() {
  const u = S.me, cut = Date.now() - 4 * 864e5;
  const a = (S.avisos || []).map(x => ({ k: 'a', id: x.id, at: tsMs(x.at), from: x.from, type: x.type, post: x.post, c: x.c, tx: x.tx, unread: !x.read }));
  const conAviso = new Set((S.avisos || []).map(x => x.post));
  const p = S.posts.filter(it => it.by !== u.id && tsMs(it.at) > cut && canSeePost(it) && !conAviso.has(it.id))
    .map(it => ({ k: 'p', id: 'p_' + it.id, at: tsMs(it.at), from: it.by, type: 'post', post: it.id, it }));
  return [...a, ...p].sort((x, y) => y.at - x.at).slice(0, 60);
}
const bellCount = () => { if (!S.me) return 0; const b = bellAt(); return bellItems().filter(x => x.at > b && (x.k === 'p' || x.unread)).length; };
function appBadge() { try { const n = bellCount(); if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) { } }
const BIC = { puesto: '🏷️', hpide: '🕐', haut: '🕐', hesp: '⭐', tpide: '🔄', tjefa: '🔄', taut: '🔄', pinpide: '🔑', comment: '💬', reply: '💬', mention: '@', reco: '👏', post: '📣', salida: '⏰' };
function bellLine(x) {
  const nm = `<b>${x.from === 'rosita' ? 'Rosita' : esc(dirP(x.from).n || 'Alguien')}</b>`;
  if (x.k === 'p') {
    const it = x.it, w = it.kind === 'anuncio' ? 'publicó un anuncio' : it.kind === 'foto' ? 'compartió una foto' : it.kind === 'texto' ? 'publicó' : it.kind === 'reco' ? `reconoció a ${esc(first(dirP(it.to).n))} 👏` : it.kind === 'compromiso' ? 'se comprometió a llegar puntual 💪'
      : it.kind2 === 'rachas' ? 'publicó el reporte de rachas 🔥' : it.kind2 === 'cumplio' ? `celebra a ${esc(first(dirP(it.who).n))}: ¡cumplió su compromiso! 🎉` : it.kind2 === 'noticiero' ? 'publicó Rosita Noticias 🎙️' : it.kind2 === 'tabla' ? 'publicó cómo va la Arena 🏆' : 'tiene noticias de última hora ⚡';
    const t = it.kind === 'auto' || it.kind === 'compromiso' ? '' : it.tx;
    return `${nm} ${w}${t ? `: “${esc(snip(t))}”` : ''}`;
  }
  if (x.type === 'rx') return `${nm} reaccionó ${esc(x.tx || '❤️')} a tu publicación`;
  const w = { puesto: 'te asignó un puesto nuevo 🏷️', comment: 'comentó tu publicación', reply: 'también comentó en una publicación que comentaste', mention: x.c ? 'te mencionó en un comentario' : 'te mencionó en una publicación', reco: 'te dio un reconocimiento 👏', salida: 'registró tu salida porque no la marcaste', xpide: 'pide autorización para horas extra 🌙', pinpide: 'olvidó su PIN y pide uno nuevo 🔑', xaut: x.c ? 'autorizó tus horas extra ✅' : 'respondió tu solicitud de horas extra', hpide: 'envió cambios de horario para aprobar 🕐', hesp: 'te asignó un día especial ⭐', tpide: 'te pide cambiar de turno 🔄', tjefa: 'aceptó un cambio de turno: falta tu aprobación 🔄', taut: x.c ? 'aceptó cambiar de turno contigo ✅' : 'no puede cambiar de turno contigo', haut: x.c ? 'aprobó tus cambios de horario ✅' : 'no aprobó tus cambios de horario' }[x.type] || '';
  return `${nm} ${w}${x.tx ? `: “${esc(snip(x.tx))}”` : ''}`;
}
function bellSheet(sh) {
  const xs = bellItems();
  const row = x => {
    const ic = x.k === 'p' ? ({ foto: '📷', reco: '👏', texto: '✍️', auto: '🎙️' }[x.it.kind] || '📣') : x.type === 'rx' ? (x.tx || '❤️') : BIC[x.type] || '🔔';
    const isNew = x.k === 'a' ? x.unread : x.at > sh.prev;
    return `<button class="bitem ${isNew ? 'new' : ''}" data-bopen="${x.id}"><span class="bav">${x.from === 'rosita' ? '<span class="logo"><span class="rlmark"></span></span>' : av(dirP(x.from))}<i>${ic}</i></span><span class="btx"><span>${bellLine(x)}</span><small>${ago(x.at)}</small></span>${isNew ? '<em></em>' : ''}</button>`;
  };
  return sheetWrap(`<div class="chead"><b>Notificaciones</b><button class="cx" data-close>✕</button></div>${pushCard(true)}
    ${xs.length ? `<div class="blist">${xs.map(row).join('')}</div>` : '<div class="cempty"><div>🔔</div><b>Todavía no tienes notificaciones</b><small>Aquí verás comentarios, menciones, reacciones y lo nuevo del equipo.</small></div>'}`, 'tall');
}
function openBell() { S.sheet = { kind: 'avisos', prev: bellAt() }; setBell(Date.now()); appBadge(); render(); }
async function bellOpen(id) {
  const x = bellItems().find(y => y.id === id); if (!x) return;
  if (x.k === 'a' && x.unread) { const a = (S.avisos || []).find(y => y.id === x.id); if (a) a.read = true; updateDoc(D('avisos', x.id), { read: true }).catch(() => { }); }
  if (x.type === 'salida') { S.sheet = { kind: 'salger' }; render(); return; }
  if (x.type === 'puesto') { const n = NOVEDADES.find(v => v.id === 'puesto-' + ptoOf(S.me)); if (n) S.sheet = { kind: 'novedad', id: n.id }; else { S.sheet = null; S.tab = 'perfil'; } render(); return; }
  if (x.type === 'xpide') { S.sheet = null; S.tab = 'equipo'; S.sub = 'aprobar'; render(); return; }
  if (['hesp', 'tpide', 'taut'].includes(x.type)) { S.sheet = null; S.tab = 'marcar'; render(); return; }
  if (x.type === 'tjefa') { S.sheet = null; S.tab = 'equipo'; S.sub = 'aprobar'; render(); return; }
  if (x.type === 'hpide' || x.type === 'haut') { S.sheet = null; S.tab = 'equipo'; S.sub = 'asig'; render(); return; }
  if (x.type === 'pinpide') { S.sheet = null; S.tab = 'equipo'; S.sub = 'aprobar'; render(); return; }
  if (x.type === 'xaut') { S.sheet = null; S.tab = 'inicio'; render(); return; }
  if (!x.post || !S.posts.find(p => p.id === x.post)) { S.sheet = null; render(); return toast('Esa publicación ya no está'); }
  if (['comment', 'reply'].includes(x.type) || (x.type === 'mention' && x.c)) return openComs(x.post);
  S.sheet = null; goPost(x.post);
}
// Lleva a una publicación en Novedades y la resalta
function goPost(id) {
  S.tab = 'inicio'; S.scope = 'todo'; S.sheet = null; render();
  setTimeout(() => { const el = document.querySelector(`article[data-post="${id}"]`); if (!el) return toast('Esa publicación ya no está en Novedades'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800); }, 60);
}

// ---- Comentarios: posts/{id}/comments ----
let comUnsub = null;
function openComs(id, focus) {
  if (comUnsub) { comUnsub(); comUnsub = null; }
  S.coms = null; S.sheet = { kind: 'coms', id }; render();
  comUnsub = onSnapshot(query(C('posts', id, 'comments'), orderBy('at')), s => { S.coms = s.docs.map(d => ({ id: d.id, ...d.data() })); paintComs(); }, e => { console.error(e); S.coms = []; paintComs(); });
  if (focus) setTimeout(() => { const i = $('#c_tx'); i && i.focus(); }, 120);
}
function comsHtml() {
  if (!S.coms) return '<div class="cempty"><div class="spin" style="margin:0 auto"></div></div>';
  if (!S.coms.length) return '<div class="cempty"><div>💬</div><b>Todavía no hay comentarios</b><small>Escribe el primero.</small></div>';
  return S.coms.map(c => {
    const p = dirP(c.by), mine = c.by === S.me.id;
    return `<div class="com"><button class="cav" data-prof="${c.by}">${av(p)}</button><div class="cb"><div class="cbub"><button class="cn" data-prof="${c.by}">${esc(p.n || '')}</button><p>${richTx(c.tx, c.men)}</p></div>
      <div class="cmeta"><span>${ago(tsMs(c.at))}</span>${mine ? '' : `<button data-creply="${c.by}">Responder</button>`}${mine || isAdmin() ? `<button data-cdel="${c.id}">Borrar</button>` : ''}</div></div></div>`;
  }).join('');
}
function paintComs() { const el = $('#comlist'); if (!el) return; el.innerHTML = comsHtml(); el.scrollTop = el.scrollHeight; }
function comsSheet(sh) {
  const it = S.posts.find(x => x.id === sh.id), p = it ? (it.by === 'rosita' ? { n: 'Rosita' } : dirP(it.by)) : {};
  const ctx = it ? (it.kind === 'auto' ? (it.title || it.tx || '') : it.kind === 'reco' ? `Reconocimiento a ${dirP(it.to).n}` : it.tx || '') : '';
  return `<div class="sheet-bg" data-bgclose><div class="sheet csheet"><div class="chead"><b>Comentarios</b><button class="cx" data-close>✕</button></div>
    ${it ? `<div class="cctx"><b>${esc(p.n || '')}</b> ${esc(snip(ctx, 90))}</div>` : ''}
    <div id="comlist" class="comlist">${comsHtml()}</div>
    <div class="cbar">${av(S.me)}${menBox(`<textarea id="c_tx" rows="1" maxlength="500" placeholder="Escribe un comentario…" data-men></textarea>`, 'cin')}<button class="csend" data-csend title="Enviar">${ico('send')}</button></div></div></div>`;
}
async function sendCom() {
  const sh = S.sheet, el = $('#c_tx'); if (!sh || !el) return;
  const tx = el.value.trim(); if (!tx) return el.focus();
  const it = S.posts.find(x => x.id === sh.id); if (!it) return toast('Esa publicación ya no está');
  const men = mentionsIn(tx), prev = [...new Set((S.coms || []).map(c => c.by))];
  el.value = ''; el.style.height = ''; const box = el.parentElement.querySelector('.mensug'); if (box) box.innerHTML = '';
  const b = writeBatch(db);
  b.set(doc(C('posts', sh.id, 'comments')), { by: S.me.id, tx, men, at: serverTimestamp() });
  b.update(D('posts', sh.id), { nc: increment(1), lastC: { by: S.me.id, tx: snip(tx, 140), men, at: Date.now() } });
  try { await b.commit(); } catch (e) { console.error(e); el.value = tx; return toast('No se pudo comentar. Revisa tu internet.'); }
  avisar([...men.map(to => ({ to, type: 'mention', post: sh.id, tx, c: true })), { to: it.by, type: 'comment', post: sh.id, tx }, ...prev.map(to => ({ to, type: 'reply', post: sh.id, tx }))]);
}
async function delCom(cid) {
  const id = S.sheet.id, rest = (S.coms || []).filter(c => c.id !== cid), last = rest[rest.length - 1];
  const b = writeBatch(db);
  b.delete(D('posts', id, 'comments', cid));
  b.update(D('posts', id), { nc: increment(-1), lastC: last ? { by: last.by, tx: snip(last.tx, 140), men: last.men || [], at: tsMs(last.at) } : deleteField() });
  try { await b.commit(); toast('Comentario borrado'); } catch (e) { console.error(e); toast('No se pudo borrar'); }
}

// ---- Visto por: posts/{id}.seen = { persona: hora } ----
let SEEN_IO = null; const seenSent = {};
// Dic 2026: Alan quitó el "Visto por" del muro; ya no se registran vistos (ahorra escrituras y lecturas)
const VISTO_POR = false;
function observeSeen() {
  if (!VISTO_POR) return;
  if (!('IntersectionObserver' in window) || !S.me || S.tab !== 'inicio') return;
  if (!SEEN_IO) SEEN_IO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { SEEN_IO.unobserve(e.target); const id = e.target.dataset.post; setTimeout(() => markSeen(id), 700); } }), { threshold: 0.5 });
  SEEN_IO.disconnect();
  document.querySelectorAll('article[data-post]').forEach(el => { const it = S.posts.find(x => x.id === el.dataset.post); if (it && it.by !== S.me.id && !yaVi(it) && !seenSent[it.id]) SEEN_IO.observe(el); });
}
// Desde dic 2026 el "visto" va aparte (posts/{id}/vistos/{persona}) para que cada vista no vuelva a mandar la publicación
// a todos los celulares abiertos (eso gastaba la cuota diaria de lecturas). Las publicaciones viejas conservan su mapa seen.
const VIS_KEY = () => 'rp_vis_' + (S.me ? S.me.id : '');
const visLocal = () => { try { return JSON.parse(localStorage.getItem(VIS_KEY()) || '{}'); } catch (e) { return {}; } };
const yaVi = it => !!((it.seen || {})[S.me.id] || visLocal()[it.id]);
async function markSeen(id) {
  const it = S.posts.find(x => x.id === id); if (!it || it.by === S.me.id || yaVi(it) || seenSent[id] || document.hidden) return;
  seenSent[id] = 1;
  try {
    await setDoc(D('posts', id, 'vistos', S.me.id), { at: Date.now() });
    const v = visLocal(); v[id] = 1; const ids = Object.keys(v); if (ids.length > 300) ids.slice(0, ids.length - 300).forEach(k => delete v[k]);
    try { localStorage.setItem(VIS_KEY(), JSON.stringify(v)); } catch (e) { }
    if (S.vcount && S.vcount[id] != null) S.vcount[id]++;
  } catch (e) { console.error(e); delete seenSent[id]; }
}
// Quién la vio: mapa viejo + los vistos nuevos (se leen solo al abrir la lista)
const vistosDe = it => ({ ...(it.seen || {}), ...((S.vistos || {})[it.id] || {}) });
async function cargarVistos(id) {
  try { const s = await getDocs(C('posts', id, 'vistos')); S.vistos = S.vistos || {}; S.vistos[id] = Object.fromEntries(s.docs.map(d => [d.id, d.data().at || 0])); rerender(); } catch (e) { console.error('vistos', e); }
}
// Cuántos la vieron: solo para quien la publicó y quienes dirigen; un conteo por publicación y por sesión
const verConteo = it => it.by === S.me.id || canLead();
function conteoVistos(it) {
  S.vcount = S.vcount || {}; S.vpide = S.vpide || {};
  const viejos = Object.keys(it.seen || {}).filter(sid => sid !== it.by).length;
  if (!verConteo(it)) return viejos;
  if (S.vcount[it.id] == null && !S.vpide[it.id]) {
    S.vpide[it.id] = 1;
    getCountFromServer(C('posts', it.id, 'vistos')).then(r => { S.vcount[it.id] = r.data().count; rerender(); }).catch(() => { });
  }
  return viejos + (S.vcount[it.id] || 0);
}
// Quiénes deberían ver una publicación (para "faltan por verlo")
const audienceOf = it => Object.values(S.staff).filter(p => p.active !== false && p.id !== it.by && (it.kind !== 'anuncio' || !it.aud || it.aud === 'all' || p.store === it.aud));
function seenSheet(sh) {
  const it = S.posts.find(x => x.id === sh.id); if (!it) return '';
  const vm = vistosDe(it), seen = Object.entries(vm).filter(([sid]) => P(sid) && sid !== it.by).sort((a, b) => b[1] - a[1]);
  const boss = it.by === S.me.id || isAdmin() || isMgr();
  const faltan = boss ? audienceOf(it).filter(p => !vm[p.id]).sort((a, b) => storeN(a.store).localeCompare(storeN(b.store))) : [];
  const row = (p, t) => `<button class="lrow vrow" data-prof="${p.id}">${av(dirP(p.id))}<div style="flex:1;min-width:0;text-align:left"><b>${esc(p.n)}</b><small>${esc(isSup(p) ? (p.puesto || '') : storeN(p.store))}</small></div>${t ? `<small class="vt">${ago(t)}</small>` : ''}</button>`;
  return sheetWrap(`<div class="chead"><b>👁️ Visto por ${seen.length}</b><button class="cx" data-close>✕</button></div>
    ${seen.length ? `<div class="lcard">${seen.map(([sid, t]) => row(dirP(sid), t)).join('')}</div>` : '<div class="cempty"><small>Todavía nadie la ha visto.</small></div>'}
    ${faltan.length ? `<div class="h3">Todavía no la ven <span>${faltan.length}</span></div><div class="lcard faltan">${faltan.map(p => row(p)).join('')}</div>` : boss && seen.length ? '<div class="note" style="margin-top:12px">✅ Ya la vio todo el equipo al que va dirigida.</div>' : ''}`, 'tall');
}

// ---- Perfil de cualquier persona ----
function profSheet(sh) {
  const sid = sh.id, p = dirP(sid), st = S.staff[sid] || {}, me = sid === S.me.id, r = rachas(), m = r && r.per[sid];
  const recos = S.posts.filter(x => x.kind === 'reco' && x.to === sid), mine = S.posts.filter(x => x.by === sid && x.kind !== 'auto');
  const cnt = {}; recos.forEach(x => cnt[x.cat] = (cnt[x.cat] || 0) + 1);
  const n = S.notes[sid], note = n && n.tx && Date.now() - tsMs(n.at) < 864e5 ? n.tx : '', arr = ((S.today || {}).arr || {})[sid];
  const canReco = !me && ['encargada', 'jefe', 'admin', 'fundador', 'sistemas'].includes(role()) && (role() !== 'encargada' || st.store === S.me.store);
  const thumbs = mine.slice(0, 12).map(x => `<button class="pthumb ${x.kind === 'foto' ? '' : 'tx tb' + ((x.bg || 1))}" data-gopost="${x.id}">${x.kind === 'foto' ? `<img src="${x.img}" alt="" loading="lazy">` : `<span>${esc(snip(x.kind === 'reco' ? '👏 ' + (x.tx || '') : x.vid ? '🎬 ' + (x.tx || 'Video') : x.tx || '', 50))}</span>`}</button>`).join('');
  return sheetWrap(`<div class="pfx"><button class="cx pfxx" data-close>✕</button>${sh.back ? '<button class="pback" data-pback>‹ Volver</button>' : ''}
    <div class="pcover"></div><div class="pfav">${av(p, 'xl')}${note ? `<div class="nbub pfnote"><p>${esc(note)}</p></div>` : ''}</div>
    <h3>${esc(p.n || '')}</h3><p class="pfsub">${esc(p.puesto || '')}${isSup(st) ? '' : ` · ${esc(storeN(st.store))}`}</p>
    ${bioOf(sid) ? `<div class="biov">“${esc(bioOf(sid))}”</div>` : ''}
    ${fichaHtml(sid)}
    ${me ? '' : comCard(sid)}
    ${!isSup(st) && st.horario ? `<div class="pchip ${arr ? 'on' : ''}">${arr ? `☀️ Hoy ya llegó${entDe(st.id, nowParts().day) ? ` a las ${esc(entDe(st.id, nowParts().day))}` : ''}` : '🌙 Hoy todavía no llega'}</div>` : ''}
    <div class="pstats">${m ? `<div><b>🔥 ${m.cur}</b><span>racha · mejor ${m.best}</span></div>` : ''}<div><b>${recos.length}</b><span>reconoci&shy;mientos</span></div><div><b>${mine.length}</b><span>publica&shy;ciones</span></div></div>
    ${canReco ? `<button class="wide" data-preco="${sid}">👏 Reconocer a ${esc(first(p.n))}</button>` : ''}
    ${me ? `<button class="wide ghost" data-tab="perfil">Editar mi perfil</button>` : ''}
    ${recos.length ? `<div class="h3">Reconocimientos</div><div class="hl">${Object.entries(cnt).map(([k, c]) => { const x = RCATS.find(y => y[0] === k) || RCATS[0]; return `<div><div class="hlc">${x[1]}${c > 1 ? `<i>${c}</i>` : ''}</div><span>${x[2]}</span></div>`; }).join('')}</div>` : ''}
    ${inRacha(st) ? badgeGrid(sid) : ''}
    ${thumbs ? `<div class="h3">Publicaciones</div><div class="pgridx">${thumbs}</div>` : ''}</div>`, 'tall');
}
function openProf(sid) {
  if (!sid || sid === 'rosita' || !P(sid)) return;
  const back = S.sheet && S.sheet.kind === 'coms' ? { kind: 'coms', id: S.sheet.id } : S.sheet && ['seen', 'avisos'].includes(S.sheet.kind) ? { ...S.sheet } : null;
  S.sheet = { kind: 'perfil', id: sid, back }; render(); loadFicha(sid);
}

// ---- Publicación de texto (con fondo de color opcional, como Facebook) ----
const TBG_N = 6, TBG_MAX = 130;
function textoSheet(sh) {
  const tx = sh.tx || '', big = sh.bg && tx.length <= TBG_MAX;
  return sheetWrap(`<h4>${sh.vmode ? '🎬 Compartir un video' : '✍️ Crear publicación'}</h4><div class="sub">La ve todo D'La Rossa · ${sh.vmode ? 'pega el enlace de un <b>TikTok</b> o un <b>reel de Instagram</b>' : 'escribe <b>@</b> para mencionar a alguien'}</div>
    <div class="tcomp">${av(S.me)}<div><b>${esc(S.me.n)}</b><small>🌎 Todo D'La Rossa</small></div></div>
    ${menBox(`<textarea id="t_tx" class="fin ttx ${big ? 'tbg tb' + sh.bg : ''}" rows="${big ? 4 : 5}" maxlength="1500" data-men placeholder="${sh.vmode ? 'Pega aquí el enlace del video y, si quieres, escribe algo' : `¿Qué hay de nuevo, ${esc(first(S.me.n))}?`}">${esc(tx)}</textarea>`)}
    <div id="tvid" class="tvid">${vidHint(sh)}</div>
    <div class="tbgs"><button data-tbg="0" class="${!sh.bg ? 'on' : ''}" title="Sin fondo">Aa</button>${Array.from({ length: TBG_N }, (_, i) => `<button data-tbg="${i + 1}" class="tb${i + 1} ${sh.bg === i + 1 ? 'on' : ''}"></button>`).join('')}<small id="tbgh">${sh.bg && tx.length > TBG_MAX ? 'El fondo de color es para textos cortos' : ''}</small></div>
    ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-tpub ${S.busy ? 'disabled' : ''}>${S.busy ? 'Publicando…' : 'Publicar'}</button><button class="wide ghost" data-close>Cancelar</button>`);
}
// Un enlace de TikTok o Instagram en el texto se guarda aparte (vid) y se quita del texto
const vidHint = sh => { const f = canVideo() && findVideo(sh.tx || ''); return f ? `🎬 Se verá el video de <b>${VID_NAME[f.v.p]}</b> en el muro. Tiene que ser público.` : sh.vmode ? 'Funciona con videos públicos de TikTok y reels o publicaciones de Instagram.' : ''; };
async function pubTexto() {
  const sh = S.sheet, raw = ($('#t_tx') || {}).value.trim(); sh.tx = raw;
  if (raw.length < 2) { sh.err = sh.vmode ? 'Pega el enlace del video' : 'Escribe algo para publicar'; return render(); }
  const f = canVideo() ? findVideo(raw) : null;
  if (sh.vmode && !f) { sh.err = 'No reconozco ese enlace. Cópialo con "Compartir → Copiar enlace" en TikTok o Instagram.'; return render(); }
  S.busy = true; render();
  const vid = f ? await resolveTikTok(f.v) : null, tx = f ? raw.replace(f.url, '').replace(/[ \t]+\n/g, '\n').trim() : raw;
  const men = mentionsIn(tx), bg = !vid && sh.bg && tx.length <= TBG_MAX ? sh.bg : 0;
  try {
    const ref = await addDoc(C('posts'), { kind: 'texto', by: S.me.id, tx, men, bg, ...(vid ? { vid } : {}), at: serverTimestamp(), likedBy: {} });
    S.busy = false; S.sheet = null; S.tab = 'inicio'; render(); toast('Publicado ✨');
    avisar(men.map(to => ({ to, type: 'mention', post: ref.id, tx })));
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo publicar'; render(); }
}
// ---- Videos de TikTok / Instagram en el muro: el reproductor oficial se carga solo al tocar ----
const VID_ON = new Set(); let VID_IO = null;
const vidFrame = (v, auto, solo) => `<iframe src="${esc(vidSrc(v, auto, solo))}" title="Video de ${VID_NAME[v.p]}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
const vidCover = (id, v) => `<button type="button" class="pvplay" data-vplay="${id}"><span class="pvlogo">${v.p === 'tt' ? '♪ TikTok' : '◎ Instagram'}</span><span class="pvbtn">▶</span><small>Toca para ver el video</small></button>`;
function vidBox(it) {
  const v = it.vid, u = vidUrl(v);
  if (!vidOk(v)) return u ? `<a class="pvlink" href="${esc(u)}" target="_blank" rel="noopener">🎬 Ver el video en ${VID_NAME[v.p] || 'la app'} ↗</a>` : '';
  const on = VID_ON.has(it.id);
  return `<div class="pvid ${v.p}${on ? ' on' : ''}" data-vbox="${it.id}">${on ? vidFrame(v, false) : vidCover(it.id, v)}</div>${u ? `<a class="pvopen" href="${esc(u)}" target="_blank" rel="noopener">Abrir en ${VID_NAME[v.p]} ↗</a>` : ''}`;
}
const vidEl = id => document.querySelector(`[data-vbox="${id}"]`);
const vidBusy = () => { for (const id of [...VID_ON]) if (!vidEl(id)) VID_ON.delete(id); return VID_ON.size > 0; };
function vidStop(id) {
  VID_ON.delete(id); const box = vidEl(id), it = S.posts.find(x => x.id === id);
  if (box && it) { box.classList.remove('on'); box.innerHTML = vidCover(id, it.vid); }
  if (!VID_ON.size && S._vidPend) { S._vidPend = false; S._keepScroll = true; rerender(); }
  setTimeout(vidAuto, 50);
}
function vidPlay(id, btn, solo) {
  const it = S.posts.find(x => x.id === id), box = btn.closest('.pvid'); if (!it || !box || !vidOk(it.vid)) return;
  [...VID_ON].filter(x => x !== id).forEach(vidStop); // uno a la vez
  VID_ON.add(id); box.classList.add('on'); box.innerHTML = vidFrame(it.vid, true, solo); vidWatch();
}
// Al bajar por el muro, el video que queda a la vista se carga y arranca solo (TikTok en silencio, como en las redes;
// Instagram no deja que su video arranque solo, pero queda cargado y basta un toque)
let VID_AUTO = null, VID_AUTO_T = null;
function vidAuto() {
  if (!('IntersectionObserver' in window) || S.tab !== 'inicio' || S.sheet) return;
  VID_AUTO = VID_AUTO || new IntersectionObserver(es => es.forEach(e => {
    const id = e.target.dataset.vbox; if (!e.isIntersecting) { if (VID_AUTO_T && VID_AUTO_T.id === id) { clearTimeout(VID_AUTO_T.t); VID_AUTO_T = null; } return; }
    if (VID_ON.has(id)) return; if (VID_AUTO_T) clearTimeout(VID_AUTO_T.t);
    VID_AUTO_T = { id, t: setTimeout(() => { VID_AUTO_T = null; const b = e.target.querySelector('[data-vplay]'); if (b && !S.sheet && e.target.isConnected) vidPlay(id, b, true); }, 450) };
  }), { threshold: 0.65 });
  VID_AUTO.disconnect(); document.querySelectorAll('.pvid[data-vbox]:not(.on)').forEach(el => VID_AUTO.observe(el));
}
// Al salir de la pantalla el video se detiene (vuelve la portada) y el muro se pone al día
function vidWatch() {
  if (!('IntersectionObserver' in window)) return;
  VID_IO = VID_IO || new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting && VID_ON.has(e.target.dataset.vbox)) vidStop(e.target.dataset.vbox); }), { threshold: 0 });
  VID_IO.disconnect(); vidBusy(); VID_ON.forEach(id => { const el = vidEl(id); if (el) VID_IO.observe(el); });
}
// Instagram avisa la altura de su reproductor; la usamos para que no quede cortado
window.addEventListener('message', e => {
  if (e.origin !== 'https://www.instagram.com') return;
  let j; try { j = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (er) { return; }
  const h = j && j.type === 'MEASURE' && +((j.details || {}).height); if (!h) return;
  document.querySelectorAll('.pvid.ig iframe').forEach(f => { if (f.contentWindow === e.source) f.style.height = Math.min(Math.max(h, 300), 1000) + 'px'; });
});
const composerBar = () => canPost() ? `<div class="composer">${av(S.me)}<button class="cpin" data-crear2="texto">¿Qué hay de nuevo, ${esc(first(S.me.n))}?</button><button class="cpic" data-crear2="foto" title="Foto">${ico('camera')}</button><button class="cpic cplus" data-crear title="Más: reconocer, anuncio, video">${ico('plus')}</button></div>` : '';

// ---- Avisos al celular (Firebase Cloud Messaging) ----
const PUSH_OK = () => !EMU && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const pushState = () => IOS && !STANDALONE() && !('PushManager' in window) ? 'ios' : !PUSH_OK() ? 'no' : Notification.permission;
let MSG = null;
async function pushToken(ask) {
  if (!PUSH_OK()) return false;
  try {
    if (!(await msgSupported())) return false;
    let perm = Notification.permission;
    if (perm === 'default' && ask) perm = await Notification.requestPermission();
    if (perm !== 'granted') return false;
    const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    MSG = MSG || getMessaging(app);
    const tk = await getToken(MSG, { serviceWorkerRegistration: reg });
    if (!tk) return false;
    const key = 'rp_tk_' + S.me.id, day = nowParts().day;
    let old = ''; try { old = localStorage.getItem(key) || ''; } catch (e) { }
    if (old !== tk + '|' + day) { await setDoc(D('privado', S.me.id), { tk: { [tk]: Date.now() }, n: S.me.n }, { merge: true }); try { localStorage.setItem(key, tk + '|' + day); } catch (e) { } }
    S._tk = tk; return true;
  } catch (e) { console.error('push', e); return false; }
}
async function pushForget() {
  try { const key = 'rp_tk_' + S.me.id, tk = S._tk || (localStorage.getItem(key) || '').split('|')[0]; if (tk) await updateDoc(D('privado', S.me.id), new FieldPath('tk', tk), deleteField()); localStorage.removeItem(key); } catch (e) { }
}
const pushLater = () => { try { return +localStorage.getItem('rp_pushno') > Date.now(); } catch (e) { return false; } };
function pushCard(inBell) {
  const s = pushState();
  if (s === 'granted' || s === 'no' || s === 'denied' && !inBell || (!inBell && pushLater())) return '';
  if (s === 'ios') return `<div class="pushc"><span>📲</span><div><b>Recibe los avisos en tu iPhone</b><small>Primero agrega Rosita a tu pantalla de inicio: toca <b>Compartir</b> ⬆️ y luego <b>Agregar a inicio</b>. Ábrela desde ahí y activa los avisos.</small></div>${inBell ? '' : '<button class="pcx" data-pushno>✕</button>'}</div>`;
  if (s === 'denied') return `<div class="pushc off"><span>🔕</span><div><b>Los avisos están bloqueados</b><small>Actívalos en los ajustes del navegador para este sitio.</small></div></div>`;
  return `<div class="pushc"><span>🔔</span><div><b>Activa los avisos</b><small>Entérate de comentarios, menciones y anuncios aunque la app esté cerrada.</small><button class="pbtn" data-pushon>Activar avisos</button></div>${inBell ? '' : '<button class="pcx" data-pushno>✕</button>'}</div>`;
}
// Abre lo que se tocó en un aviso (enlace ?p=publicación&c=1 o ?b=1)
function handleDeep() {
  const d = S.deep; if (!d || S.phase !== 'app') return;
  if (d.b) { S.deep = null; cleanUrl(); return openBell(); }
  if (d.v) { S.deep = null; cleanUrl(); return visDeep(d.v); }
  if (!d.p) { S.deep = null; return; }
  if (!S.posts.find(x => x.id === d.p)) { if (S.posts.length && (d.tries = (d.tries || 0) + 1) > 3) S.deep = null; return; }
  S.deep = null; cleanUrl(); d.c ? openComs(d.p) : goPost(d.p);
}
const cleanUrl = () => { try { history.replaceState(null, '', location.pathname); } catch (e) { } };

// Muro: fueguito de racha junto al nombre (solo desde 3 días, sin lecturas extra: sale de las rachas ya calculadas)
const fuegoDe = sid => { const r = S.hist ? rachas() : null, m = r && r.per[sid]; return m && m.cur >= 3 ? m.cur : 0; };
// "A Karla y 3 más les encanta" (primero alguien conocido; tú al final)
function likeTx(it, n, mine) {
  if (!n) return '';
  const ids = Object.keys(it.likedBy || {}).filter(id => id !== S.me.id), quien = ids.map(dirP).find(p => p.n);
  if (mine && n === 1) return '<b>Tú</b> reaccionaste';
  if (!quien) return `<b>${n}</b> ${n === 1 ? 'reacción' : 'reacciones'}`;
  const resto = n - 1;
  return `<b>${esc(first(quien.n))}</b>${resto ? ` y <b>${resto === 1 && mine ? 'tú' : resto + (resto === 1 ? ' persona más' : ' más')}</b>` : ''} ${resto ? 'reaccionaron' : 'reaccionó'}`;
}
function postCard(it) {
  const u = S.me, p = dirP(it.by), mine = rxOf((it.likedBy || {})[u.id]), { n, top } = rxSummary(it), open = S.rxOpen === it.id;
  const nc = Math.max(0, it.nc || 0), ns = VISTO_POR ? conteoVistos(it) : 0, lc = it.lastC;
  let body = '', badge = '';
  if (it.kind === 'anuncio') {
    badge = `<span class="rt ${it.aud && it.aud !== 'all' ? 'enc' : 'jef'}">📣 ${it.aud && it.aud !== 'all' ? esc(storeN(it.aud)) : 'Toda la empresa'}</span>`;
    body = `<div class="anun ${it.tx.length <= 120 ? 'big' : ''}"><div class="anic">📣</div><div class="antx">${richTx(it.tx, it.men)}</div><div class="anaud">${it.aud && it.aud !== 'all' ? 'Para ' + esc(storeN(it.aud)) : 'Para todo D\'La Rossa'}</div></div>`;
  }
  if (it.kind === 'reco') {
    const c = RCATS.find(x => x[0] === it.cat) || RCATS[0], t = dirP(it.to); badge = '<span class="rt reco">👏 Reconocimiento</span>';
    body = `<div class="pimg g-reco"><div class="rav">${av(t)}<span>${c[1]}</span></div><div class="rtt">reconoció a <b>${t.id === u.id ? 'ti' : esc(t.n)}</b></div><div class="rcat">${c[2]}</div><div class="rq">“${esc(it.tx)}”</div></div>`;
  }
  if (it.kind === 'auto' && it.kind2 === 'noticiero') {
    badge = '<span class="rt auto">Noticiero</span>';
    const ns = it.notas || [], lead = ns[0], yo = sup0() ? null : (it.liga || []).find(x => sameN(x.n, u.n)), mt = sup0() ? null : (it.tiendas || []).find(x => sameN(x.n, storeN(u.store)));
    const tuyo = [yo ? `⭐ Vas <b>#${yo.o}</b> en la Liga con ${yo.p} pts` : '', mt ? `🏪 ${esc(storeN(u.store))} va <b>#${mt.o}</b> con ${mt.c}%` : ''].filter(Boolean);
    body = `<div class="ptx pcap" style="padding-top:2px">${nl(it.tx || '')}</div><div class="news">
      <div class="nbar"><span class="live">● EN VIVO</span><b>ROSITA NOTICIAS</b><span class="nd">${it.ed === 'tarde' ? '🌇 Tarde · ' : ''}${esc((it.title || '').split('·').pop() || '')}</span></div>
      ${lead ? `<div class="nlead"><span>${esc(lead.e)}</span><h3>${esc(lead.h)}</h3><p>${esc(lead.s || '')}</p></div>` : ''}
      ${ns.slice(1).map(n => `<div class="nitem"><i>${esc(n.e)}</i><div><b>${esc(n.h)}</b><small>${esc(n.s || '')}</small></div></div>`).join('')}
      ${tuyo.length ? `<div class="ntuyo"><span>📍 Para ti</span>${tuyo.join('<br>')}</div>` : ''}
      <div class="ntick"><span>⏳ Quedan ${it.quedan} ${it.quedan === 1 ? 'día' : 'días'} para cerrar ${esc(it.mesNombre || 'el mes')}</span><a href="${ARENA_URL}" target="_blank" rel="noopener">Ver tabla completa ›</a></div></div>`;
  } else if (it.kind === 'auto' && it.kind2 === 'tabla') {
    badge = '<span class="rt auto">Arena</span>';
    const M = ['🥇', '🥈', '🥉'], yo = (it.liga || []).find(x => sameN(x.n, u.n)), myT = storeN(u.store), open = S.ligaOpen === it.id;
    const ts = (it.tiendas || []).map((x, i) => `<div class="trow ${!isSup() && sameN(x.n, myT) ? 'me' : ''}"><span class="tp">${M[i] || i + 1}</span><span class="tn">${esc(x.n)}</span><span class="tb"><i style="width:${Math.min(100, x.c / 1.2)}%"></i></span><b>${x.c}%</b></div>`).join('');
    const lg = (it.liga || []), lshow = open ? lg : lg.slice(0, 10);
    const ls = lshow.map(x => `<div class="trow ${yo && x.n === yo.n ? 'me' : ''}"><span class="tp">${M[x.o - 1] || x.o}</span><span class="tn">${esc(x.n)}${x.t ? `<small>${esc(x.t)}</small>` : ''}</span><b>${x.p} pts</b></div>`).join('');
    body = `<div class="ptx pcap" style="padding-top:2px">${nl(it.tx || '')}</div><div class="tabla"><div class="tt">${esc(it.title || '')}</div>
      ${ts ? `<div class="th">🏪 Desafío de Tiendas</div>${ts}` : ''}
      ${ls ? `<div class="th">⭐ Liga de Vendedoras</div>${ls}${lg.length > 10 ? `<button class="tmore" data-lmore="${it.id}">${open ? 'Ver menos' : `Ver toda la Liga (${lg.length})`}</button>` : ''}` : ''}
      ${yo && yo.o > 10 && !open ? `<div class="trow me"><span class="tp">${yo.o}</span><span class="tn">Tú</span><b>${yo.p} pts</b></div>` : ''}</div>`;
  } else if (it.kind === 'auto' && it.kind2 === 'rachas') {
    badge = '<span class="rt auto">Rachas</span>';
    const ns = it.notas || [], lead = ns[0], m = !isSup() && inRacha(S.me) ? myRacha() : null;
    body = `<div class="ptx pcap" style="padding-top:2px">${nl(it.tx || '')}</div><div class="news">
      <div class="nbar"><span class="live">🔥 RACHAS</span><b>ROSITA NOTICIAS</b><span class="nd">${esc((it.title || '').split('·').pop() || '')}</span></div>
      ${lead ? `<div class="nlead"><span>${esc(lead.e)}</span><h3>${esc(lead.h)}</h3><p>${esc(lead.s || '')}</p></div>` : ''}
      ${ns.slice(1).map(n => `<div class="nitem"><i>${esc(n.e)}</i><div><b>${esc(n.h)}</b><small>${esc(n.s || '')}</small></div></div>`).join('')}
      ${m ? `<div class="ntuyo"><span>📍 Para ti</span>${m.cur ? `🔥 Llevas <b>${m.cur} ${m.cur === 1 ? 'día' : 'días'}</b> de racha. ¡No la sueltes!` : '🔥 Hoy es un buen día para encender tu racha.'}</div>` : ''}</div>`;
  } else if (it.kind === 'auto' && it.kind2 === 'awards') {
    badge = '<span class="rt auto">🏆 Rossa Awards</span>';
    const ms = AWARDS_AT - Date.now(), voy = mine === '🔥', tienda = !isSup() && u.store && AWARDS_TIENDAS.some(n => sameN(n, storeN(u.store))) ? storeN(u.store) : '';
    body = `<div class="ptx pcap" style="padding-top:2px">${nl(it.tx || '')}</div><div class="awpost">
      <div class="awpk">D'La Rossa presenta</div><div class="awpt">Rossa <b>Awards</b> 2026</div>
      ${ms > 0 ? `<button class="awpcd" data-awards><small>Faltan</small><em data-awcd>${awardsFalta(ms)}</em><small>Toca para verlo en grande</small></button>` : `<div class="awpcd"><em>${Date.now() < AWARDS_FIN ? '¡En vivo ahora!' : '¡Gracias por venir!'}</em></div>`}
      <div class="awf"><span><b>Miércoles 16</b> · 6:15 p. m.</span><span>Tertulianos, Xela</span></div>
      ${tienda ? `<div class="awpst">🏪 <b>${esc(tienda)}</b> entra a la arena</div>` : ''}
      ${Date.now() < AWARDS_FIN ? `<button class="porras awpgo ${voy ? 'on' : ''}" data-rxe="🔥" data-rxp="${it.id}">${emo('🔥')} ${voy ? '¡Ahí estarás!' : '¡Ahí estaré!'}</button>` : ''}</div>`;
  } else if (it.kind === 'auto' && it.kind2 === 'cumplio') {
    badge = '<span class="rt reco">🎉 ¡Cumplió!</span>';
    const t = dirP(it.who);
    body = `<div class="pimg g-cumplio"><div class="rav">${av(t)}<span>🔥</span></div><div class="rtt"><b>${t.id === u.id ? '¡Tú' : esc(t.n)}</b> ${t.id === u.id ? 'cumpliste tu compromiso!' : 'cumplió su compromiso'}</div><div class="rcat">💪 Llegó puntual${it.t ? ` a las ${esc(it.t)}` : ''}</div><div class="rq">${t.id === u.id ? '¡Tu racha vuelve a encenderse! 🔥' : '¡Su racha vuelve a encenderse! Déjale tu reacción 👏'}</div></div>`;
  } else if (it.kind === 'auto') {
    const gan = /^arena-cierre/.test(it.id);
    badge = `<span class="rt auto">${gan ? 'Noticiero' : 'Última hora'}</span>`;
    body = `<div class="news"><div class="nbar"><span class="live">${gan ? '🏆 ESPECIAL' : '⚡ ÚLTIMA HORA'}</span><b>ROSITA NOTICIAS</b></div>
      <div class="nlead"><span>${esc(it.icon || '🏆')}</span><h3>${esc(it.title || '')}</h3>${it.tx ? `<p>${nl(it.tx)}</p>` : ''}</div></div>`;
  }
  if (it.kind === 'compromiso') {
    badge = '<span class="rt reco">💪 Compromiso</span>';
    const yo = it.by === u.id, hoy = nowParts().day;
    const est = it.res === 'ok' ? `✅ ¡Cumplió! Llegó a las ${esc(it.llego || '')}` : it.para >= hoy ? (yo ? 'Tu equipo te está echando porras 🔥' : 'Dale ánimo con una reacción 🔥') : '';
    body = `<div class="pimg g-comp"><div class="rav">${av(p)}<span>💪</span></div><div class="rtt"><b>${yo ? 'Te comprometiste' : `${esc(p.n)} se comprometió`}</b><br>a llegar puntual ${cuandoTx(it.para)}</div>${est && (yo || it.res === 'ok' || it.para < hoy) ? `<div class="rcat">${est}</div>` : ''}${!yo && it.res !== 'ok' && it.para >= hoy ? `<button class="porras ${mine === '🔥' ? 'on' : ''}" data-rxe="🔥" data-rxp="${it.id}">${emo('🔥')} ${mine === '🔥' ? 'Le echaste porras' : 'Échale porras'}</button>` : ''}</div>`;
  }
  if (it.kind === 'texto' && it.vid) { badge = `<span class="rt auto">🎬 ${VID_NAME[it.vid.p] || 'Video'}</span>`; body = (it.tx ? `<div class="ptx pcap tpost">${richTx(it.tx, it.men)}</div>` : '') + vidBox(it); }
  else if (it.kind === 'texto') body = it.bg && it.tx.length <= TBG_MAX ? `<div class="pimg fbstat tb${it.bg}"><div>${richTx(it.tx, it.men)}</div></div>` : `<div class="ptx pcap tpost">${richTx(it.tx, it.men)}</div>`;
  if (it.kind === 'foto') { badge = `<span class="rt auto">${esc(it.tag || '📷')}</span>`; body = `<div class="pfoto"><img src="${it.img}" alt="" loading="lazy"></div><div class="pcap" style="padding-top:8px"><b>${esc(first(p.n))}</b> ${nl(it.tx || '')}</div>`; }
  const sub = it.kind === 'foto' ? (it.store === 'fuera' ? `📍 ${esc(it.lugar || 'Otra actividad')}` : `${esc(storeN(it.store))} · ${esc((S.stores[it.store] || {}).city || '')}`) : `${esc(p.puesto || '')}`;
  const cuando = ago(tsMs(it.at)).replace(/^hace /, '');
  const fz = it.kind === 'auto' ? 0 : fuegoDe(it.by);
  const head = it.kind === 'auto' ? `<div class="logo"><span class="rlmark"></span></div><div class="pw"><b>Rosita <i class="vchk">✓</i></b><small>${it.src === 'arena' ? "Arena D'La Rossa" : 'Rosita Talento'} · ${cuando}</small></div>` : `<button class="phx" data-prof="${it.by}">${av(p, fz ? 'fz' : '')}<div class="pw"><b>${it.by === u.id ? 'Tú' : esc(p.n)}${fz ? `<i class="pfz">🔥${fz}</i>` : ''}</b><small>${sub ? sub + ' · ' : ''}${cuando}</small></div></button>`;
  const dtap = !it.vid && body ? ` data-dtap="${it.id}"` : '';
  return `<article class="post k-${it.kind2 || it.kind}" data-post="${it.id}"><div class="ph2">${head}${badge}${(it.by === u.id || isAdmin()) ? `<button class="pdots" data-pdel="${it.id}" title="Borrar">${ico('dots')}</button>` : ''}</div><div class="pbody"${dtap}>${body}</div>
  <div class="pact rxwrap igact">${open ? `<div class="rxbar">${RX.map(([e, l], i) => `<button data-rxe="${e}" data-rxp="${it.id}" data-l="${l}" style="--i:${i}" class="${mine === e ? 'on' : ''}" title="${l}">${emo(e)}</button>`).join('')}</div>` : ''}
    <button type="button" data-rx="${it.id}" class="rxbtn igb ${mine ? 'on' : ''}" title="Mantén presionado para más reacciones">${mine ? `<span class="rxe${S.rxPop === it.id ? ' pop' : ''}">${emo(mine)}</span>` : ico('heart')}</button><button type="button" data-com="${it.id}" data-cf="1" class="rxbtn igb cbtn" title="Comentar">${ico('comment')}${nc ? `<em>${nc}</em>` : ''}</button><span class="igsp"></span>${ns ? `<button class="igseen" data-seen="${it.id}">👁️ ${ns}</button>` : ''}</div>
  ${n || it.claps ? `<div class="iglk"><span class="rxsum">${top.map(x => emo(x)).join('')}</span> ${likeTx(it, n, mine)}${it.claps ? ` · ${emo('👏')} ${it.claps}` : ''}</div>` : ''}
  ${lc && nc ? `<button class="igcom" data-com="${it.id}">${nc > 1 ? `<span class="cmore">Ver los ${nc} comentarios</span>` : ''}<span class="cl"><b>${esc(lc.by === u.id ? 'Tú' : first(dirP(lc.by).n || ''))}</b> ${esc(lc.tx)}</span></button>` : ''}</article>`;
}
function llegadasCard() {
  const u = S.me, arr = (S.today || {}).arr || {};
  const ids = Object.keys(arr).filter(id => id !== u.id && (S.scope !== 'tienda' || arr[id].st === u.store));
  if (!ids.length) return '';
  const ppl = ids.map(dirP).reverse();
  return `<div class="post arrivals"><div class="stack">${ppl.slice(0, 5).map(p => av(p)).join('')}</div><div style="flex:1;min-width:0"><b>☀️ ${ppl.length === 1 ? `${esc(first(ppl[0].n))} ya llegó` : `${ppl.length} del equipo ya llegaron`}</b><small>${ppl.slice(0, 3).map(p => esc(first(p.n))).join(', ')}${ppl.length > 3 ? ' y ' + (ppl.length - 3) + ' más' : ''}</small></div></div>`;
}
function birthdayCards() {
  const np = nowParts(), md = np.day.slice(5);
  return Object.values(S.staff).filter(p => p.active !== false && p.cumple === md).map(p => `<article class="post k-cumple"><div class="ph2"><div class="logo"><span class="rlmark"></span></div><div class="pw"><b>Rosita <i class="vchk">✓</i></b><small>Cumpleaños del día</small></div><span class="rt reco">🎂 Cumpleaños</span></div>
    <div class="pbody"><div class="pimg g-cumple"><div class="rav">${av(dirP(p.id))}<span>🎂</span></div><div class="rtt">Hoy cumple años <b>${esc(p.n)}</b></div><div class="rcat">${esc(storeN(p.store))}</div><div class="rq">🎉 ¡Escríbele un saludo!</div></div></div></article>`).join('');
}
function practicaCard() {
  if (!S.me || !practica() || localStorage.getItem('rp_prac_x') === inicioTx()) return '';
  return `<div class="pracchip">🧪 <span><b>De práctica</b> hasta el domingo · no cuenta todavía</span><button class="x" data-pracx aria-label="Cerrar">✕</button></div>`;
}
// Rossa Awards 2026: franja con cuenta regresiva en Inicio (miércoles 16 dic, 6:15 p. m. Guatemala)
const AWARDS_TIENDAS = ['Regalo', 'Bendición', 'Fe', 'Amor', 'Gracia', 'Bondad', 'Misericordia', 'Fidelidad', 'Utz Ulew', 'Los Altos', 'Metroplaza', 'Pradera']; // las 12 que compiten
const AWARDS_AT = Date.UTC(2026, 11, 17, 0, 15), AWARDS_FIN = AWARDS_AT + 6 * 3600e3;
function awardsFalta(ms, largo) {
  const t = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(t / 86400), h = Math.floor(t % 86400 / 3600), m = Math.floor(t % 3600 / 60), s = t % 60, p = n => String(n).padStart(2, '0');
  if (largo) return [[d, 'días'], [h, 'horas'], [m, 'min'], [s, 'seg']];
  return (d ? d + 'd ' : '') + p(h) + ':' + p(m) + ':' + p(s);
}
function awardsChip() {
  const now = Date.now();
  if (!S.me || now >= AWARDS_FIN) return '';
  if (localStorage.getItem('rp_awards_x') === nowParts().day) return '';
  const vivo = now >= AWARDS_AT;
  return `<div class="awchip" data-awards role="button" tabindex="0">🏆 <span><b>Rossa Awards</b> · ${vivo ? '¡En vivo ahora!' : `faltan <em data-awcd>${awardsFalta(AWARDS_AT - now)}</em>`}</span><button class="x" data-awardsx aria-label="Ocultar por hoy">✕</button></div>`;
}
function awardsOpen() {
  const vivo = Date.now() >= AWARDS_AT;
  const el = document.createElement('div');
  el.className = 'awfull'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Rossa Awards 2026');
  el.innerHTML = `<button class="awcl" data-awcl aria-label="Cerrar">✕</button><div class="awin"><div class="awpre">D'La Rossa presenta</div><div class="awt">Rossa <b>Awards</b> 2026</div>
    ${vivo ? '<div class="awt2">El Coliseo <b>ha abierto</b></div>' : `<div class="awg" data-awbig>${awardsFalta(AWARDS_AT - Date.now(), true).map(([v, l]) => `<div><b>${String(v).padStart(2, '0')}</b><span>${l}</span></div>`).join('')}</div>`}
    <div class="awf"><span><b>Miércoles 16</b> de diciembre</span><span><b>6:15</b> p. m.</span><span>Tertulianos, Xela</span></div><div class="awr">Prepara el grito de guerra de tu tienda 🔥</div></div>`;
  document.body.appendChild(el);
}
setInterval(() => {
  const ms = AWARDS_AT - Date.now();
  document.querySelectorAll('[data-awcd]').forEach(e => { e.textContent = awardsFalta(ms); });
  const big = document.querySelector('[data-awbig]');
  if (big) big.querySelectorAll('b').forEach((b, i) => { b.textContent = String(awardsFalta(ms, true)[i][0]).padStart(2, '0'); });
  if (ms <= 0 && ms > -1500) rerender();
}, 1000);
document.addEventListener('click', e => {
  if (e.target.closest('[data-awardsx]')) { e.stopPropagation(); localStorage.setItem('rp_awards_x', nowParts().day); render(); return; }
  if (e.target.closest('[data-awcl]')) { const f = document.querySelector('.awfull'); if (f) f.remove(); return; }
  if (e.target.closest('[data-awards]')) awardsOpen();
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { const f = document.querySelector('.awfull'); if (f) f.remove(); }
  if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-awards]')) awardsOpen();
});
/* ===== VOTACIÓN EN VIVO (Rossa Awards, 16 dic 2026) =====
   voto/actual = { r (id de la ronda), q (pregunta), n (número de ronda), ops: [{ t, a? (área), sid? }], abierta, rev (resultado revelado),
     gan: [índices ganadores] (solo en la final de dos), elim: [índices eliminados] (rondas con más de dos), fuera: [{ t, a, n }], en }. Solo Gerencia lo escribe.
   Por rondas: en cada ronda sale quien tiene menos votos, hasta que quedan dos en la Gran final.
   votos/{r}__{sid} = { r, sid, op, at }: cada quien escribe solo su voto y solo mientras la ronda está abierta (lo puede cambiar).
   Solo Gerencia lee todos los votos (la pantalla para proyectar); el personal ve únicamente su propio voto y, al final, quién ganó. */
const VV = { r: null, mio: undefined, votos: [], un: null, ver: false, pant: false, oculto: true, key: '', prev: {} };
const vvId = r => `${r}__${S.me.id}`;
// Ensayo: la ronda solo la ven y la votan Gerencia (para probar en la app real sin que el personal vea nada)
const vvVe = v => !!v && !!v.r && (!v.ensayo || isAdmin());
// Quién vota: solo las colaboradoras. Gerencia, fundadores y los jefes que compiten ven, pero no votan (Alan, 16 dic). En la prueba vota solo Gerencia.
const vvNoVota = p => SUP.includes(p.role) || ((S.voto || {}).cands || []).includes(p.id);
const vvPuede = v => !!v && (v.ensayo ? isAdmin() : !vvNoVota(S.me));
const vvX = () => { try { return JSON.parse(sessionStorage.getItem('rp_vv_x') || '{}'); } catch (e) { return {}; } };
const vvSetX = k => { const x = vvX(); x[k] = 1; try { sessionStorage.setItem('rp_vv_x', JSON.stringify(x)); } catch (e) { } };
const vvActivos = () => Object.values(S.staff).filter(p => p.active !== false && ((S.voto || {}).ensayo ? p.role === 'admin' : !vvNoVota(p))).length;
function vvListen() {
  VV.r = null; VV.un = null; VV.mio = undefined; VV.votos = [];
  S.unsub.push(onSnapshot(D('voto', 'actual'), s => vvOn(s.exists() ? s.data() : null), () => { S.voto = null; }));
}
function vvOn(d) {
  S.voto = d;
  if (d && d.r && VV.r !== d.r) {
    const r = d.r; VV.r = r; VV.mio = undefined; VV.votos = []; VV.oculto = true; VV.ver = false;
    if (VV.un) { try { VV.un(); } catch (e) { } VV.un = null; }
    if (isAdmin()) { VV.un = onSnapshot(query(C('votos'), where('r', '==', r)), s => { VV.votos = s.docs.map(x => x.data()); vvPaint(); }, e => console.error('votos', e)); S.unsub.push(VV.un); }
    getDoc(D('votos', vvId(r))).then(s => { if (VV.r !== r) return; VV.mio = s.exists() ? s.data().op : null; vvPaint(); rerender(); }).catch(() => { if (VV.r === r) { VV.mio = null; vvPaint(); } });
  }
  if (S.phase === 'app') vvPaint(); else setTimeout(vvPaint, 1200);
  rerender();
}
const vvCuenta = () => { const v = S.voto, n = (v.ops || []).map(() => 0); VV.votos.forEach(x => { if (x.r === v.r && n[x.op] !== undefined) n[x.op]++; }); return n; };
const vvGanadores = n => { const m = Math.max(0, ...n); return m ? n.map((c, i) => c === m ? i : -1).filter(i => i >= 0) : []; };
const vvAv = o => { const p = o.sid && (S.staff[o.sid] || S.dir.find(x => x.id === o.sid)) && dirP(o.sid); return p ? av(p, 'vvav') : `<div class="vvav vvem">${esc((o.t || '?').trim()[0] || '?').toUpperCase()}</div>`; };
const vvTxt = (v, ix) => { const t = (ix || []).map(i => (v.ops[i] || {}).t).filter(Boolean); return t.length > 1 ? t.slice(0, -1).join(', ') + ' y ' + t[t.length - 1] : t.join(''); };
const vvGanTxt = v => vvTxt(v, v.gan);
const vvFinal = v => (v.ops || []).length <= 2;
const vvRonda = v => vvFinal(v) ? '🏆 Gran final' : `Ronda ${v.n || 1}`;
// Quién sale: los de menos votos; si el empate dejaría menos de dos, no sale nadie y se repite la ronda
const vvElim = n => { const m = Math.min(...n), ix = n.map((c, i) => c === m ? i : -1).filter(i => i >= 0); return n.length - ix.length >= 2 ? ix : []; };
// Recorrido de rondas: Ronda 1 · Ronda 2 · … · Gran final, con la actual encendida
const vvPasos = v => { const tot = (v.ops || []).length + (v.fuera || []).length, k = Math.max(1, tot - 1), n = v.n || 1; return `<div class="vvrec">${Array.from({ length: k }, (_, i) => `<span class="${i + 1 < n ? 'ok' : i + 1 === n ? 'on' : ''} ${i === k - 1 ? 'f' : ''}">${i === k - 1 ? '🏆 Final' : `Ronda ${i + 1}`}</span>`).join('')}</div>`; };
const vvRes = v => v.rev && (vvFinal(v) ? (v.gan || []).length : true);

// Franja en Inicio: invita a votar, confirma el voto o anuncia al ganador. Gerencia tiene además su panel.
function votoChip() {
  const v = vvVe(S.voto) ? S.voto : null, adm = isAdmin() && !S.prueba;
  const fresco = v && Date.now() - tsMs(v.en) < 3 * 3600e3;
  if (!adm && !(v && (v.abierta || fresco))) return '';
  const ya = VV.mio !== null && VV.mio !== undefined, mio = ya && v ? (v.ops[VV.mio] || {}).t : '';
  let kick = '⚔️ Lucha de Jefes', tit = '', sub = '', btn = '';
  if (!v) { tit = 'Votación en vivo'; sub = 'Todavía no empieza. Ábrela cuando quieras, también para probarla.'; }
  else if (v.abierta) { kick += ` · ${esc(vvRonda(v))} · <i class="vvdot">● en vivo</i>`; tit = '¿Quién es el mejor jefe del año?'; if (!vvPuede(v)) { sub = (v.cands || []).includes(S.me.id) ? '¡Tú compites! 🔥 Esta votación es solo de las colaboradoras. ¡Suerte!' : 'Esta votación es solo de las colaboradoras. Sigue los resultados en la pantalla.'; } else { sub = ya ? `Votaste por <b>${esc(mio)}</b>. Puedes cambiarlo mientras siga abierta.` : 'Toca y elige a tu favorito. ¡Tu voto cuenta!'; btn = `<button class="vvhbtn" data-vv>${ya ? '✓ Ver mi voto' : '🗳️ Votar ahora'}</button>`; } }
  else if (v.rev && vvFinal(v) && (v.gan || []).length !== 1) { kick += ' · 🏆 Gran final'; tit = '🤝 ¡Empate en la Gran final!'; sub = '¡Atenta, se vuelve a votar!'; }
  else if (v.rev && vvFinal(v)) { kick += ' · 🏆 Gran final'; tit = `👑 ¡Ganó ${esc(vvGanTxt(v))}!`; sub = 'El mejor jefe del año en los Rossa Awards 2026.'; }
  else if (v.rev) { kick += ` · ${esc(vvRonda(v))}`; tit = (v.elim || []).length ? `❌ Sale ${esc(vvTxt(v, v.elim))}` : '🤝 Empate: se repite la ronda'; sub = '¡Atenta, ya viene la siguiente ronda!'; }
  else { kick += ` · ${esc(vvRonda(v))}`; tit = 'Contando votos…'; sub = 'En un momento se sabe quién sale.'; }
  const cands = v ? vvOrden(v).map(i => vvAv(v.ops[i])).join('') : '';
  return `<div class="vvhero">${v && v.rev && vvFinal(v) && (v.gan || []).length === 1 ? '<div class="vvhcrown">👑</div>' : ''}<div class="vvhk">${kick}${v && v.ensayo ? ' · 🧪 prueba' : ''}</div><div class="vvht">${tit}</div><div class="vvhs">${sub}</div>${cands ? `<div class="vvhc">${cands}</div>` : ''}<div class="vvhb">${btn}${adm ? `<button class="vvhbtn${v && v.abierta ? ' alt' : ''}" data-vvpant>📺 ${v ? `Pantalla · ${VV.votos.length} ${VV.votos.length === 1 ? 'voto' : 'votos'}` : 'Abrir el panel'}</button>` : ''}</div></div>`;
}

// Orden de las opciones al azar para cada persona (fijo dentro de la ronda), para que nadie vote por la primera que ve
function vvOrden(v) {
  let h = 2166136261; for (const c of v.r + '|' + S.me.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const ix = v.ops.map((_, i) => i); for (let i = ix.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ix[i], ix[j]] = [ix[j], ix[i]]; } return ix;
}
// Pantalla del celular para votar
function vvVoto() {
  const v = vvVe(S.voto) ? S.voto : null; let el = document.querySelector('.vvfull');
  const contando = v && v.r && !v.abierta && !v.rev && VV.ver;
  const ver = S.phase === 'app' && v && v.r && (contando || (v.abierta && vvPuede(v)) || vvRes(v)) && (VV.ver || (v.abierta && VV.mio === null && !vvX()[v.r + 'a']) || (v.rev && !vvX()[v.r + 'g'] && Date.now() - tsMs(v.en) < 3 * 3600e3));
  if (!ver || VV.pant) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'vvfull'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Votación en vivo'); document.body.appendChild(el); }
  if (contando) {
    el.innerHTML = `<button class="awcl" data-vvcl aria-label="Cerrar">✕</button><div class="vvin"><div class="awpre">🗳️ ${esc(vvRonda(v))} · ${esc(v.q)}</div><div class="vvcrown">⏳</div><div class="vvwin">Contando votos…</div><div class="vvst">La votación se cerró. En un momento se sabe el resultado 🤫</div></div>`;
  } else if (v.abierta) {
    const ya = VV.mio !== null && VV.mio !== undefined;
    el.innerHTML = `<button class="awcl" data-vvcl aria-label="Cerrar">✕</button><div class="vvin"><div class="awpre">🗳️ Votación en vivo · ${esc(vvRonda(v))}${v.ensayo ? ' · 🧪 Ensayo' : ''}</div><div class="vvq">${esc(v.q)}</div>
      <div class="vvops">${vvOrden(v).map(i => { const o = v.ops[i], yo = o.sid && o.sid === S.me.id; return `<button class="vvop ${VV.mio === i ? 'on' : ''}" data-vvop="${i}" ${yo ? 'disabled' : ''}>${vvAv(o)}<span>${esc(o.t)}${o.a ? ` <small>${esc(o.a)}</small>` : ''}${yo ? ' <small>(tú)</small>' : ''}</span>${VV.mio === i ? '<i>✓</i>' : ''}</button>`; }).join('')}</div>
      <div class="vvst">${ya ? '¡Listo! Tu voto quedó guardado 🌷 Puedes cambiarlo mientras siga abierta.' : VV.mio === undefined ? 'Cargando…' : 'Toca tu favorita. Solo se muestran los totales 🤫'}</div></div>`;
  } else if (vvFinal(v) && (v.gan || []).length !== 1) {
    el.innerHTML = `<button class="awcl" data-vvcl aria-label="Cerrar">✕</button><div class="vvin"><div class="awpre">🏆 Gran final · ${esc(v.q)}</div><div class="vvcrown">🤝</div><div class="vvwin">Empate</div><div class="vvst">Se vuelve a votar la final. ¡Atenta!</div></div>`;
  } else if (vvFinal(v)) {
    el.innerHTML = `<button class="awcl" data-vvcl aria-label="Cerrar">✕</button><div class="vvin"><div class="awpre">${esc(v.q)}</div><div class="vvcrown">👑</div><div class="vvwin">${esc(vvGanTxt(v))}</div><div class="vvst">${(v.gan || []).length > 1 ? '¡Empate! 🎉' : '¡Felicidades! 🎉'}</div></div>${vvConfeti()}`;
  } else {
    const e = v.elim || [];
    el.innerHTML = `<button class="awcl" data-vvcl aria-label="Cerrar">✕</button><div class="vvin"><div class="awpre">${esc(vvRonda(v))} · ${esc(v.q)}</div>${e.length ? `<div class="vvcrown">❌</div><div class="vvwin vvout">${esc(vvTxt(v, e))}</div><div class="vvst">queda fuera de la Lucha. ¡Atenta, viene la siguiente ronda! 🔥</div>` : '<div class="vvcrown">🤝</div><div class="vvwin">Empate</div><div class="vvst">Se repite la ronda. ¡Atenta!</div>'}</div>`;
  }
}
const vvConfeti = () => `<div class="vvconf" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 9) * .35}s;background:${['#f400a1', '#ffd23f', '#fff', '#ff4fc0', '#00f5d4'][i % 5]}"></i>`).join('')}</div>`;

// Pantalla para proyectar (solo Gerencia): crear la ronda, barras en vivo y revelar al ganador
function vvPantalla() {
  let el = document.querySelector('.vvpant');
  if (!VV.pant || !isAdmin()) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'vvpant'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Votación en vivo'); document.body.appendChild(el); VV.key = ''; }
  const v = S.voto, setup = !v || !v.r || VV.nueva;
  if (setup) {
    if (VV.key === 'setup') return; VV.key = 'setup';
    const L = VV_PRE.lucha();
    el.innerHTML = `<button class="awcl" data-vvsalir aria-label="Cerrar">✕</button><div class="vvset"><div class="awpre">🗳️ Votación en vivo · Rossa Awards</div><div class="vvhd">⚔️ Lucha de Jefes</div>
      <div class="vvcands">${L.ops.map(l => { const [t, a] = l.split(',').map(x => x.trim()); const p = vvPersona(t); return `<div>${vvAv({ t, sid: p && p.id })}<b>${esc(t)}</b><small>${esc(a)}</small></div>`; }).join('')}</div>
      <ol class="vvpasos"><li>Votan solo las colaboradoras desde su celular (Gerencia y los 5 jefes no votan).</li><li>Tocas <b>Cerrar y ver quién sale</b>: sale quien tenga menos votos.</li><li>Tocas <b>Empezar ronda</b>. Se repite hasta la <b>Gran final</b> de dos y la corona 👑.</li></ol>
      <div class="vvbtns"><button class="vvgo" data-vvabrir>🔥 Empezar para todas</button>${v && v.r ? '<button data-vvvolver>Volver a la votación actual</button>' : ''}</div>
      <p class="vvnota">Es una sola votación general para todas las tiendas. Después de una prueba, toca <b>↺ Reiniciar todo</b> y queda en cero.</p></div>`;
    return;
  }
  const n = vvCuenta(), tot = n.reduce((a, b) => a + b, 0), max = Math.max(1, ...n), fin = vvFinal(v), gan = v.rev && fin ? (v.gan || []) : [], el2 = v.rev && !fin ? (v.elim || []) : [];
  const key = [v.r, v.ops.length, VV.oculto, !!v.rev, !!v.abierta, !!VV.busy].join('|');
  if (VV.key !== key) {
    VV.key = key;
    el.innerHTML = `<div class="vvlive ${v.rev ? 'rev' : ''}"><div class="vvcab"><div class="awpre">🗳️ Votación en vivo · Rossa Awards 2026</div>${vvPasos(v)}${v.ensayo ? '<div class="vvens">🧪 Prueba: solo la ve Gerencia</div>' : ''}<div class="vvq">${esc(v.q)}</div>
      <div class="vvtot"><b data-vvtot>${tot}</b> <span>${tot === 1 ? 'voto' : 'votos'} de ${vvActivos()}${v.ensayo ? '' : ' colaboradoras'} · ${v.abierta ? '<em class="vvdot">● abierta</em>' : 'cerrada'}</span></div></div>
      ${v.rev && fin ? `<div class="vvgan"><div class="vvcrown">👑</div><div class="vvwin">${esc(vvGanTxt(v)) || 'Sin votos'}</div><div class="vvst">${gan.length > 1 ? '¡Empate!' : '¡Gana la Lucha de Jefes!'} · <span data-vvgn>${gan.length ? n[gan[0]] : 0}</span> votos</div></div>` : ''}
      ${v.rev && !fin ? `<div class="vvgan">${el2.length ? `<div class="vvcrown">❌</div><div class="vvwin vvout">${esc(vvTxt(v, el2))}</div><div class="vvst">queda fuera · ${n[el2[0]]} ${n[el2[0]] === 1 ? 'voto' : 'votos'}</div>` : '<div class="vvcrown">🤝</div><div class="vvwin">Empate</div><div class="vvst">Nadie sale: se repite la ronda</div>'}</div>` : ''}
      <div class="vvbars">${v.ops.map((o, i) => `<div class="vvrow ${gan.includes(i) ? 'win' : ''} ${el2.includes(i) ? 'out' : ''}">${vvAv(o)}<div class="vvname">${esc(o.t)}${o.a ? `<small>${esc(o.a)}</small>` : ''}</div><div class="vvtrack"><i data-vvbar="${i}" style="width:0"></i></div><b data-vvn="${i}">${VV.oculto && !v.rev ? '?' : n[i]}</b></div>`).join('')}</div>
      ${(v.fuera || []).length ? `<div class="vvfuera">Fuera: ${v.fuera.map(f => `<s>${esc(f.t)}</s>`).join(' · ')}</div>` : ''}
      ${v.rev && fin ? vvConfeti() : ''}</div>
      <div class="vvctl">${v.abierta ? `<button class="vvgo" data-vvrevelar>${fin ? '👑 Cerrar y revelar ganador' : '❌ Cerrar y ver quién sale'}</button>` : !v.rev ? `<button class="vvgo" data-vvrevelar>${VV.busy ? '⏳ Contando votos…' : fin ? '👑 Revelar ganador' : '❌ Ver quién sale'}</button>` : fin && (v.gan || []).length > 1 ? '<button class="vvgo" data-vvsig>🔁 Empate: repetir la Gran final</button>' : v.rev && !fin ? `<button class="vvgo" data-vvsig>${(v.elim || []).length === 0 ? `🔁 Repetir ronda ${v.n || 1}` : v.ops.length - v.elim.length <= 2 ? '🏆 Empezar la Gran final' : `▶️ Empezar ronda ${(v.n || 1) + 1}`}</button>` : ''}${v.rev ? '' : `<button data-vvocultar>${VV.oculto ? '👀 Mostrar barras' : '🙈 Ocultar barras'}</button>`}<button data-vvreini>↺ Reiniciar todo</button><button data-vvsalir>✕ Salir</button></div>`;
  }
  el.querySelector('[data-vvtot]').textContent = tot;
  requestAnimationFrame(() => v.ops.forEach((o, i) => {
    const b = el.querySelector(`[data-vvbar="${i}"]`), c = el.querySelector(`[data-vvn="${i}"]`);
    if (b) b.style.width = VV.oculto && !v.rev ? '100%' : (n[i] / max * 100) + '%';
    if (b) b.classList.toggle('misterio', VV.oculto && !v.rev);
    if (c) c.textContent = VV.oculto && !v.rev ? '?' : n[i];
  }));
}
function vvPaint() { if (!S.me) return; vvPantalla(); vvVoto(); }

const VV_PRE = {
  lucha: () => ({ q: '⚔️ Lucha de Jefes: ¿quién es el mejor jefe del año?', ops: ['Bryan, Mercadeo', 'Widman, Sistemas', 'Astrid, Ventas', 'Abner, Contabilidad', 'Fernando, Operaciones'] }),
};
async function vvAbrir(ensayo) {
  const L = VV_PRE.lucha(), q = L.q, lineas = L.ops;
  const uniq = [...new Set(lineas)].slice(0, 20);
  if (!q) return toast('Escribe la pregunta');
  if (uniq.length < 2) return toast('Pon al menos 2 opciones, una por línea');
  const ops = uniq.map(l => { const [t, a] = l.split(',').map(x => x.trim()); const o = { t: t.slice(0, 40) }; if (a) o.a = a.slice(0, 30); const p = vvPersona(t); if (p) o.sid = p.id; return o; });
  vvGuardar({ q: q.slice(0, 80), n: 1, ops, fuera: [], ensayo: !!ensayo });
}
// Busca a la persona por nombre completo o, si es único entre el personal activo, por su primer nombre (para mostrar su foto)
function vvPersona(t) {
  const act = Object.values(S.staff).filter(x => x.active !== false), k = norm(t);
  const full = act.find(x => norm(x.n) === k); if (full) return full;
  const m = act.filter(x => norm(first(x.n)) === k || norm(x.n).startsWith(k + ' '));
  return m.length === 1 ? m[0] : m.find(x => x.role !== 'asesora') || null;
}
async function vvGuardar(d) {
  if (VV.busy) return; VV.busy = true; setTimeout(() => { VV.busy = false; }, 2500);
  const cands = [...d.ops, ...(d.fuera || [])].map(o => o.sid).filter(Boolean);
  try { await setDoc(D('voto', 'actual'), { r: Date.now().toString(36), ...d, cands, abierta: true, rev: false, gan: [], elim: [], en: serverTimestamp(), por: S.me.id }); VV.nueva = false; VV.key = ''; toast((d.ensayo ? '🧪 Ensayo · ' : '') + (d.ops.length <= 2 ? '🏆 ¡Gran final abierta!' : `¡Ronda ${d.n} abierta! 🗳️`)); }
  catch (e) { console.error(e); toast('No se pudo abrir. Revisa tu internet.'); }
}
// Siguiente ronda: las mismas opciones menos las eliminadas
function vvSiguiente() {
  const v = S.voto, e = v.elim || [];
  const ops = v.ops.filter((_, i) => !e.includes(i)), fuera = [...(v.fuera || []), ...e.map(i => ({ ...v.ops[i], n: v.n || 1 }))];
  vvGuardar({ q: v.q, n: (v.n || 1) + (e.length ? 1 : 0), ops, fuera, ensayo: !!v.ensayo });
}
// Cerrar y revelar en dos pasos: 1) se cierra la ronda (desde ahí nadie puede votar), 2) se esperan 3 s a que lleguen
// los votos que iban en camino y se cuenta. Así no se queda fuera ningún voto de último segundo.
async function vvRevelar() {
  const v = S.voto; if (!v || !v.r || VV.busy) return; const r = v.r; VV.busy = true;
  try {
    if (v.abierta) { await updateDoc(D('voto', 'actual'), { abierta: false }); await new Promise(ok => setTimeout(ok, 3000)); }
    if (!S.voto || S.voto.r !== r) return;
    const n = vvCuenta();
    await updateDoc(D('voto', 'actual'), vvFinal(S.voto) ? { rev: true, gan: vvGanadores(n), en: serverTimestamp() } : { rev: true, elim: vvElim(n), en: serverTimestamp() });
  } catch (e) { console.error(e); toast('No se pudo cerrar. Revisa tu internet y toca otra vez.'); }
  finally { VV.busy = false; VV.key = ''; vvPaint(); }
}
async function vvVotar(i) {
  const v = S.voto; if (!v || !v.abierta || VV.mio === undefined || !vvPuede(v)) return;
  const antes = VV.mio; VV.mio = i; vvPaint();
  try { await setDoc(D('votos', vvId(v.r)), { r: v.r, sid: S.me.id, op: i, at: serverTimestamp() }); rerender(); }
  catch (e) { console.error(e); VV.mio = antes; vvPaint(); toast(e.code === 'modo-prueba' ? '🧪 Modo prueba: no se guardó nada' : 'No se guardó tu voto. ¿Ya se cerró la votación?'); }
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-vv],[data-vvcl],[data-vvop],[data-vvpant],[data-vvsalir],[data-vvpre],[data-vvabrir],[data-vvvolver],[data-vvtoggle],[data-vvocultar],[data-vvrevelar],[data-vvnueva],[data-vvsig],[data-vvreini]');
  if (!t) return; e.stopPropagation();
  const v = S.voto, ds = t.dataset;
  if ('vv' in ds) { VV.ver = true; vvPaint(); return; }
  if ('vvcl' in ds) { VV.ver = false; if (v && v.r) vvSetX(v.r + (v.abierta ? 'a' : 'g')); vvPaint(); return; }
  if ('vvop' in ds) { VV.ver = true; return vvVotar(+ds.vvop); }
  if ('vvpant' in ds) { VV.pant = true; VV.key = ''; vvPaint(); const f = document.documentElement; if (f.requestFullscreen && matchMedia('(min-width:900px)').matches) f.requestFullscreen().catch(() => { }); return; }
  if ('vvsalir' in ds) { VV.pant = false; VV.nueva = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); vvPaint(); rerender(); return; }
  if ('vvabrir' in ds) return vvAbrir(ds.vvabrir === 'ensayo');
  if ('vvvolver' in ds) { VV.nueva = false; VV.key = ''; vvPaint(); return; }
  if ('vvnueva' in ds) { VV.nueva = true; VV.key = ''; vvPaint(); return; }
  // Reiniciar: borra la votación actual (después de una prueba) y vuelve al inicio; el personal deja de verla
  if ('vvreini' in ds) {
    if (!t.classList.contains('arm')) { t.classList.add('arm'); t.textContent = '⚠️ ¿Seguro? Toca otra vez'; setTimeout(() => { if (t.isConnected) { t.classList.remove('arm'); t.textContent = '↺ Reiniciar todo'; } }, 4000); return; }
    deleteDoc(D('voto', 'actual')).then(() => { VV.key = ''; toast('Votación reiniciada'); }).catch(() => toast('No se pudo reiniciar')); return;
  }
  if (!v || !v.r) return;
  if ('vvsig' in ds) return vvSiguiente();
  if ('vvtoggle' in ds) { updateDoc(D('voto', 'actual'), { abierta: !v.abierta }).catch(() => toast('No se pudo cambiar')); return; }
  if ('vvocultar' in ds) { VV.oculto = !VV.oculto; vvPaint(); return; }
  if ('vvrevelar' in ds) { vvRevelar(); return; }
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-vv]')) { VV.ver = true; vvPaint(); } });
function viewInicio() {
  const u = S.me;
  const strip = rachaStrip();
  let h = trayRow() + awardsChip() + practicaCard() + `<div class="hwrap"><div class="hcombo ${strip ? 'con' : ''}">${heroCard()}${strip}</div></div>` + rachaAvisos() + visitaCard() + codigoCard();
  if (!S.me.photo) h += `<label class="phnudge"><span>${ico('camera')}</span><div><b>Agrega tu foto de perfil</b> para que te reconozcan</div><em>Agregar</em><input type="file" accept="image/*" data-photo hidden></label>`;
  h += pushCard(false);
  h += `<div class="feedh">${composerBar()}<div class="scope"><button data-scope="todo" class="${S.scope !== 'tienda' ? 'on' : ''}">🌷 Todo D'La Rossa</button><button data-scope="tienda" class="${S.scope === 'tienda' ? 'on' : ''}">🏪 ${esc(storeN(u.store))}</button></div></div>`;
  h += birthdayCards();
  const items = S.posts.filter(it => {
    if (it.kind === 'anuncio' && it.aud && it.aud !== 'all' && it.aud !== u.store && !isMgr() && it.by !== u.id) return false;
    if (S.scope === 'tienda') { if (it.kind === 'foto') return it.store === u.store; if (it.kind === 'reco') return (P(it.to) || {}).store === u.store; if (it.kind === 'anuncio') return it.aud === u.store; if (it.kind === 'texto' || it.kind === 'compromiso') return (P(it.by) || {}).store === u.store; if (it.kind === 'auto' && it.kind2 === 'cumplio') return (P(it.who) || {}).store === u.store; if (it.kind === 'auto') return !it.tienda || sameN(it.tienda, storeN(u.store)); }
    return true;
  });
  const arr = ''; let placed = false; // quién llegó ahora vive en la fila de historias de arriba
  for (const it of items) { if (arr && !placed && Date.now() - tsMs(it.at) > 3 * 3600e3) { h += arr; placed = true; } h += postCard(it); }
  if (arr && !placed) h += arr;
  if (!items.length && !arr) h += `<div class="note" style="margin:14px">Todavía no hay publicaciones. ${canPost() ? 'Toca <b>Crear</b> para publicar la primera.' : 'Pronto verás aquí anuncios, fotos y reconocimientos.'}</div>`;
  return h;
}
function viewMarcar() {
  const u = S.me, hor = myHor();
  let h = `<div class="hwrap" style="padding-top:14px">${heroCard()}</div><div style="padding:0 16px">`;
  h += `<div class="h3">Mi día <span>${niceDate(nowParts().day)}${practica() ? ' · 🧪 práctica' : ''}</span></div><ul class="tl">${S.myMarks.length ? S.myMarks.map(m => `<li style="flex-wrap:wrap"><span class="tm">${m.hm}</span><span style="flex:1">${m.por ? `🔵 Salida · la marcó ${esc(first(dirP(m.por).n || 'Gerencia'))}` : { entrada: '🟢 Entrada', almuerzo: '🍽️ Salió a almorzar', regreso: '↩️ Regresó de almuerzo', salida: '🔵 Salida', extra: '🌙 Inició horas extra', extrafin: '✅ Terminó horas extra' }[m.type]}</span>${m.avance && m.avance.trim() ? `<small style="display:block;width:100%;color:#65676b;padding-left:52px">📝 ${esc(m.avance)}</small>` : ''}${m.type === 'extrafin' && m.extraMin != null ? `<span class="fl ok">${hmin(m.extraMin)}</span>` : ''}${m.gps && m.gps.inside === false ? '<span class="fl amb">fuera de sitio</span>' : m.late ? `<span class="fl warn">+${m.late} min</span>` : m.type === 'entrada' && fixedIn(horP(u)) ? '<span class="fl ok">a tiempo</span>' : ''}</li>`).join('') : '<li class="empty">Todavía no marcaste hoy.</li>'}</ul>`;
  h += `<div class="h3">Mi horario</div><div class="note" style="margin-top:0">${hor && hor.temporal ? '<b>Solo entrada y salida</b><br>Mientras se asignan los horarios, no tienes hora fija: marca tu entrada al llegar y tu salida al irte.' : hor && hor.asig ? miAsigTxt(u, hor) : hor && hor.flex ? `<b>${esc(hor.n)}</b> · horario flexible<br>${hor.flexIni ? `Entrada fija a las <b>${hor.ini}</b> (tolerancia ${hor.tol ?? 5} min). Salida libre y días variados.` : 'Sin hora ni días fijos: marca cuando empieces y cuando termines.'}` : hor ? `<b>${esc(hor.n)}</b> · ${hor.ini}–${hor.fin}${LUNCH_ON && hor.lunch ? ` · almuerzo ${hor.lunch} min` : ''}<br>Días: ${hor.dias.map(d => DIAS_C[d]).join(', ')}${medioTxt(u) ? `<br>${medioTxt(u)}` : ''}<br>Descanso: <b>${u.descanso >= 0 ? DIAS[u.descanso] : 'según horario'}</b>` : 'Sin horario asignado'}</div>`;
  const mEsp = S.cambios.filter(c => c.tipo === 'especial' && c.estado === 'aprobado' && c.sid === u.id && c.rest >= nowParts().day).sort((a, b) => a.rest.localeCompare(b.rest));
  if (mEsp.length) h += `<div class="h3">⭐ Mis días especiales</div><div class="note mias" style="margin-top:0">${mEsp.map(c => `<div class="esp"><span>${niceDate(c.rest)}</span><b>${rango(c)}</b></div>`).join('')}</div>`;
  h += misTurnos();
  h += misCambios();
  return h + `</div>`;
}
// ¿La persona puede pedir mover su descanso? Se decide por tienda en Ajustes (encendido en centros comerciales).
const pideDesc = u => { const st = S.stores[u.store]; return !!st && (st.descPide ?? !!st.mall); };
function misCambios() {
  const u = S.me, mine = S.cambios.filter(c => c.sid === u.id && !TIPOS_DIA.includes(c.tipo)).sort((a, b) => b.rest.localeCompare(a.rest)).slice(0, 5);
  return `<div class="h3">Descansos y permisos</div>
  ${isFlex(u) ? '' : !pideDesc(u) ? '<div class="rsmall" style="margin:0 2px 8px">Si necesitas mover tu descanso, pídeselo a tu jefa o a Gerencia.</div>' : `<button class="act sec" data-cnew style="padding:12px;font-size:15px;width:100%;margin-bottom:8px"><span class="ic">${ico('swap')}</span><span>Cambiar un día de descanso<small>En vez de perder el día, lo mueves a otra fecha</small></span></button>`}
  <button class="act sec" data-pnew style="padding:12px;font-size:15px;width:100%"><span class="ic">${ico('cal')}</span><span>Pedir permiso<small>Día completo, medio día o por horas</small></span></button>
  ${mine.length ? `<ul class="tl" style="margin-top:6px">${mine.map(c => `<li style="flex-wrap:wrap"><span style="flex:1">${cambioTxt(c)}<small style="display:block;color:#65676b">${esc(c.mot || '')}</small></span>${chipC(c)}</li>`).join('')}</ul>` : ''}`;
}
const MEDIO_L = { am: 'medio día (mañana)', pm: 'medio día (tarde)' };
const durTxt = c => c.medio === 'horas' ? `de ${c.desde} a ${c.hasta}` : c.medio ? MEDIO_L[c.medio] : 'día completo';
const cambioTxt = c => c.tipo === 'especial' ? `⭐ Día especial <b>${niceDate(c.rest)}</b> · ${rango(c)}`
  : c.tipo === 'turno' ? `🔄 Cambio de turno <b>${niceDate(c.rest)}</b> con <b>${esc(first(dirP(c.con).n || ''))}</b> · ${first(dirP(c.sid).n || '')}: ${tTxt(tPara(c, c.sid))}, ${esc(first(dirP(c.con).n || ''))}: ${tTxt(tPara(c, c.con))}`
  : c.tipo === 'permiso'
  ? `📝 Permiso <b>${niceDate(c.rest)}</b> · ${durTxt(c)}`
  : `Descansa <b>${niceDate(c.rest)}</b> · trabaja <b>${niceDate(c.work)}</b>`;
const chipC = c => c.estado === 'pendiente' ? '<span class="st y">Pendiente</span>' : c.estado === 'aprobado' ? `<span class="st g">✓ Aprobado</span>` : c.estado === 'anulado' ? '<span class="st p" style="color:#65676b">⊘ Anulado</span>' : '<span class="st p" style="color:var(--warn)">✕ Rechazado</span>';
const decTxt = c => { if (c.estado === 'pendiente' || !c.decidedBy) return ''; const d = dirP(c.decidedBy); return ` · ${c.estado === 'aprobado' ? 'aprobó' : c.estado === 'anulado' ? 'anuló' : 'rechazó'} ${esc(first(d.n || '?'))}${c.decidedBy === c.sid ? ' (a sí mismo/a)' : ''}`; };
function viewPerfil() {
  const u = S.me, hor = myHor(), recos = S.posts.filter(x => x.kind === 'reco' && x.to === u.id);
  const cnt = {}; recos.forEach(r => cnt[r.cat] = (cnt[r.cat] || 0) + 1);
  return `<div style="padding:0 16px"><div class="prof"><label class="pfedit">${av({ ...u, photo: u.photo })}<span class="cam">${ico('camera')}</span><input type="file" accept="image/*" data-photo hidden></label>
    <div class="pstats">${isSup() ? `<div><b>${S.posts.filter(x => x.by === u.id).length}</b><span>publica&shy;ciones</span></div><div><b>${S.posts.filter(x => x.kind === 'reco' && x.by === u.id).length}</b><span>reconoci&shy;mientos dados</span></div><div><b>👁️</b><span>supervisión</span></div>` : `<div><b>${recos.length}</b><span>reconoci&shy;mientos</span></div><div><b>🔥 ${(myRacha() || {}).cur ?? '—'}</b><span>racha · mejor ${(myRacha() || {}).best ?? 0}</span></div><div><b>${descTxt(u)}</b><span>descanso</span></div>`}</div>
    <h3>${esc(u.n)}</h3><p>${esc(u.puesto || '')}${isSup() ? '' : ` · ${esc(storeN(u.store))}`}</p>
    ${bioOf(u.id) ? `<button class="bio" data-bio>“${esc(bioOf(u.id))}”</button>` : `<button class="bio add" data-bio>＋ Agrega una frase</button>`}
    <div class="pbtns"><button data-onbedit>Editar perfil</button><button data-prof="${u.id}">Ver cómo me ven</button><button class="pbx" data-ajustes title="Configuración">${ico('gear')}</button></div></div>
    ${pushState() === 'granted' ? '' : pushCard(false)}
    ${recos.length ? `<div class="h3">Reconocimientos</div><div class="hl">${Object.entries(cnt).map(([k, n]) => { const c = RCATS.find(x => x[0] === k) || RCATS[0]; return `<div><div class="hlc">${c[1]}${n > 1 ? `<i>${n}</i>` : ''}</div><span>${c[2]}</span></div>`; }).join('')}</div>` : ''}
    ${comCard(u.id)}
    ${rachaDetalle()}
    ${isSup() || !inRacha(u) ? '' : badgeGrid(u.id)}
    ${firma('pfirma')}</div>`;
}
// Configuración del perfil (antes eran 7 botones sueltos en Perfil)
function ajustesSheet() {
  const ps = pushState();
  const fila = (attr, ic, t, sub, cls = '') => `<button class="crow ${cls}" ${attr}><span>${ic}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div><i class="chev">›</i></button>`;
  const aviso = ps === 'granted' ? ['', '🔔', 'Avisos al celular', '<span class="okv">● Activados</span> en este celular']
    : ps === 'ios' ? ['data-avisoios', '📲', 'Avisos al celular', 'Primero agrega Rosita a tu pantalla de inicio']
    : ps === 'denied' ? ['', '🔕', 'Avisos al celular', 'Bloqueados: actívalos en los ajustes del navegador']
    : ps === 'no' ? ['', '🔕', 'Avisos al celular', 'Este navegador no permite avisos'] : ['data-pushon', '🔔', 'Avisos al celular', 'Toca para activarlos'];
  return sheetWrap(`<h4>Configuración</h4>
    <div class="ajg">${fila('data-onbedit', '📇', 'Actualizar mis datos', 'Celular, cumpleaños, frase y gustos')}${fila(aviso[0], aviso[1], aviso[2], aviso[3], aviso[0] ? '' : 'nob')}${fila('data-bvver', '🌷', 'Ver la bienvenida de Rosita', '')}</div>
    ${puedePrueba() && !S.prueba ? `<div class="ajg">${fila('data-prueba', '🧪', 'Ver la app como otro puesto', 'Modo prueba: no se guarda nada')}</div>` : ''}
    <div class="ajg">${fila('data-pinchg', '🔒', 'Cambiar mi PIN', '')}${fila('data-logout', '🚪', 'Cerrar sesión', '', 'out')}</div>`, 'ajustes');
}

/* ===== MODO PRUEBA: ver la app como cada puesto ===== */
const yoReal = () => S.prueba ? S.prueba.real : S.me;
// Solo el Administrador (no la administradora de planilla ni otros de Gerencia)
const puedePrueba = () => { const r = yoReal(); return !!r && r.role === 'admin' && ptoOf(r) === 'administrador'; };
const PR_FAKE = '__prueba';
const PR_ORDEN = ['asesora', 'marsab', 'encargada', 'oficina', 'auxiliar', 'contadora', 'jventas', 'jmercadeo', 'joperaciones', 'sistemas', 'planilla', 'fundador'];
const prGente = k => Object.values(S.staff).filter(p => p.id !== PR_FAKE && p.active !== false && p.id !== yoReal().id && ptoOf(p) === k).sort((a, b) => a.n.localeCompare(b.n));
function entrarPrueba(sid, k) {
  if (!puedePrueba()) return;
  const real = yoReal();
  delete S.staff[PR_FAKE];
  let base = sid && S.staff[sid];
  if (!base) {
    // Nadie tiene ese puesto: se arma una persona de ejemplo con lo que el puesto fija
    const P = PUESTOS[k], tienda = ptoDeTienda(k) ? (Object.values(S.stores).find(x => x.id !== 'of' && x.id !== 'ol') || {}).id || 'of' : 'of';
    base = { id: PR_FAKE, n: `Prueba ${P.l}`, puesto: P.l, pto: k, role: P.role, dept: P.dept || 'gerencia', store: tienda, horario: suggestHor(tienda), descanso: -1, medios: [], active: true };
    S.staff[PR_FAKE] = base;
  }
  S.prueba = { real, k: k || ptoOf(base), sid: base.id };
  S.me = { ...base, perfilOk: true, pinTemp: false, photo: (S.dir.find(x => x.id === base.id) || {}).photo };
  S.tab = 'inicio'; S.sub = null; S.sheet = null; render();
}
function salirPrueba() {
  if (!S.prueba) return;
  S.me = S.prueba.real; S.prueba = null; delete S.staff[PR_FAKE];
  S.tab = 'perfil'; S.sub = null; S.sheet = null; render();
}
// Lo que ya cargó Gerencia, recortado a lo que la app le muestra a ese puesto (mismas condiciones que startListeners)
function pruebaDatos() {
  const day = nowParts().day, yday = addDays(day, -1), me = S.me.id, team = new Set(teamGente().map(p => p.id));
  const todas = isAdmin() || role() === 'sistemas' || isJefeVentas();
  const marks = (S.liveMarks || []).filter(m => m.sid === me);
  return {
    avisos: [], salGer: [], novVistas: Object.fromEntries(NOVEDADES.map(n => [n.id, 1])), bienvSeen: '9999-12-31',
    myMarks: marks.filter(m => m.day === day), myMarksY: marks.filter(m => m.day === yday), myMarksOk: true,
    extras: isAdmin() ? S.extras : (S.extras || []).filter(x => x.sid === me),
    hcam: canAsig() ? S.hcam : [], pinReqs: canUsers() ? S.pinReqs : [], gcal: isAdmin() ? S.gcal : null,
    visitas: canVerVisitas() ? S.visitas : [],
    liveMarks: !canSeeLive() ? [] : (role() !== 'jefe' || isJefeVentas()) ? S.liveMarks : (S.liveMarks || []).filter(m => team.has(m.sid)),
    salDadas: !canSal() ? [] : todas ? S.salDadas : (S.salDadas || []).filter(x => team.has(x.sid)),
    pendDays: canSal() ? S.pendDays : {},
    visto: isAdmin() ? S.visto : role() === 'jefe' ? Object.fromEntries(Object.entries(S.visto || {}).filter(([k]) => team.has(k))) : undefined
  };
}
// Dibuja la pantalla con los datos recortados y los devuelve como estaban (las escuchas de Gerencia siguen igual)
function conLentePrueba(fn) {
  if (!S.prueba || !S.me) return fn();
  const F = pruebaDatos(), antes = {};
  for (const k in F) { antes[k] = S[k]; S[k] = F[k]; }
  try { return fn(); } finally { for (const k in F) { if (S[k] === F[k]) S[k] = antes[k]; } }
}
const pruebaBarra = () => S.prueba ? `<div class="prbar"><span>🧪</span><div><b>Viendo como ${esc(first(S.me.n))} · ${esc(PUESTOS[S.prueba.k] ? PUESTOS[S.prueba.k].l : '')}</b><small>Solo para ver · no se guarda nada</small></div><button data-prcambiar>Cambiar</button><button data-prsalir>Salir</button></div>` : '';
function pruebaSheet() {
  const act = S.prueba ? S.prueba.k : null;
  const fila = k => {
    const P = PUESTOS[k], g = prGente(k), sel = act === k;
    const chips = g.length ? g.slice(0, 12).map(p => `<button class="prch${S.prueba && S.prueba.sid === p.id ? ' on' : ''}" data-prsid="${p.id}" data-prk="${k}">${esc(first(p.n))}</button>`).join('') + (g.length > 12 ? `<small>y ${g.length - 12} más</small>` : '')
      : `<button class="prch" data-prk="${k}" data-prsid="">Persona de ejemplo</button>`;
    return `<div class="prrow${sel ? ' on' : ''}"><div class="prh"><b>${esc(P.l)}</b><small>${esc((ROLES[P.role] || {}).l || '')}${P.dept ? ' · ' + esc(DEPTS[P.dept] || P.dept) : ''} · ${g.length} ${g.length === 1 ? 'persona' : 'personas'}</small></div><div class="prchs">${chips}</div></div>`;
  };
  return sheetWrap(`<h4>🧪 Modo prueba</h4><div class="sub">Elige un puesto y una persona para ver la app como la ve. Mientras esté activo no se guarda nada (marcar, aprobar, publicar y demás quedan bloqueados).</div>
  ${PR_ORDEN.filter(k => PUESTOS[k]).map(fila).join('')}
  <div class="note">Usa lo que tu app ya tiene cargado, sin lecturas extra. Por eso algunas pantallas pueden verse más completas que lo que ese puesto realmente puede leer (por ejemplo, su campana de avisos sale vacía y sus marcas de hoy solo aparecen si abriste antes En vivo).</div>
  ${S.prueba ? '<button class="wide" data-prsalir>Salir del modo prueba</button>' : ''}<button class="wide ghost" data-close>Cerrar</button>`, 'prsheet');
}

/* ===== PLANILLA Y CONTROL DE PERSONAL =====
   Solo la ven Gerencia y quienes Gerencia autoriza (meta/planillaAcceso).
   Montos: planilla/{AAAA-MM} → p.{persona} = { q1, q2, hx, nx, por, en }
   La asistencia (días, tardanzas, entradas sin marcar, horas extra) sale de lo que ya se marca en la app. */
const canPlanilla = () => !!S.me && (isAdmin() || ((S.plAcc || {}).sids || []).includes(S.me.id));
// Solo ver (p. ej. Contabilidad): ve montos y asistencia, no escribe
const canVerPlanilla = () => canPlanilla() || (!!S.me && ((S.plAcc || {}).ver || []).includes(S.me.id));
const MESES_PL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const mesTxt = m => `${MESES_PL[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
const mesMove = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const finMes = m => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7), 0); return `${m}-${String(d.getDate()).padStart(2, '0')}`; };
const quin = day => +day.slice(8, 10) <= 15 ? 'q1' : 'q2';
const QZ = n => 'Q' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numQ = v => { const t = String(v ?? '').replace(/[Qq\s,]/g, ''); if (!t) return null; const n = Number(t); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN; };
// Personas que entran en planilla: todo el personal activo (fundadores y Gerencia incluidos).
// Quien fue dado de baja sigue en la planilla del mes en que salió (y de los meses anteriores), para registrar su último pago;
// también en cualquier mes donde ya tenga montos escritos. Desde el mes siguiente ya no aparece.
const plMesV = mes => mes || S.plMes || nowParts().day.slice(0, 7);
const plTieneDatos = (mes, sid) => { const r = plFila(mes, sid); return ['q1', 'q2', 'hx1', 'hx2', 'com1', 'com2', 'bono', 'nx', 'sem'].some(k => r[k] != null && r[k] !== ''); };
const esBaja = p => p.active === false;
const enPlanilla = (p, mes) => !esBaja(p) || (!!p.baja && p.baja.slice(0, 7) >= mes) || plTieneDatos(mes, p.id);
// Quincenas que todavía le tocan a alguien dado de baja (para no pedirle ni llenarle una quincena posterior a su salida)
const qLeToca = (p, mes, q) => !esBaja(p) || (!!p.baja && p.baja >= mes + (q === 'q1' ? '-01' : '-16'));
const plGente = mes => { mes = plMesV(mes); return Object.values(S.staff).filter(p => enPlanilla(p, mes))
  .sort((a, b) => (isSup(a) - isSup(b)) || (S.stores[a.store]?.order ?? 99) - (S.stores[b.store]?.order ?? 99) || (ptoOf(b) === 'encargada') - (ptoOf(a) === 'encargada') || String(a.cod || '~').localeCompare(String(b.cod || '~')) || a.n.localeCompare(b.n)); };
const plGrupo = p => p.role === 'fundador' ? 'Fundadores' : p.role === 'admin' || isSup(p) ? 'Gerencia' : storeN(p.store);
const plFila = (mes, sid) => (((S.plData || {})[mes] || {}).p || {})[sid] || {};
// ¿Ya empezó esa quincena? (para no mostrar "0 días" de una quincena que aún no llega)
const qEmpezo = (mes, q) => q === 'q1' ? mes + '-01' < nowParts().day : mes + '-16' < nowParts().day;
const nomC = p => p.nc || p.n;
const salOf = sid => ((S.sal || {})[sid] || {}).m ?? null;
// Cada quincena tiene su salario, horas extra y comisión (se escriben a mano; la comisión más adelante vendrá de Hiboutik).
// Antes había una sola comisión (com) y unas horas extra (hx) por mes: si existen, cuentan en la 2ª quincena.
const QF = { q1: ['q1', 'hx1', 'com1'], q2: ['q2', 'hx2', 'com2'] };
const LEGADO = { hx2: 'hx', com2: 'com' };
const gv = (r, k) => LEGADO[k] ? (r[k] ?? r[LEGADO[k]] ?? null) : (r[k] ?? null);
const totQ = (r, q) => QF[q].reduce((t, k) => t + (gv(r, k) || 0), 0);
const comOf = r => (gv(r, 'com1') || 0) + (gv(r, 'com2') || 0);
const hxOf = r => (gv(r, 'hx1') || 0) + (gv(r, 'hx2') || 0);

/* Pago semanal: personal cuyo horario es solo martes y/o sábado. Se les paga por día trabajado, semana por semana.
   planilla/{AAAA-MM} → s.{persona}.{w1..w6} = { d: días pagados, t: pago por día, com, pag: true, pagDia, por, en }
   El pago por día de cada persona está en salarios/base → s.{persona}.d (lo asigna Gerencia). */
const horSem = p => p.horario === H_LIBRE && p.horarioAntes ? (p.horarioAntes === H_TIENDA ? horP({ ...p, horario: H_TIENDA }) : S.horarios[p.horarioAntes]) : horP(p);
const esSemanalHor = p => { const h = horSem(p); return !!(p && !isSup(p) && h && !h.flex && (h.dias || []).length && h.dias.every(d => d === 2 || d === 6)); };
// Si Gerencia ya le asignó puesto, el puesto decide (martes y sábado = pago semanal); si no, se deduce del horario como antes
const esSemanal = p => !!p && !isSup(p) && (PUESTOS[p.pto] ? PUESTOS[p.pto].pago === 'semanal' : esSemanalHor(p));
const diaOf = sid => ((S.sal || {})[sid] || {}).d ?? null;
// Pago por día: Gerencia lo escribe en la planilla (en la fila de la persona o en Pago semanal)
const diaC = sid => canPlanilla() ? `<input class="plc" data-pldia="${sid}" inputmode="decimal" value="${diaOf(sid) == null ? '' : QZ(diaOf(sid)).slice(1)}" placeholder="Q por día">` : `<span class="${diaOf(sid) == null ? 'nil' : ''}">${diaOf(sid) == null ? 'sin asignar' : QZ(diaOf(sid)) + ' por día'}</span>`;
// Semanas del mes (lunes a domingo); solo cuentan los martes y sábados que caen dentro del mes
function semanasMes(mes) {
  const out = [], z = finMes(mes);
  for (let d = mes + '-01'; d <= z; d = addDays(d, 1)) {
    const wd = new Date(d + 'T12:00:00').getDay();
    if (!out.length || wd === 1) out.push({ k: 'w' + (out.length + 1), n: out.length + 1, ini: d, fin: d, dias: [] });
    const w = out[out.length - 1]; w.fin = d; if (wd === 2 || wd === 6) w.dias.push(d);
  }
  return out.filter(w => w.dias.length).map((w, i) => ({ ...w, k: 'w' + (i + 1), n: i + 1 }));
}
const semFila = (mes, sid) => ((((S.plData || {})[mes] || {}).s || {})[sid]) || {};
// Días que marcó entrada esa semana (según la app); null si la semana aún no pasa
const semAsist = (mes, sid, w) => { const a = ((((S.plAtt || {})[mes] || {}).per || {})[sid] || {}).dd || {}; return w.dias.filter(d => a[d] === 'ok' || a[d] === 'tarde').length; };
const semVal = (mes, sid, w) => {
  const r = semFila(mes, sid)[w.k] || {}, t = r.t ?? diaOf(sid), d = r.d ?? (r.pag ? 0 : semAsist(mes, sid, w));
  return { r, d, t, com: r.com || 0, tot: d * (t || 0) + (r.com || 0), auto: r.d == null };
};
const semTot = (mes, sid) => semanasMes(mes).reduce((t, w) => t + semVal(mes, sid, w).tot, 0);
const semPagado = (mes, sid) => semanasMes(mes).reduce((t, w) => t + (semVal(mes, sid, w).r.pag ? semVal(mes, sid, w).tot : 0), 0);
const plTot = (r, p, mes) => totQ(r, 'q1') + totQ(r, 'q2') + (r.bono || 0) + (p && esSemanal(p) ? semTot(mes, p.id) : 0);
/* Bonificación: un monto aparte del salario, solo en los meses de BONO_MESES (dic 2026: bono para todos menos martes y sábado).
   planilla/{AAAA-MM} → p.{persona}.bono. La columna solo se ve esos meses o si alguien ya tiene bono guardado. */
const BONO_MESES = ['2026-12'];
const bonoMes = mes => BONO_MESES.includes(mes);
const bonoVer = mes => bonoMes(mes) || Object.values((((S.plData || {})[mes] || {}).p) || {}).some(r => r && r.bono != null);

function plAbrir(mes) {
  S.plMes = mes;
  if (S.plSub && S.plSub.mes === mes) return;
  if (S.plSub) { try { S.plSub.off(); } catch (e) { } }
  S.plData = S.plData || {}; S.plErr = null;
  const off = onSnapshot(D('planilla', mes), s => { S.plData[mes] = s.exists() ? s.data() : { p: {} }; rerender(); },
    e => { console.error('planilla', e); S.plErr = 'No tienes acceso a la planilla.'; rerender(); });
  S.plSub = { mes, off }; S.unsub.push(off);
  // Salario mensual de cada persona (lo asigna Gerencia; lo ven quienes ven la planilla)
  if (!S.salSub) { S.salSub = true; S.unsub.push(onSnapshot(D('salarios', 'base'), s2 => { S.sal = s2.exists() ? (s2.data().s || {}) : {}; rerender(); }, e => { console.error('salarios', e); S.sal = {}; })); }
  plAsistencia(mes);
  plComCargar(mes);
}
// Resumen de asistencia por persona y quincena (se lee una vez por mes)
async function plAsistencia(mes, force) {
  S.plAtt = S.plAtt || {};
  if (S.plAtt[mes] && !force) return;
  S.plAtt[mes] = { loading: true }; rerender();
  try {
    const a = mes + '-01', z = finMes(mes), hoy = nowParts().day;
    const [ds, ms, cs] = await Promise.all([
      getDocs(query(C('days'), where(documentId(), '>=', a), where(documentId(), '<=', z))),
      getDocs(query(C('marks'), where('day', '>=', a), where('day', '<=', z))),
      getDocs(query(C('cambios'), where('rest', '>=', a), where('rest', '<=', z)))
    ]);
    const days = Object.fromEntries(ds.docs.map(d => [d.id, d.data() || {}]));
    const cambios = cs.docs.map(d => ({ id: d.id, ...d.data() }));
    const per = {}, vacio = () => ({ dias: 0, tarde: 0, sinEnt: 0, sinSal: 0, porJefe: 0, perm: 0, xmin: 0 });
    const R = (sid, q) => ((per[sid] = per[sid] || { q1: vacio(), q2: vacio() })[q]);
    for (const p of Object.values(S.staff)) {
      if (p.active === false || isSup(p)) continue;
      const hor = horP(p), cd = dayCreated(p);
      for (let d = a < INICIO_OFICIAL ? INICIO_OFICIAL : a; d <= z && d < hoy; d = addDays(d, 1)) {
        const x = days[d] || {}, arr = (x.arr || {})[p.id], q = quin(d);
        if (arr) { R(p.id, q).dias++; if (arr.late > 0) R(p.id, q).tarde++; if (!(x.out || {})[p.id]) R(p.id, q).sinSal++; }
        else if (hor && !hor.flex && (!cd || d >= cd) && worksOn(p, hor, d, cambios)) R(p.id, q).sinEnt++;
        // Pago semanal: cómo le fue cada día (para sugerir cuántos días pagar)
        if (esSemanal(p)) { R(p.id, q); const dd = per[p.id].dd = per[p.id].dd || {}; dd[d] = arr ? (arr.late > 0 ? 'tarde' : 'ok') : (cambios.some(c => c.sid === p.id && c.estado === 'aprobado' && c.tipo === 'permiso' && c.rest === d && !c.medio) ? 'perm' : 'falta'); }
      }
    }
    ms.docs.forEach(d => { const m = d.data(); if (!S.staff[m.sid] || practica(m.day)) return; if (m.type === 'extrafin') R(m.sid, quin(m.day)).xmin += m.extraMin || 0; if (m.type === 'salida' && m.por) R(m.sid, quin(m.day)).porJefe++; });
    cambios.filter(c => c.tipo === 'permiso' && c.estado === 'aprobado' && S.staff[c.sid]).forEach(c => R(c.sid, quin(c.rest)).perm++);
    S.plAtt[mes] = { per, at: Date.now() };
  } catch (e) { console.error('asistencia', e); S.plAtt[mes] = { err: e.code || e.message }; }
  rerender();
}
const attTx = (x, flex) => !x ? '' : [x.dias ? `${x.dias} ${x.dias === 1 ? 'día' : 'días'}` : flex ? '' : '0 días', x.tarde ? `${x.tarde} tarde` : '', x.sinEnt ? `${x.sinEnt} sin marcar` : '', x.perm ? `${x.perm} permiso${x.perm > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');

function viewPlanilla() {
  const mes = S.plMes || nowParts().day.slice(0, 7), edita = canPlanilla();
  plAbrir(mes);
  const data = (S.plData || {})[mes], att = (S.plAtt || {})[mes] || {}, gente = plGente(mes), fq = finMes(mes).slice(8);
  let h = `<div class="plhead"><div class="plmes"><button data-plmes="-1">‹</button><div><b>${mesTxt(mes)}</b><small>1ª quincena: 1–15 · 2ª: 16–${fq}</small></div><button data-plmes="1" ${mes >= nowParts().day.slice(0, 7) ? 'disabled' : ''}>›</button></div>`;
  if (S.plErr) return h + `</div><div class="note">${esc(S.plErr)}</div>`;
  if (!data) return h + `</div>` + loadView();
  const filas = gente.map(p => ({ p, r: plFila(mes, p.id), sem: esSemanal(p) })), quin = filas.filter(x => !x.sem), sems = filas.filter(x => x.sem);
  const sumK = k => quin.reduce((t, x) => t + (gv(x.r, k) || 0), 0), sumQ = q => quin.reduce((t, x) => t + totQ(x.r, q), 0);
  const semT = sems.reduce((t, x) => t + semTot(mes, x.p.id), 0), semP = sems.reduce((t, x) => t + semPagado(mes, x.p.id), 0);
  const comT = sumK('com1') + sumK('com2') + sems.reduce((t, x) => t + semanasMes(mes).reduce((u, w) => u + semVal(mes, x.p.id, w).com, 0), 0);
  const bv = bonoVer(mes), bonoT = sumK('bono');
  const totM = sumQ('q1') + sumQ('q2') + bonoT + semT, faltan = quin.filter(x => (qLeToca(x.p, mes, 'q1') && x.r.q1 == null) || (qLeToca(x.p, mes, 'q2') && x.r.q2 == null)).length;
  h += `<div class="kpis2 plk"><div><b>${QZ(sumQ('q1'))}</b><span>total 1ª quincena</span></div><div><b>${QZ(sumQ('q2'))}</b><span>total 2ª quincena</span></div>${sems.length ? `<div><b>${QZ(semT)}</b><span>pago semanal</span></div>` : `<div><b>${QZ(sumK('hx1') + sumK('hx2'))}</b><span>horas extra</span></div>`}<div><b>${QZ(comT)}</b><span>comisiones</span></div>${bv ? `<div><b>${QZ(bonoT)}</b><span>🎁 bonificación</span></div>` : ''}<div class="t"><b>${QZ(totM)}</b><span>total del mes</span></div></div></div>`;
  h += `<div class="plbar"><span>${edita ? (faltan ? `✏️ Faltan ${faltan} por llenar · toca una celda y escribe` : '✅ Todos tienen sus dos quincenas') : '👁️ Solo lectura · los montos los llena la encargada de pagos'}</span>${isAdmin() ? `<button class="st p" data-placc style="border:0;cursor:pointer">🔐 Acceso</button>` : ''}${edita ? `<button class="st g" data-plfill="q1" style="border:0;cursor:pointer">↧ 1ª con salario</button><button class="st g" data-plfill="q2" style="border:0;cursor:pointer">↧ 2ª con salario</button>` : ''}${edita && bonoMes(mes) ? `<button class="st p" data-plbono style="border:0;cursor:pointer">🎁 Bonificación</button>` : ''}${sems.length ? `<button class="st y" data-plsemir style="border:0;cursor:pointer">📅 Pago semanal</button>` : ''}<button class="st b" data-plcsv style="border:0;cursor:pointer">⬇ Excel</button></div>`;
  if (att.loading) h += `<div class="rsmall" style="margin:0 2px 6px">Cargando asistencia del mes…</div>`;
  const salC = p => canPlanilla() ? `<input class="plc" data-plsal="${p.id}" inputmode="decimal" value="${salOf(p.id) == null ? '' : QZ(salOf(p.id)).slice(1)}" placeholder="Asignar">` : `<span class="${salOf(p.id) == null ? 'nil' : ''}">${salOf(p.id) == null ? 'sin asignar' : QZ(salOf(p.id))}</span>`;
  const quinS = p => salOf(p.id) == null ? '0.00' : QZ(salOf(p.id) / 2).slice(1);
  const celda = (p, r, k, ph) => { const val = k === 'nx' ? r.nx : gv(r, k), ex = k === 'nx' || k.startsWith('hx'), sug = k.startsWith('com') ? plComSug(mes, p.id, k) : null; if (sug != null) ph = QZ(sug).slice(1);
    if (ex && !needsExtraAut(p) && !val) return '<span class="nil">no aplica</span>';
    return edita ? `<input class="plc ${k === 'nx' ? 'tx' : ''}" data-plc="${p.id}|${k}" ${k === 'nx' ? 'maxlength="120"' : 'inputmode="decimal"'} value="${esc(k === 'nx' ? (val || '') : val == null ? '' : QZ(val).slice(1))}" placeholder="${ph}"${sug != null ? ' title="Sugerida desde Hiboutik"' : ''}>` : `<span class="${val == null ? 'nil' : ''}">${k === 'nx' ? esc(val || '') : val == null ? (sug != null ? `<i class="nil" title="Sugerida desde Hiboutik">${QZ(sug)}</i>` : '—') : QZ(val)}</span>`; };
  const att1 = (a, q, p) => isSup(p) || !a ? '<span class="nil">—</span>' : qEmpezo(mes, q) ? `${a[q].dias} d${a[q].tarde ? ` · <b class="w">${a[q].tarde} tarde</b>` : ''}${a[q].sinEnt ? ` · <b class="w">${a[q].sinEnt} sin marcar</b>` : ''}${a[q].perm ? ` · ${a[q].perm} perm.` : ''}` : '<span class="nil">aún no</span>';
  const qTot = (r, q) => `<td class="n qt ${q}" data-pltq="${q}">${totQ(r, q) ? QZ(totQ(r, q)) : '—'}</td>`;
  h += `<div class="plgridw"><table class="plgrid"><thead><tr><th class="stk" rowspan="2">Colaborador</th><th rowspan="2">Código</th><th rowspan="2">Tienda / área</th><th class="n sal" rowspan="2">Salario mensual / por día</th><th class="qh q1" colspan="4">1ª quincena · 1 al 15</th><th class="qh q2" colspan="4">2ª quincena · 16 al ${fq}</th>${bv ? '<th class="n bono" rowspan="2">🎁 Bonificación</th>' : ''}<th class="n" rowspan="2">Total del mes</th><th rowspan="2">Motivo horas extra</th><th rowspan="2">Asistencia 1ª</th><th rowspan="2">Asistencia 2ª</th><th rowspan="2">🌙 Extra registrada</th><th rowspan="2">Escribió</th></tr>
    <tr class="sub">${['q1', 'q2'].map(q => `<th class="n ${q}">Salario</th><th class="n ${q}">Horas extra</th><th class="n ${q}">Comisión</th><th class="n ${q} qt">Total ${q === 'q1' ? '1ª' : '2ª'}</th>`).join('')}</tr></thead><tbody>`;
  let cur = null;
  for (const { p, r, sem } of filas) {
    const g = plGrupo(p), a = (att.per || {})[p.id];
    if (g !== cur) { cur = g; const gs = filas.filter(x => plGrupo(x.p) === g); h += `<tr class="grp"><td class="stk">${esc(g)} · ${gs.length}</td><td colspan="6"></td><td class="n">${QZ(gs.reduce((t, x) => t + totQ(x.r, 'q1'), 0))}</td><td colspan="3"></td><td class="n">${QZ(gs.reduce((t, x) => t + totQ(x.r, 'q2'), 0))}</td>${bv ? `<td class="n bono">${QZ(gs.reduce((t, x) => t + (x.r.bono || 0), 0))}</td>` : ''}<td class="n">${QZ(gs.reduce((t, x) => t + plTot(x.r, x.p, mes), 0))}</td><td colspan="5"></td></tr>`; }
    const xm = a ? a.q1.xmin + a.q2.xmin : 0;
    const qs = sem ? `<td colspan="8" class="semx"><button class="semir" data-plsemir="${p.id}">📅 Pago semanal (martes y sábado)${diaOf(p.id) != null ? ` · ${QZ(diaOf(p.id))} por día` : ''} · pagado ${QZ(semPagado(mes, p.id))} de ${QZ(semTot(mes, p.id))} <b>ver semanas ↓</b></button></td>`
      : ['q1', 'q2'].map(q => `<td class="n ${q}">${celda(p, r, QF[q][0], quinS(p))}</td><td class="n ${q}">${celda(p, r, QF[q][1], '0.00')}</td><td class="n ${q}">${celda(p, r, QF[q][2], '0.00')}</td>${qTot(r, q)}`).join('');
    h += `<tr data-plrow="${p.id}"><td class="stk"><button class="plwho" data-plp="${p.id}">${av(dirP(p.id))}<span><b>${esc(nomC(p))}</b><small>${ptoOf(p) === 'encargada' ? '👑 ' : ''}${esc(p.puesto || PUESTOS[ptoOf(p)].l)}${p.pto ? '' : ' · <i class="nil">sin confirmar</i>'}${esBaja(p) ? ` · <b class="w">dado de baja${p.baja ? ' el ' + esc(p.baja.slice(8, 10) + '/' + p.baja.slice(5, 7)) : ''}</b>` : ''}</small></span></button></td>
      <td><span class="plcod">${esc(p.cod || '—')}</span></td><td>${esc(plGrupo(p))}</td>
      <td class="n sal">${sem ? diaC(p.id) : salC(p)}</td>${qs}
      ${bv ? `<td class="n bono">${sem ? '<span class="nil">no aplica</span>' : celda(p, r, 'bono', '0.00')}</td>` : ''}<td class="n tot" data-pltot="${p.id}">${plTot(r, p, mes) ? QZ(plTot(r, p, mes)) : '—'}</td><td>${sem ? '<span class="nil">—</span>' : celda(p, r, 'nx', 'Motivo o quién autorizó')}</td><td class="at">${att1(a, 'q1', p)}</td><td class="at">${att1(a, 'q2', p)}</td><td class="at">${xm ? hmin(xm) : '<span class="nil">—</span>'}</td>
      <td class="at">${r.por ? `${esc(first(dirP(r.por).n))}<small>${r.en ? ago(tsMs(r.en)) : ''}</small>` : '<span class="nil">—</span>'}</td></tr>`;
  }
  h += `</tbody><tfoot><tr><td class="stk">Total · ${filas.length} personas</td><td colspan="2"></td><td class="n sal">${QZ(quin.reduce((t, x) => t + (salOf(x.p.id) || 0), 0))}</td>${['q1', 'q2'].map(q => QF[q].map(k => `<td class="n">${QZ(sumK(k))}</td>`).join('') + `<td class="n qt">${QZ(sumQ(q))}</td>`).join('')}${bv ? `<td class="n bono">${QZ(bonoT)}</td>` : ''}<td class="n">${QZ(totM)}</td><td colspan="5">${sems.length ? `<span class="rsmall">incluye ${QZ(semT)} de pago semanal</span>` : ''}</td></tr></tfoot></table></div>`;
  if (sems.length) h += plSemanal(mes, sems.map(x => x.p), edita);
  h += `<div class="note">Cada quincena lleva su <b>salario</b>, sus <b>horas extra</b> (solo oficina) y su <b>comisión</b>; el <b>total</b> de cada quincena es lo que se le paga ese día y el <b>total del mes</b> suma las dos${bv ? ' más la <b>bonificación</b>' : ''}${sems.length ? ' más el pago semanal' : ''}. ${bv ? 'La <b>bonificación</b> es solo de este mes y no la recibe el personal de martes y sábado. ' : ''}${canPlanilla() ? '<b>Salario mensual</b>: lo asignas tú (o Gerencia) y sirve de guía (en gris se ve la mitad sugerida para cada quincena). ' : 'El <b>salario mensual</b> lo asigna Gerencia; en gris se ve la mitad sugerida por quincena. '}${edita ? 'Escribe el monto y pasa a la siguiente celda con Enter o Tab: se guarda solo. ' : ''}Los días, tardanzas y horas extra salen de lo que cada persona marca en la app. Toca a una persona para ver su detalle.</div>`;
  return `<div class="plwrap">${h}</div>`;
}
// Extensión de la planilla: pago semanal de quienes trabajan solo martes y sábado
const DD_I = { ok: '✓', tarde: '⏰', falta: '✕', perm: '📝' };
const DD_T = { ok: 'Vino', tarde: 'Vino tarde', falta: 'No marcó', perm: 'Permiso' };
const rangoTxt = w => { const a = new Date(w.ini + 'T12:00:00'), b = new Date(w.fin + 'T12:00:00'); return `${a.getDate()}–${b.getDate()} ${MESES[b.getMonth()]}`; };
function plSemanal(mes, gente, edita) {
  const ws = semanasMes(mes), hoy = nowParts().day, dd = sid => ((((S.plAtt || {})[mes] || {}).per || {})[sid] || {}).dd || {};
  let h = `<div class="h3 plsemh" id="plsem">📅 Pago semanal · martes y sábado <span>${gente.length}</span></div>
  <div class="rsmall" style="margin:0 2px 8px">Para quienes tienen horario de solo martes y/o sábado. Se les paga por día trabajado: <b>días a pagar × pago por día + comisión</b>. Los días se sugieren con lo que marcaron en la app (en gris); escribe otro número si hace falta. Al pagarles, toca <b>Marcar pagado</b>.</div>
  <div class="plgridw plsemw"><table class="plgrid plsem"><thead><tr><th class="stk">Colaborador · semana</th><th>Días que le tocaban</th><th class="n">Días a pagar</th><th class="n">Pago por día</th><th class="n">Comisión (Q)</th><th class="n">Total semana</th><th>Pagado</th></tr></thead><tbody>`;
  let tot = 0, pag = 0;
  for (const p of gente) {
    const t = diaOf(p.id), st = semTot(mes, p.id), sp = semPagado(mes, p.id), a = dd(p.id); tot += st; pag += sp;
    const tarifa = diaC(p.id) + (t == null && salOf(p.id) != null ? `<small class="rsmall" style="display:block;line-height:1.2">salario mensual ${QZ(salOf(p.id))}</small>` : '');
    h += `<tr class="semp"><td class="stk"><button class="plwho" data-plp="${p.id}">${av(dirP(p.id))}<span><b>${esc(nomC(p))}</b><small>${esc(p.cod || '')} · ${esc(plGrupo(p))}</small></span></button></td><td colspan="2" class="at">Horario: ${esc((horSem(p) || {}).n || '')}${t == null ? ' · <b class="w">falta el pago por día →</b>' : ''}</td><td class="n sal">${tarifa}</td><td></td><td class="n tot">${QZ(st)}</td><td class="at">${sp > 0 && ws.some(w => w.fin < hoy) && ws.filter(w => w.fin < hoy).every(w => semVal(mes, p.id, w).r.pag || !semVal(mes, p.id, w).tot) ? `<b class="okc">✓ Al día</b> · pagado ${QZ(sp)}` : `pagado ${QZ(sp)}`}</td></tr>`;
    for (const w of ws) {
      const v = semVal(mes, p.id, w), r = v.r, k = `${p.id}|${w.k}`;
      const dias = w.dias.map(d => { const e = a[d] || (d >= hoy ? '' : d < INICIO_OFICIAL ? '' : 'falta'); return `<span class="sdd ${e}" title="${DD_T[e] || (d >= hoy ? 'Aún no llega' : '')}">${niceDate(d).replace(/ [a-z]+$/, '')} ${DD_I[e] || '·'}</span>`; }).join('');
      const inp = (f, val, ph) => edita ? `<input class="plc" data-plw="${k}|${f}" inputmode="decimal" value="${val == null ? '' : f === 'd' ? val : QZ(val).slice(1)}" placeholder="${ph}">` : `<span class="${val == null ? 'nil' : ''}">${val == null ? (f === 'd' ? ph : '—') : f === 'd' ? val : QZ(val)}</span>`;
      const pg = r.pag ? (edita ? `<button class="st g" data-semnopag="${k}" style="border:0;cursor:pointer" title="Toca dos veces para quitar">✓ Pagado ${r.pagDia ? niceDate(r.pagDia).replace(/^\S+ /, '') : ''}</button>` : `<span class="st g">✓ Pagado ${r.pagDia ? niceDate(r.pagDia).replace(/^\S+ /, '') : ''}</span>`)
        : edita ? `<button class="st b" data-sempag="${k}" style="border:0;cursor:pointer">Marcar pagado</button>` : '<span class="nil">pendiente</span>';
      h += `<tr class="${r.pag ? 'spag' : ''}"><td class="stk wk">Semana ${w.n}<small>${rangoTxt(w)}</small></td><td class="at">${dias}</td><td class="n">${inp('d', r.d, String(v.d))}</td><td class="n">${v.t == null ? '<span class="nil">—</span>' : QZ(v.t)}</td><td class="n">${inp('com', r.com, '0.00')}</td><td class="n tot" data-semtot="${k}">${v.tot ? QZ(v.tot) : '—'}</td><td>${pg}</td></tr>`;
    }
  }
  h += `</tbody><tfoot><tr><td class="stk">Total pago semanal</td><td colspan="4"></td><td class="n">${QZ(tot)}</td><td>pagado ${QZ(pag)}</td></tr></tfoot></table></div>`;
  return h;
}
// Pago por día (solo Gerencia)
async function plDia(inp) {
  const sid = inp.dataset.pldia, v = numQ(inp.value);
  if (Number.isNaN(v)) { inp.classList.add('bad'); return toast('Escribe solo números, por ejemplo 150'); }
  inp.classList.remove('bad'); inp.value = v == null ? '' : QZ(v).slice(1); if (v === diaOf(sid)) return;
  inp.classList.add('sv');
  try { await setDoc(D('salarios', 'base'), { s: { [sid]: { d: v, por: S.me.id, en: serverTimestamp() } } }, { merge: true }); inp.classList.remove('sv'); inp.classList.add('ok'); setTimeout(() => inp.classList.remove('ok'), 900); }
  catch (e) { console.error(e); inp.classList.remove('sv'); inp.classList.add('bad'); toast('No se pudo guardar: ' + (e.code || e.message)); }
}
// Días a pagar o comisión de una semana
async function plSem(inp) {
  const [sid, wk, f] = inp.dataset.plw.split('|'), mes = S.plMes, r = semFila(mes, sid)[wk] || {};
  let v = numQ(inp.value);
  if (f === 'd' && v != null && !Number.isNaN(v) && (v * 2 !== Math.round(v * 2) || v > 7)) v = NaN;
  if (Number.isNaN(v)) { inp.classList.add('bad'); return toast(f === 'd' ? 'Escribe cuántos días (por ejemplo 2, o 1.5 por medio día)' : 'Escribe solo números, por ejemplo 75'); }
  inp.classList.remove('bad'); inp.value = v == null ? '' : f === 'd' ? v : QZ(v).slice(1);
  if (v === (r[f] ?? null)) return;
  inp.classList.add('sv');
  try {
    await setDoc(D('planilla', mes), { s: { [sid]: { [wk]: { [f]: v, por: S.me.id, en: serverTimestamp() } } } }, { merge: true });
    inp.classList.remove('sv'); inp.classList.add('ok'); setTimeout(() => inp.classList.remove('ok'), 900);
  } catch (e) { console.error(e); inp.classList.remove('sv'); inp.classList.add('bad'); toast('No se pudo guardar: ' + (e.code || e.message)); }
}
async function plSemPagar(key, pagar) {
  const [sid, wk] = key.split('|'), mes = S.plMes, w = semanasMes(mes).find(x => x.k === wk); if (!w) return;
  const v = semVal(mes, sid, w), n = first((S.staff[sid] || {}).n || '');
  if (pagar && v.t == null && v.d > 0) return toast(`Falta el pago por día de ${n} (lo asigna Gerencia)`);
  if (!pagar) { S.plConf = S.plConf || {}; const c = 'np' + key; if (!(S.plConf[c] && Date.now() - S.plConf[c] < 8000)) { S.plConf[c] = Date.now(); return toast('Toca otra vez para quitar el pagado'); } delete S.plConf[c]; }
  const dat = pagar ? { pag: true, pagDia: nowParts().day, d: v.d, t: v.t, por: S.me.id, en: serverTimestamp() } : { pag: false, pagDia: null, t: null, por: S.me.id, en: serverTimestamp() };
  try { await setDoc(D('planilla', mes), { s: { [sid]: { [wk]: dat } } }, { merge: true }); toast(pagar ? `Semana ${w.n} pagada · ${n} · ${QZ(v.tot)}` : `Semana ${w.n} de ${n} vuelve a pendiente`); }
  catch (e) { console.error(e); toast('No se pudo guardar: ' + (e.code || e.message)); }
}
// Salario mensual (solo Gerencia)
async function plSalario(inp) {
  const sid = inp.dataset.plsal, v = numQ(inp.value);
  if (Number.isNaN(v)) { inp.classList.add('bad'); return toast('Escribe solo números, por ejemplo 3200'); }
  inp.classList.remove('bad'); inp.value = v == null ? '' : QZ(v).slice(1); if (v === salOf(sid)) return;
  inp.classList.add('sv');
  try { await setDoc(D('salarios', 'base'), { s: { [sid]: { m: v, por: S.me.id, en: serverTimestamp() } } }, { merge: true }); inp.classList.remove('sv'); inp.classList.add('ok'); setTimeout(() => inp.classList.remove('ok'), 900); }
  catch (e) { console.error(e); inp.classList.remove('sv'); inp.classList.add('bad'); toast('No se pudo guardar: ' + (e.code || e.message)); }
}
// Llena las quincenas vacías con la mitad del salario (a quien está dado de baja no: su último pago se escribe a mano)
// Bonificación para todos (menos martes y sábado): mismo monto, se puede quitar a quien no le toque
function plBonoSheet(sh) {
  const mes = sh.mes, xs = plGente(mes).filter(p => !esSemanal(p) && !esBaja(p)), sel = new Set(sh.sel);
  let lista = '', g0 = null;
  for (const p of xs) { const g = plGrupo(p), b = plFila(mes, p.id).bono; if (g !== g0) { g0 = g; lista += `<div class="ahd gh" style="margin:10px 2px 2px"><span>${esc(g)}</span></div>`; } lista += `<label class="urow"><div style="flex:1;min-width:0"><b>${esc(nomC(p))}</b><small>${esc(p.puesto || PUESTOS[ptoOf(p)].l)}${b != null ? ` · ya tiene ${QZ(b)}` : ''}</small></div><input type="checkbox" data-bonopick="${p.id}" ${sel.has(p.id) ? 'checked' : ''}></label>`; }
  const nSem = plGente(mes).filter(p => esSemanal(p) && !esBaja(p)).length;
  return sheetWrap(`<h4>🎁 Bonificación · ${mesTxt(mes)}</h4><div class="sub">Se suma al <b>total del mes</b> de cada persona, aparte de su salario. Va para todos menos el personal de martes y sábado${nSem ? ` (${nSem} ${nSem === 1 ? 'persona' : 'personas'})` : ''}. Después puedes cambiar el monto de alguien en su celda.</div>
  <label class="lbl">Monto para cada persona</label><input id="bono_m" class="fin" inputmode="decimal" placeholder="Q0.00" value="${esc(sh.m || '')}">
  <div class="ahd gh" style="margin:12px 2px 2px"><span>Quiénes la reciben · <b id="bono_n">${sel.size}</b> de ${xs.length}</span><button class="lnk" data-bonotodos>${sel.size === xs.length ? 'Quitar a todos' : 'Marcar a todos'}</button></div>
  <div class="placc">${lista}</div>
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-bonook ${S.busy ? 'disabled' : ''}>${S.busy ? 'Guardando…' : 'Poner bonificación'}</button><button class="wide ghost" data-close>Cancelar</button>`);
}
function e_bonoN() { const n = $('#bono_n'); if (n) n.textContent = document.querySelectorAll('[data-bonopick]:checked').length; }
async function plBonoGuardar() {
  const sh = S.sheet, m = numQ(($('#bono_m') || {}).value);
  sh.m = ($('#bono_m') || {}).value || '';
  sh.sel = [...document.querySelectorAll('[data-bonopick]')].filter(x => x.checked).map(x => x.dataset.bonopick);
  if (m == null || Number.isNaN(m) || !m) { sh.err = 'Escribe el monto, por ejemplo 500'; return render(); }
  if (!sh.sel.length) { sh.err = 'Marca al menos a una persona'; return render(); }
  S.busy = true; sh.err = null; render();
  try {
    await setDoc(D('planilla', sh.mes), { p: Object.fromEntries(sh.sel.map(sid => [sid, { bono: m, por: S.me.id, en: serverTimestamp() }])) }, { merge: true });
    S.busy = false; S.sheet = null; render(); toast(`🎁 Bonificación de ${QZ(m)} puesta a ${sh.sel.length} ${sh.sel.length === 1 ? 'persona' : 'personas'}`);
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}
async function plLlenar(q) {
  const mes = S.plMes, xs = plGente(mes).filter(p => !esSemanal(p) && !esBaja(p) && salOf(p.id) != null && plFila(mes, p.id)[q] == null);
  if (!xs.length) return toast('No hay celdas vacías con salario asignado');
  if (!confirmarPl(xs.length, q)) return;
  try { await setDoc(D('planilla', mes), { p: Object.fromEntries(xs.map(p => [p.id, { [q]: Math.round(salOf(p.id) / 2 * 100) / 100, por: S.me.id, en: serverTimestamp() }])) }, { merge: true }); toast(`${xs.length} ${xs.length === 1 ? 'celda llenada' : 'celdas llenadas'} con la mitad del salario`); }
  catch (e) { console.error(e); toast('No se pudo llenar: ' + (e.code || e.message)); }
}
const confirmarPl = (n, q) => { S.plConf = S.plConf || {}; const k = S.plMes + q; if (S.plConf[k] && Date.now() - S.plConf[k] < 8000) { delete S.plConf[k]; return true; } S.plConf[k] = Date.now(); toast(`Toca otra vez para llenar ${n} ${n === 1 ? 'celda vacía' : 'celdas vacías'} de la ${q === 'q1' ? '1ª' : '2ª'} quincena`); return false; };
// Guarda una celda de la planilla al salir de ella
async function plCelda(inp) {
  const [sid, k] = inp.dataset.plc.split('|'), mes = S.plMes, r = plFila(mes, sid);
  let v;
  if (k === 'nx') { v = inp.value.trim().slice(0, 120) || null; if (v === (r.nx || null)) return; }
  else { v = numQ(inp.value); if (Number.isNaN(v)) { inp.classList.add('bad'); toast('Escribe solo números, por ejemplo 1500 o 1,500.00'); return; } inp.classList.remove('bad'); if (v === gv(r, k)) { inp.value = v == null ? '' : QZ(v).slice(1); return; } inp.value = v == null ? '' : QZ(v).slice(1); }
  inp.classList.add('sv');
  // Si había comisión u horas extra del mes (forma anterior), pasan a esta celda de la 2ª quincena
  const dat = { [k]: v, por: S.me.id, en: serverTimestamp() }; if (LEGADO[k]) dat[LEGADO[k]] = null;
  try {
    await setDoc(D('planilla', mes), { p: { [sid]: dat } }, { merge: true });
    inp.classList.remove('sv'); inp.classList.add('ok'); setTimeout(() => inp.classList.remove('ok'), 900);
    const rr = { ...plFila(mes, sid), ...dat }, p = S.staff[sid], t = document.querySelector(`[data-pltot="${sid}"]`); if (t) t.textContent = plTot(rr, p, mes) ? QZ(plTot(rr, p, mes)) : '—';
    const q = Object.keys(QF).find(x => QF[x].includes(k)), tq = q && document.querySelector(`[data-plrow="${sid}"] [data-pltq="${q}"]`); if (tq) tq.textContent = totQ(rr, q) ? QZ(totQ(rr, q)) : '—';
  } catch (e) { console.error(e); inp.classList.remove('sv'); inp.classList.add('bad'); toast('No se pudo guardar: ' + (e.code || e.message)); }
}

function plPagoSheet(sh) {
  const p = S.staff[sh.sid] || {}, r = plFila(sh.mes, sh.sid), a = (((S.plAtt || {})[sh.mes] || {}).per || {})[sh.sid], v = k => sh.f && sh.f[k] != null ? sh.f[k] : (k === 'nx' ? (r.nx || '') : gv(r, k) ?? '');
  const xmin = a ? a.q1.xmin + a.q2.xmin : 0, base = salOf(sh.sid) ?? ((r.q1 || 0) + (r.q2 || 0)), ref = xmin && base ? base / 30 / 8 * (xmin / 60) : 0, ext = needsExtraAut(p) || !!hxOf(r);
  const inp = (k, l) => `<label class="lbl">${l}</label><input id="pl_${k}" class="fin" inputmode="decimal" placeholder="Q0.00" value="${esc(v(k))}">`;
  const bloque = (q, l) => `<div class="plq"><div class="plqt">${l}</div>${inp(QF[q][0], 'Salario')}${a && !isSup(p) && qEmpezo(sh.mes, q) ? `<small>${attTx(a[q], isFlex(p)) || 'sin marcas'}${a[q].sinSal ? ` · ${a[q].sinSal} sin salida` : ''}${a[q].porJefe ? ` · ${a[q].porJefe} salida${a[q].porJefe > 1 ? 's' : ''} marcada${a[q].porJefe > 1 ? 's' : ''} por su jefe` : ''}</small>` : ''}${ext ? inp(QF[q][1], 'Horas extra') : ''}${inp(QF[q][2], 'Comisión')}<div class="plqtot">Total ${q === 'q1' ? '1ª' : '2ª'}: <b>${QZ(totQ(r, q))}</b></div></div>`;
  const sem = esSemanal(p);
  return sheetWrap(`<h4>${esc(nomC(p))}</h4><div class="sub">${esc(p.cod || 'sin código')} · ${esc(plGrupo(p))} · ${mesTxt(sh.mes)}${salOf(sh.sid) != null && !sem ? ` · salario ${QZ(salOf(sh.sid))}` : ''}${sem && diaOf(sh.sid) != null ? ` · ${QZ(diaOf(sh.sid))} por día` : ''}${p.nc ? '' : ' · <span style="color:var(--warn)">aún no llena su nombre completo</span>'}</div>
  ${sem ? `<div class="note" style="margin-top:0">📅 Tiene horario de martes y sábado: se le paga <b>por semana</b>. Este mes lleva <b>${QZ(semPagado(sh.mes, sh.sid))}</b> pagado de <b>${QZ(semTot(sh.mes, sh.sid))}</b>. Los días y comisiones de cada semana se llenan en <b>Pago semanal</b>, debajo de la planilla.</div><button class="wide ghost" data-close>Cerrar</button>` : `
  <div class="plqs">${bloque('q1', '1ª quincena (1–15)')}${bloque('q2', `2ª quincena (16–${finMes(sh.mes).slice(8)})`)}</div>
  ${xmin ? `<div class="rsmall" style="margin:-4px 0 8px">🌙 Registró ${hmin(xmin)} de horas extra este mes (1ª: ${hmin(a.q1.xmin || 0)} · 2ª: ${hmin(a.q2.xmin || 0)})${ref ? ` · referencia: ${QZ(ref)} (salario ÷ 30 ÷ 8 × horas)` : ''}</div>` : ''}
  ${ext ? `<label class="lbl">Motivo o quién autorizó las horas extra <span style="font-weight:400;color:#737373">(opcional)</span></label><input id="pl_nx" class="fin" maxlength="120" value="${esc(v('nx'))}" placeholder="Ej.: Evento en Utz Ulew, autorizó Astrid">` : ''}
  ${bonoVer(sh.mes) ? `<div class="plq"><div class="plqt">🎁 Bonificación de ${MESES_PL[+sh.mes.slice(5, 7) - 1].toLowerCase()}</div>${inp('bono', 'Monto')}</div>` : ''}
  <div class="plqtot big">Total del mes: <b>${QZ(plTot(r, p, sh.mes))}</b></div>
  ${r.por ? `<div class="rsmall" style="margin:2px 0 8px">Última vez lo escribió <b>${esc(dirP(r.por).n)}</b> ${r.en ? ago(tsMs(r.en)) : ''}</div>` : ''}
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}
  ${canPlanilla() ? `<button class="wide" data-plsave ${S.busy ? 'disabled' : ''}>${S.busy ? 'Guardando…' : 'Guardar'}</button>` : ''}<button class="wide ghost" data-close>${canPlanilla() ? 'Cancelar' : 'Cerrar'}</button>`}`);
}
async function plGuardar() {
  const sh = S.sheet, g = id => { const el = $('#' + id); return el ? el.value : null; }, ks = [...QF.q1, ...QF.q2, 'bono'];
  const r = plFila(sh.mes, sh.sid), f = {}; sh.f = {};
  for (const k of ks) { const raw = g('pl_' + k); if (raw == null) { f[k] = gv(r, k); continue; } sh.f[k] = raw; f[k] = numQ(raw); }
  const nxRaw = g('pl_nx'), nx = nxRaw == null ? (r.nx || '') : nxRaw.trim().slice(0, 120); sh.f.nx = nx;
  if (ks.some(k => Number.isNaN(f[k]))) { sh.err = 'Escribe solo números, por ejemplo 1500 o 1,500.00'; return render(); }
  S.busy = true; sh.err = null; render();
  try {
    await setDoc(D('planilla', sh.mes), { p: { [sh.sid]: { ...f, hx: null, com: null, nx: nx || null, por: S.me.id, en: serverTimestamp() } } }, { merge: true });
    S.busy = false; S.sheet = null; render(); toast(`Guardado · ${first((S.staff[sh.sid] || {}).n)}`);
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}

// Quién maneja la planilla (solo Gerencia lo cambia)
function plAccSheet(sh) {
  const ed = new Set(sh.sids), ve = new Set(sh.ver), gente = Object.values(S.staff).filter(p => p.active !== false && p.role !== 'admin').sort((a, b) => a.n.localeCompare(b.n));
  const fila = p => `<div class="urow">${av(dirP(p.id))}<div style="flex:1;min-width:0"><b>${esc(p.n)}</b><small>${esc(p.puesto || (ROLES[p.role] || {}).l)}</small></div><select class="placsel" data-placp="${p.id}">${opt('', 'Sin acceso', ed.has(p.id) ? 'e' : ve.has(p.id) ? 'v' : '')}${opt('e', 'Llena', ed.has(p.id) ? 'e' : ve.has(p.id) ? 'v' : '')}${opt('v', 'Solo ve', ed.has(p.id) ? 'e' : ve.has(p.id) ? 'v' : '')}</select></div>`;
  return sheetWrap(`<h4>Acceso a la planilla</h4><div class="sub"><b>Llena:</b> escribe los montos (encargada de pagos). <b>Solo ve:</b> ve montos y asistencia para revisar y cuadrar cuentas (Contabilidad). Tú siempre tienes acceso.</div>
  <div class="placc">${gente.map(fila).join('')}</div>
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-placcsave ${S.busy ? 'disabled' : ''}>Guardar</button><button class="wide ghost" data-close>Cancelar</button>`);
}
async function plAccGuardar() {
  const sh = S.sheet, sel = [...document.querySelectorAll('[data-placp]')], sids = sel.filter(x => x.value === 'e').map(x => x.dataset.placp).slice(0, 10), ver = sel.filter(x => x.value === 'v').map(x => x.dataset.placp).slice(0, 10);
  S.busy = true; render();
  try { await setDoc(D('meta', 'planillaAcceso'), { sids, ver, por: S.me.id, en: serverTimestamp() }); S.busy = false; S.sheet = null; render(); toast('Acceso a la planilla actualizado'); }
  catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}

// Asignar de una vez los códigos de la lista inicial a quien todavía no tiene
function plCodMatch() {
  const libres = Object.values(S.staff).filter(p => !p.cod && p.active !== false), usados = new Set(Object.values(S.staff).map(p => p.cod).filter(Boolean)), tomados = new Set(), ok = [], sin = [];
  const tienda = cod => { const px = cod.split('-')[1]; return Object.keys(COD_PREFIJO).find(k => COD_PREFIJO[k] === px); };
  for (const [cod, n] of CODIGOS_INI) {
    if (usados.has(cod)) continue;
    const pool = libres.filter(p => !tomados.has(p.id)), st = tienda(cod);
    let m = pool.filter(p => norm(p.n).trim() === norm(n).trim());
    if (m.length !== 1) m = pool.filter(p => sameN(p.n, n));
    if (m.length !== 1) m = pool.filter(p => norm(first(p.n)) === norm(first(n)) && (cod.includes('-FUN-') ? p.role === 'fundador' : p.store === st));
    if (m.length === 1) { tomados.add(m[0].id); ok.push({ cod, n, p: m[0] }); } else sin.push({ cod, n });
  }
  return { ok, sin };
}
function plCodSheet() {
  const { ok, sin } = plCodMatch();
  return sheetWrap(`<h4>Asignar códigos</h4><div class="sub">Con la lista de la hoja de planilla</div>
  ${ok.length ? `<div class="h3" style="margin-top:4px">Se van a asignar <span>${ok.length}</span></div><div class="lcard">${ok.map(x => `<div class="lrow">${av(dirP(x.p.id))}<div style="flex:1;min-width:0"><b>${esc(x.p.n)}</b><small>${esc(storeN(x.p.store))}${norm(x.p.n) !== norm(x.n) ? ` · en la hoja: ${esc(x.n)}` : ''}</small></div><span class="st g">${esc(x.cod)}</span></div>`).join('')}</div>` : '<div class="note">No hay códigos nuevos que asignar.</div>'}
  ${sin.length ? `<div class="h3">No los encontré en la app <span>${sin.length}</span></div><div class="rsmall" style="margin:0 2px 8px">${sin.map(x => `${esc(x.n)} (${esc(x.cod)})`).join(' · ')}<br>Asígnaselos a mano en Personas → editar, o créales su usuario.</div>` : ''}
  ${ok.length ? `<button class="wide" data-plcodok ${S.busy ? 'disabled' : ''}>Asignar ${ok.length} códigos</button>` : ''}<button class="wide ghost" data-close>Cerrar</button>`);
}
async function plCodGuardar() {
  const { ok } = plCodMatch(); if (!ok.length) return;
  S.busy = true; render();
  try { const b = writeBatch(db); ok.forEach(x => b.update(D('staff', x.p.id), { cod: x.cod })); await b.commit(); ok.forEach(x => { S.staff[x.p.id].cod = x.cod; }); S.busy = false; S.sheet = null; render(); toast(`${ok.length} códigos asignados`); }
  catch (e) { console.error(e); S.busy = false; render(); toast('No se pudieron asignar: ' + (e.code || e.message)); }
}

// Asignación automática: al entrar Gerencia o Sistemas, toda persona activa sin código recibe uno.
// Primero el de la lista de la hoja (si su nombre coincide); si no, el siguiente libre de su tienda.
let autoCodHecho = false;
async function autoCodigos() {
  if (autoCodHecho || !canUsers()) return; autoCodHecho = true;
  try {
    const { ok } = plCodMatch(), asig = ok.map(x => ({ id: x.p.id, cod: x.cod })), tomados = new Set(asig.map(x => x.id));
    for (const x of asig) S.staff[x.id].cod = x.cod;
    for (const p of Object.values(S.staff).filter(p => p.active !== false && !p.cod && !tomados.has(p.id)).sort((a, b) => tsMs(a.createdAt) - tsMs(b.createdAt))) {
      const cod = codSugerido(p.store, p.role); p.cod = cod; asig.push({ id: p.id, cod });
    }
    if (!asig.length) return;
    const b = writeBatch(db); asig.forEach(x => b.update(D('staff', x.id), { cod: x.cod })); await b.commit();
    rerender(); toast(`Se ${asig.length === 1 ? 'asignó 1 código' : `asignaron ${asig.length} códigos`} de colaborador`);
  } catch (e) { console.error('autoCodigos', e); autoCodHecho = false; }
}

// Descarga para Excel (CSV con acentos)
function plCsv() {
  const mes = S.plMes, att = ((S.plAtt || {})[mes] || {}).per || {}, c = v => `"${String(v ?? '').replace(/"/g, '""')}"`, n2 = v => v ?? '';
  const rows = [['Código', 'Nombre completo', 'Puesto', 'Tienda / área', 'Salario mensual', '1ª quincena: salario', '1ª quincena: horas extra', '1ª quincena: comisión', 'Total 1ª quincena', '2ª quincena: salario', '2ª quincena: horas extra', '2ª quincena: comisión', 'Total 2ª quincena', 'Bonificación', 'Pago semanal', 'Total del mes', 'Motivo horas extra', 'Días 1ª', 'Tarde 1ª', 'Sin marcar 1ª', 'Días 2ª', 'Tarde 2ª', 'Sin marcar 2ª', 'Horas extra registradas', 'Escribió']];
  for (const p of plGente()) {
    const r = plFila(mes, p.id), a = att[p.id] || { q1: {}, q2: {} }, sem = esSemanal(p), x = isSup(p) ? ['', '', '', '', '', '', ''] : [a.q1.dias || 0, a.q1.tarde || 0, a.q1.sinEnt || 0, a.q2.dias || 0, a.q2.tarde || 0, a.q2.sinEnt || 0, ((a.q1.xmin || 0) + (a.q2.xmin || 0)) ? hmin((a.q1.xmin || 0) + (a.q2.xmin || 0)) : ''];
    const qs = q => sem ? ['', '', '', ''] : [...QF[q].map(k => n2(gv(r, k))), totQ(r, q) || ''];
    rows.push([p.cod || '', nomC(p), p.puesto || PUESTOS[ptoOf(p)].l, plGrupo(p), sem ? (diaOf(p.id) != null ? `${diaOf(p.id)} por día` : '') : salOf(p.id) ?? '', ...qs('q1'), ...qs('q2'), n2(r.bono), sem ? semTot(mes, p.id) : '', plTot(r, p, mes) || '', r.nx || '', ...x, r.por ? dirP(r.por).n : '']);
  }
  const sems = plGente().filter(esSemanal);
  if (sems.length) {
    rows.push([], ['PAGO SEMANAL (martes y sábado)'], ['Código', 'Nombre completo', 'Semana', 'Del', 'Al', 'Días que le tocaban', 'Días que marcó', 'Días a pagar', 'Pago por día', 'Comisión', 'Total semana', 'Pagado el']);
    for (const p of sems) for (const w of semanasMes(mes)) { const v = semVal(mes, p.id, w); rows.push([p.cod || '', nomC(p), `Semana ${w.n}`, w.ini, w.fin, w.dias.length, semAsist(mes, p.id, w), v.d, v.t ?? '', v.com || '', v.tot || '', v.r.pag ? (v.r.pagDia || 'sí') : '']); }
  }
  const blob = new Blob(['﻿' + rows.map(r => r.map(c).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Planilla-${mes}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* Gente a cargo de un jefe (su área, sin jefes ni Gerencia). Desde Gestión → Personal la jefa de Ventas la cambia de tienda. */
const teamGente = () => Object.values(S.staff).filter(p => p.active !== false && !isSup(p) && canGrant(p.id));
/* ===== Gestión → Puestos: el puesto real de cada persona (encargada, asesora, martes y sábado, oficina…) =====
   staff.pto guarda el puesto; al cambiarlo se ajustan el texto del puesto y el rol en la app (staff, directory y uids). */
// Al confirmar, Gerencia también confirma su propio puesto (Administrador), sin cambiar su rol
const ptoSinConf = () => Object.values(S.staff).filter(p => p.active !== false && !p.pto && (ptoEditable(p) || (isAdmin() && p.id === S.me.id && ptoOf(p) === 'administrador')));
function viewPuestos() {
  // Gerencia y Sistemas ven a todos (también a los desactivados, para reactivarlos); la jefa de Ventas, a su gente
  const gente = Object.values(S.staff).filter(p => canUsers() || (p.active !== false && canGrant(p.id))), falta = ptoSinConf().length;
  const tiendas = Object.values(S.stores).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  const cnt = k => gente.filter(p => p.active !== false && ptoOf(p) === k).length;
  let h = `<div><div class="note" style="margin:0 0 10px">Toca a una persona para ver su ficha${canUsers() ? ' (tienda, código, PIN)' : ' y cambiarla de tienda'}. A la derecha eliges su <b>puesto</b>: le da su rol en la app y dice cómo se le paga (<b>martes y sábado</b> por semana, los demás por quincena).${falta ? ` <b>${falta}</b> ${falta === 1 ? 'tiene' : 'tienen'} un puesto sugerido sin confirmar (en gris).` : ''}</div>`;
  h += `<div class="kpis2 plk" style="margin-bottom:10px">${PUESTOS_TIENDA.map(k => `<div><b>${cnt(k)}</b><span>${esc(PUESTOS[k].l)}</span></div>`).join('')}</div>`;
  if (falta) h += `<button class="wide ghost" data-ptoconf style="margin:0 0 6px"${S.busy ? ' disabled' : ''}>✓ Confirmar ${falta === 1 ? 'el sugerido' : `los ${falta} sugeridos`} como está${falta === 1 ? '' : 'n'}</button>`;
  // Los desactivados no se mezclan con el equipo: van juntos, plegados, al final
  const act = gente.filter(p => p.active !== false), off = gente.filter(p => p.active === false).sort((a, b) => a.n.localeCompare(b.n));
  const grupos = [...tiendas.map(s => ({ id: s.id, n: s.n, of: s.id === 'of' || s.id === 'ol', ppl: act.filter(p => p.store === s.id) })), { id: '?', of: true, n: 'Sin tienda', ppl: act.filter(p => !S.stores[p.store]) }];
  const orden = Object.keys(PUESTOS).reverse();
  const fila = p => {
      const k = ptoOf(p), ed = ptoEditable(p), ops = ptoOpciones();
      const ctl = !ed ? `<span class="st p">${esc(PUESTOS[k].l)}</span>` : `<select class="fin ptosel" data-ptosel="${p.id}" style="width:auto;max-width:52%;margin:0${p.pto ? '' : ';color:#8a8d91'}"${S.busy ? ' disabled' : ''}>${(ops.includes(k) ? ops : [k, ...ops]).map(x => opt(x, PUESTOS[x].l, k)).join('')}</select>`;
      const off = p.active === false, abre = canUsers() ? (!isAdmin() && isSup(p) ? '' : `data-uedit="${p.id}"`) : canGrant(p.id) ? `data-tmp="${p.id}"` : '';
      return `<div class="urow${off ? ' off' : ''}"><button class="pwho" ${abre}${abre ? '' : ' disabled'}>${av(dirP(p.id))}<div style="flex:1;min-width:0"><b>${esc(p.n)}</b><small>${off ? `${esc(PUESTOS[k].l)} · ${esc(S.stores[p.store] ? storeN(p.store) : 'sin tienda')}` : `${p.cod ? esc(p.cod) + ' · ' : ''}${isSup(p) ? 'no marca' : esc((horP(p) || {}).n || 'sin horario')}${p.pto || !ed ? '' : ' · sugerido'}`}</small></div></button>${off ? '<span class="st p">desactivado</span>' : ctl}</div>`;
  };
  for (const g of grupos) {
    if (!g.ppl.length) continue;
    const ppl = g.ppl.sort((a, b) => orden.indexOf(ptoOf(a)) - orden.indexOf(ptoOf(b)) || a.n.localeCompare(b.n));
    const enc = ppl.filter(p => ptoOf(p) === 'encargada');
    const chip = g.of ? '' : enc.length === 1 ? `<span class="st g">👑 ${esc(first(enc[0].n))}</span>` : enc.length ? `<span class="st y">⚠️ ${enc.length} encargadas</span>` : '<span class="st y">⚠️ Sin encargada</span>';
    h += `<div class="gh" style="margin:14px 2px 6px;display:flex;align-items:center;gap:8px"><span style="flex:1">${esc(g.n)} · ${ppl.length}</span>${chip}</div>`;
    h += ppl.map(fila).join('');
  }
  if (off.length) h += `<button class="offhead" data-peroff><span>🚫 Desactivados · ${off.length}</span><small>${S.perOffAb ? 'Ocultar' : 'Ya no pueden entrar. Toca para verlos'}</small><i>${S.perOffAb ? '▴' : '▾'}</i></button>${S.perOffAb ? `<div class="offlist">${off.map(fila).join('')}<div class="rsmall" style="margin:6px 2px 0">Para volver a activar a alguien, toca su nombre y elige <b>Reactivar usuario</b>.</div></div>` : ''}`;
  return h + `<div class="note">${isAdmin() ? 'La <b>Administradora de planilla</b> no marca entrada ni salida, ve la planilla y asigna salarios. Tu propio puesto se cambia tocando tu nombre.' : 'Si alguien de tu equipo pasa a otra área, pídelo a Gerencia.'}</div></div>`;
}
async function guardaPtos(lista) {
  S.busy = true; render();
  try {
    for (let i = 0; i < lista.length; i += 150) {
      const b = writeBatch(db);
      for (const [sid, k] of lista.slice(i, i + 150)) {
        const p = S.staff[sid], P = PUESTOS[k], puesto = ptoTxt(k, p.puesto), dep = isAdmin() && P.dept && P.dept !== p.dept ? { dept: P.dept } : {};
        b.update(D('staff', sid), { pto: k, puesto, role: P.role, ...dep });
        b.set(D('directory', sid), { puesto, role: P.role }, { merge: true });
        if (p.active !== false && p.authUid && (p.role !== P.role || dep.dept)) b.set(D('uids', p.authUid), { role: P.role, ...dep }, { merge: true });
        // Aviso a la persona si su puesto cambia de verdad (confirmar "asesora" a quien ya lo era no avisa)
        if (sid !== S.me.id && p.active !== false && p.pto !== k && (PTO_AVISA.has(k) || p.role !== P.role))
          b.set(doc(C('avisos')), { to: sid, from: S.me.id, type: 'puesto', post: null, c: false, tx: puesto.slice(0, 140), at: serverTimestamp(), read: false, sent: false });
      }
      await b.commit();
      for (const [sid, k] of lista.slice(i, i + 150)) {
        const P = PUESTOS[k], ch = { pto: k, puesto: ptoTxt(k, S.staff[sid].puesto), role: P.role, ...(isAdmin() && P.dept ? { dept: P.dept } : {}) };
        Object.assign(S.staff[sid], ch); const d = S.dir.find(x => x.id === sid); if (d) Object.assign(d, { puesto: ch.puesto, role: ch.role });
        if (S.me && S.me.id === sid) Object.assign(S.me, ch);
      }
    }
    S.busy = false; render(); toast(lista.length === 1 ? `${first(S.staff[lista[0][0]].n)}: ${PUESTOS[lista[0][1]].l}` : `Puestos confirmados · ${lista.length} personas`);
  } catch (e) { console.error(e); S.busy = false; render(); toast('No se pudo guardar: ' + (e.code || e.message)); }
}

const storeOpts = sel => Object.values(S.stores).sort((a, b) => (a.order ?? 99) - (b.order ?? 99)).map(s => opt(s.id, s.n + (s.city ? ' · ' + s.city : ''), sel)).join('');
const horOpts = (sel, p) => (p && Array.isArray(p.asig) ? opt(H_TIENDA, `Horario de su tienda · ${horLbl(horP({ ...p, horario: H_TIENDA }))}`, sel) : '') + Object.values(S.horarios).sort((a, b) => a.n.localeCompare(b.n)).map(x => opt(x.id, `${x.n} · ${horLbl(x)}`, sel)).join('');
function teamSheet(sh) {
  const p = S.staff[sh.sid] || {};
  return sheetWrap(`<h4>${esc(p.n)}</h4><div class="sub">${esc(p.puesto || (ROLES[p.role] || {}).l)}${p.cod ? ' · ' + esc(p.cod) : ''}</div>
  <label class="lbl">Tienda</label><select id="tm_s" class="fin">${storeOpts(p.store)}</select>
  ${isAdmin() ? `<label class="lbl">Horario</label><select id="tm_h" class="fin">${horOpts(p.horario, p)}</select>
  <label class="lbl">Día de descanso</label><select id="tm_d" class="fin">${opt(-1, 'Según su horario (sin día fijo)', p.descanso ?? -1)}${DIAS.map((d, i) => opt(i, d, p.descanso ?? -1)).join('')}</select>` : `<div class="note" style="margin:6px 0">🕐 Sus días y turnos se asignan en <b>Gestión → Horarios</b>.</div>`}
  <div class="rsmall" style="margin:2px 0 8px">Su código no cambia aunque la muevas de tienda. El cambio cuenta desde ya para su marcaje y sus rachas.</div>
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-tmsave ${S.busy ? 'disabled' : ''}>Guardar</button><button class="wide ghost" data-close>Cancelar</button>`);
}
async function teamGuardar() {
  const sh = S.sheet, p = S.staff[sh.sid], store = $('#tm_s').value, horario = $('#tm_h') ? $('#tm_h').value : p.horario, descanso = $('#tm_d') ? Number($('#tm_d').value) : (p.descanso ?? -1);
  const upd = {}; if (store !== p.store) upd.store = store; if (horario !== p.horario) upd.horario = horario; if (descanso !== (p.descanso ?? -1)) upd.descanso = descanso;
  if (!Object.keys(upd).length) { S.sheet = null; return render(); }
  S.busy = true; sh.err = null; render();
  try {
    const b = writeBatch(db); b.update(D('staff', p.id), upd); if (upd.store) b.update(D('directory', p.id), { store });
    await b.commit(); Object.assign(p, upd); const d = S.dir.find(x => x.id === p.id); if (d && upd.store) d.store = store;
    S.busy = false; S.sheet = null; render(); toast(upd.store ? `${first(p.n)} ahora está en ${storeN(store)}` : 'Cambios guardados');
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}

/* ===== PRIMER INGRESO: completa tu perfil (PIN propio, foto, datos clave y tu frase) =====
   Datos privados: fichas/{persona} (celular: la ven Gerencia, su jefe y Planilla) y
   emergencia/{persona} (contacto de emergencia: solo Gerencia). */
const ONB_PASOS = () => [...(S.me.pinTemp ? ['pin'] : []), ...(S.me.perfilOk || S.me.role === 'admin' ? [] : ['foto', 'datos', 'yo'])];
const needsOnb = () => !!S.me && (!!S.me.pinTemp || (!S.me.perfilOk && S.me.role !== 'admin'));
const onbWrap = inner => `<div class="sheet-bg"><div class="sheet tall onb" style="max-height:94%;overflow:auto">${inner}</div></div>`;
const telOk = t => /^\d{8}$|^\+\d{8,15}$/.test((t || '').replace(/\s/g, ''));
// Celular como lo llena el iPhone o la persona: quita espacios, guiones, paréntesis y el +502 de Guatemala → "5555 1234"
const celLimpio = t => { const raw = String(t || '').trim(), d = raw.replace(/\D/g, ''), gt = d.length === 11 && d.startsWith('502') ? d.slice(3) : d.length === 8 ? d : null;
  return gt ? `${gt.slice(0, 4)} ${gt.slice(4)}` : d.length >= 8 && d.length <= 15 ? '+' + d : raw; };
function onbSheet(sh) {
  // Al editar mis datos desde el perfil se muestran solo esos pasos (aunque el perfil ya esté completo)
  const pasos = sh.edit ? ['datos', 'yo'] : ONB_PASOS(), i = Math.min(sh.i || 0, pasos.length - 1), paso = pasos[i], f = sh.f || {};
  const dots = `<div class="onbdots">${pasos.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>`;
  const err = sh.err ? `<div class="err">${esc(sh.err)}</div>` : '';
  let body = '';
  if (paso === 'pin') body = S.me.perfilOk || S._reset ? `<div class="onbic">🔑</div><h4>Crea tu PIN nuevo, ${esc(first(S.me.n))}</h4><div class="sub">Se autorizó tu cambio de PIN. Escoge 4 números que recuerdes y no se los compartas a nadie.</div>
    <label class="lbl">Tu PIN nuevo (4 números)</label><input id="o_p1" class="fin pinin" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" value="${esc(sh.needOld ? sh.p1 || '' : '')}">
    <label class="lbl">Repítelo</label><input id="o_p2" class="fin pinin" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" value="${esc(sh.needOld ? sh.p2 || '' : '')}">${sh.needOld ? `<label class="lbl">El PIN con el que entraste</label><input id="o_p0" class="fin pinin" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password">` : ''}${err}
    <button class="wide" data-onbpin ${S.busy ? 'disabled' : ''}>Guardar mi PIN</button>` : `<div class="onbic">🔐</div><h4>¡Te damos la bienvenida a Rosita Talento, ${esc(first(S.me.n))}!</h4><div class="sub">Primero crea tu PIN. Es solo tuyo: no se lo compartas a nadie.</div>
    <label class="lbl">Tu PIN nuevo (4 números)</label><input id="o_p1" class="fin pinin" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" value="${esc(sh.needOld ? sh.p1 || '' : '')}">
    <label class="lbl">Repítelo</label><input id="o_p2" class="fin pinin" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" value="${esc(sh.needOld ? sh.p2 || '' : '')}">${sh.needOld ? `<label class="lbl">El PIN con el que entraste</label><input id="o_p0" class="fin pinin" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password">` : ''}${err}
    <button class="wide" data-onbpin ${S.busy ? 'disabled' : ''}>Guardar mi PIN</button>`;
  if (paso === 'foto') body = `<div class="onbic">📸</div><h4>Tu foto de perfil</h4><div class="sub">Así te reconoce tu equipo en el muro, en los reconocimientos y en las rachas.</div>
    <label class="onbph">${av(S.me, 'xl')}<span class="cam">${ico('camera')}</span><input type="file" accept="image/*" data-photo hidden></label>
    <label class="wide ghost onbbtn">${S.me.photo ? 'Cambiar foto' : 'Tomar o elegir foto'}<input type="file" accept="image/*" data-photo hidden></label>${err}
    <button class="wide" data-onbnext ${S.me.photo ? '' : 'disabled'}>Siguiente</button>`;
  if (paso === 'datos') body = `<div class="onbic">📇</div><h4>Tus datos</h4><div class="sub">Tu celular lo ven Gerencia y tu jefe.</div>
    <label class="lbl">Tu nombre completo</label><input id="o_nc" class="fin" autocomplete="name" value="${esc(f.nc ?? (S.me.nc || ''))}" placeholder="Nombres y apellidos, como en tu DPI">
    <div class="rsmall" style="margin:-4px 0 8px">Se usa en la planilla. En la app te seguimos viendo como <b>${esc(S.me.n)}</b>.</div>
    <label class="lbl">Tu celular / WhatsApp</label><input id="o_cel" class="fin" type="tel" inputmode="tel" value="${esc(f.cel || '')}" placeholder="Ej.: 5555 1234">
    <label class="lbl">Tu cumpleaños</label>${(() => { const c = (f.cum || (S.me.cumple ? '2000-' + S.me.cumple : '')).slice(5).split('-'), cm = Number(c[0]) || 0, cd = Number(c[1]) || 0;
      return `<div class="cumsel"><select id="o_cumd" class="fin"><option value="">Día</option>${Array.from({ length: 31 }, (_, k) => `<option value="${k + 1}" ${cd === k + 1 ? 'selected' : ''}>${k + 1}</option>`).join('')}</select><select id="o_cumm" class="fin"><option value="">Mes</option>${MESES_PL.map((m, k) => `<option value="${k + 1}" ${cm === k + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></div>`; })()}
    <div class="rsmall" style="margin:-4px 0 8px">Solo usamos el día y el mes, para felicitarte en la app 🎂</div>
    ${err}
    <button class="wide" data-onbdatos>Siguiente</button>`;
  if (paso === 'yo') body = `<div class="onbic">✨</div><h4>Cuéntale al equipo de ti</h4><div class="sub">Esto sí lo ve todo D'La Rossa en tu perfil.</div>
    <label class="lbl">Tu frase <span style="font-weight:400;color:#737373">(opcional)</span></label><input id="o_bio" class="fin" maxlength="80" value="${esc(f.bio ?? bioOf(S.me.id))}" placeholder="Ej.: Con trabajo y fe todo se logra">
    <label class="lbl">Me gusta… <span style="font-weight:400;color:#737373">(opcional)</span></label><input id="o_gus" class="fin" maxlength="120" value="${esc(f.gus ?? gustosOf(S.me.id))}" placeholder="Ej.: el café, la música marimba, mis hijos">${err}
    <button class="wide" data-onbfin ${S.busy ? 'disabled' : ''}>${S.busy ? 'Guardando…' : '¡Listo, entrar a Rosita!'}</button>`;
  return onbWrap(`${sh.edit ? '' : dots}${body}${i > 0 && !(sh.edit && paso === 'datos') ? `<button class="wide ghost" data-onbback>Atrás</button>` : ''}${sh.edit ? `<button class="wide ghost" data-close>Cancelar</button>` : ''}`);
}
const gustosOf = sid => (S.notes[sid] || {}).gustos || '';
async function onbPin() {
  const sh = S.sheet, a = $('#o_p1').value, b = $('#o_p2').value, o0 = $('#o_p0') ? $('#o_p0').value : '';
  if (!/^\d{4}$/.test(a)) { sh.err = 'El PIN debe tener 4 números'; return render(); }
  if (a !== b) { sh.err = 'Los dos PIN no coinciden'; return render(); }
  if (sh.needOld && !/^\d{4}$/.test(o0)) { sh.err = 'Escribe el PIN con el que entraste (4 números)'; return render(); }
  const old = S._pin || (sh.needOld ? o0 : null);
  if (old && a === old) { sh.err = 'Escoge un PIN distinto al que te dieron'; return render(); }
  S.busy = true; sh.err = null; render();
  try {
    const u = auth.currentUser, loc = preqGet(S.me.id);
    // Contraseña con la que entró: el PIN que le dieron, o la llave del cambio de PIN autorizado
    const cred = old ? pw(old) : loc && loc.used === u.email ? pw(loc.k) : null;
    try { await updatePassword(u, pw(a)); }
    catch (er) {
      if (er.code !== 'auth/requires-recent-login') throw er;
      // Firebase pide volver a confirmar si la persona entró hace rato (o cerró y abrió la app)
      if (!cred) { sh.needOld = true; sh.p1 = a; sh.p2 = b; S.busy = false; sh.err = 'Por seguridad, escribe también el PIN con el que entraste.'; return render(); }
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, cred)); await updatePassword(u, pw(a));
    }
    await updateDoc(D('staff', S.me.id), { pinTemp: false }); S.me.pinTemp = false; S._pin = null; S._reset = false; sh.needOld = false;
    if (loc) preqSet(S.me.id, null);
    S.busy = false; sh.i = 0; if (!ONB_PASOS().length) S.sheet = null; render(); toast('PIN guardado 🔐');
  } catch (e) {
    console.error(e); S.busy = false;
    const c = e.code || '';
    sh.err = c === 'auth/wrong-password' || c === 'auth/invalid-credential' || c === 'auth/invalid-login-credentials' ? 'El PIN con el que entraste no es correcto.'
      : c === 'auth/network-request-failed' ? 'No hay internet. Revisa tu conexión e intenta otra vez.'
      : c === 'auth/too-many-requests' ? 'Demasiados intentos. Espera unos minutos.'
      : `No se pudo guardar el PIN (${c || e.message || 'error'}). Intenta otra vez.`;
    if (c === 'auth/wrong-password' || c === 'auth/invalid-credential' || c === 'auth/invalid-login-credentials') { sh.needOld = true; sh.p1 = a; sh.p2 = b; }
    render();
  }
}
// Muestra el error a la vista (en el iPhone el teclado o el scroll lo tapaban)
const onbErrVer = () => { render(); const e = $('.onb .err'); if (e) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
function onbDatos() {
  // Día y mes con listas (el selector de fecha del iPhone se quedaba vacío) y celular en cualquier formato (+502, guiones, paréntesis)
  const cd = Number($('#o_cumd').value) || 0, cm = Number($('#o_cumm').value) || 0;
  const sh = S.sheet, f = sh.f = { ...(sh.f || {}), nc: $('#o_nc').value.trim().replace(/\s+/g, ' '), cel: celLimpio($('#o_cel').value), cum: cd && cm ? `2000-${String(cm).padStart(2, '0')}-${String(cd).padStart(2, '0')}` : '' };
  if (f.nc.split(' ').filter(Boolean).length < 2 || f.nc.length > 80) { sh.err = 'Escribe tu nombre completo: nombres y apellidos'; return onbErrVer(); }
  if (!telOk(f.cel)) { sh.err = 'Escribe tu número de celular (8 números)'; return onbErrVer(); }
  if (!f.cum) { sh.err = 'Escoge el día y el mes de tu cumpleaños'; return onbErrVer(); }
  if (cd > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][cm - 1]) { sh.err = `${MESES_PL[cm - 1]} no tiene ${cd} días`; return onbErrVer(); }
  sh.err = null; sh.i = (sh.i || 0) + 1; render();
}
async function onbFin() {
  const sh = S.sheet, f = sh.f = { ...(sh.f || {}), bio: $('#o_bio').value.trim().slice(0, 80), gus: $('#o_gus').value.trim().slice(0, 120) };
  S.busy = true; sh.err = null; render();
  try {
    const sid = S.me.id, cumple = f.cum.slice(5), b = writeBatch(db);
    b.set(D('fichas', sid), { cel: f.cel, en: serverTimestamp() });
    b.update(D('staff', sid), { cumple, nc: f.nc, perfilOk: true, pinTemp: false });
    b.set(D('notes', sid), { bio: f.bio || deleteField(), gustos: f.gus || deleteField() }, { merge: true });
    await b.commit();
    Object.assign(S.me, { cumple, nc: f.nc, perfilOk: true, pinTemp: false }); if (S.staff[sid]) S.staff[sid].nc = f.nc; S.notes[sid] = { ...(S.notes[sid] || {}), bio: f.bio, gustos: f.gus };
    S.busy = false; S.sheet = null; render(); toast(sh.edit ? 'Tus datos se actualizaron ✓' : `¡Listo, ${first(S.me.n)}! Ya estás en Rosita 🌷`);
  } catch (e) { console.error(e); S.busy = false; sh.err = e.code === 'permission-denied' ? 'No se pudo guardar (permiso). Avísale a Gerencia.' : `No se pudo guardar (${e.code || 'sin internet'}). Revisa tu internet e intenta otra vez.`; onbErrVer(); }
}
// Datos privados en el perfil (celular para Gerencia, jefe y Planilla; emergencia solo Gerencia)
async function loadFicha(sid) {
  const ok = isAdmin() || canGrant(sid) || canPlanilla(); if (!ok) return;
  S.fichas = S.fichas || {};
  try {
    const [f, e] = await Promise.all([getDoc(D('fichas', sid)), Promise.resolve(null)]);
    S.fichas[sid] = { cel: f.exists() ? f.data().cel : '', em: e && e.exists() ? e.data() : null };
  } catch (er) { console.error('ficha', er); S.fichas[sid] = { err: true }; }
  if (S.sheet && S.sheet.kind === 'perfil' && S.sheet.id === sid) render();
}
const waLink = t => { const d = String(t || '').replace(/\D/g, ''); return `https://wa.me/${d.length === 8 ? '502' + d : d}`; };
function fichaHtml(sid) {
  const st = S.staff[sid] || {}, g = gustosOf(sid), fc = (S.fichas || {})[sid];
  const cum = st.cumple ? (() => { const [m, d] = st.cumple.split('-').map(Number); return `${d} de ${MESES_L[m - 1]}`; })() : '';
  let h = '';
  if (g || cum) h += `<div class="pinfo">${g ? `<div>💗 <span>Le gusta ${esc(g)}</span></div>` : ''}${cum ? `<div>🎂 <span>Cumple el ${cum}</span></div>` : ''}</div>`;
  if (fc && !fc.err && (fc.cel || fc.em)) h += `<div class="pinfo priv"><small>🔒 Solo lo ves tú por tu cargo</small>${fc.cel ? `<div>📱 <a href="${waLink(fc.cel)}" target="_blank" rel="noopener">${esc(fc.cel)}</a></div>` : ''}${fc.em ? `<div>🆘 <span>Emergencia: ${esc(fc.em.n)} · <a href="tel:${esc(fc.em.tel.replace(/\s/g, ''))}">${esc(fc.em.tel)}</a></span></div>` : ''}</div>`;
  return h;
}

/* ===== COMISIONES (desde Hiboutik) =====
   Cada noche avisos/comisiones.js lee las ventas de Hiboutik y escribe comisiones/{AAAA-MM}__{persona}:
   d.{dd} = { v: venta que comisiona, n: ventas, dv: devoluciones }, v1/v2 y c1/c2 por quincena.
   Cada persona se conecta a su vendedor de Hiboutik en Editar usuario (staff.hib, lo hace Gerencia). */
const comK = (mes, sid) => `${mes}__${sid}`;
const tieneHib = sid => { const h = (S.staff[sid] || {}).hib; return h != null && h !== ''; };
const verComDe = sid => !!S.me && tieneHib(sid) && (sid === S.me.id || isAdmin() || canGrant(sid) || canVerPlanilla());
const comMesDe = sid => ((S.comMes || {})[sid]) || nowParts().day.slice(0, 7);
async function comCargar(sid, mes, force) {
  S.com = S.com || {};
  const k = comK(mes, sid);
  if (S.com[k] && !force) return;
  S.com[k] = { loading: true };
  try { const s = await getDoc(D('comisiones', k)); S.com[k] = { d: s.exists() ? s.data() : null }; }
  catch (e) { console.error('comisiones', e); S.com[k] = { err: true }; }
  if (S.sheet ? S.sheet.kind === 'perfil' : S.tab === 'perfil') render();
}
// Aviso de prueba (Alan, 20 dic 2026): se ve hasta el 30 de diciembre y desaparece solo el 31
const comPrueba = () => nowParts().day < '2026-12-31' ? '<div class="comprueba">🧪 Modo prueba · disponible hasta el 1 de enero</div>' : '';
function comCard(sid) {
  if (!verComDe(sid)) return '';
  const mes = comMesDe(sid), x = (S.com || {})[comK(mes, sid)];
  if (!x) { comCargar(sid, mes); return ''; }
  const hoyMes = nowParts().day.slice(0, 7), yo = sid === S.me.id;
  let h = `<div class="comc">${comPrueba()}<div class="comh"><b>💰 ${yo ? 'Mis comisiones' : 'Comisiones'}</b><span class="comnav"><button data-commes="${sid}|-1">‹</button><span>${esc(mesTxt(mes))}</span><button data-commes="${sid}|1" ${mes >= hoyMes ? 'disabled' : ''}>›</button></span></div>`;
  if (x.loading) return h + '<div class="rsmall">Cargando…</div></div>';
  if (x.err) return h + '<div class="rsmall">No se pudieron cargar. Revisa tu internet.</div></div>';
  const c = x.d;
  if (!c) return h + `<div class="rsmall">Todavía no hay ventas de ${yo ? 'tu usuario' : 'su usuario'} de Hiboutik en este mes. Se actualiza cada noche.</div></div>`;
  const pct = c.pct || 1, fq = finMes(mes).slice(8);
  const q = n => `<div class="comq"><small>${n === 1 ? '1ª quincena · 1 al 15' : `2ª quincena · 16 al ${fq}`}</small><b>${QZ(c['c' + n] || 0)}</b><span>de ${QZ(c['v' + n] || 0)} vendidos</span>${c['dv' + n] ? `<i>incluye ${QZ(c['dv' + n])} de devoluciones</i>` : ''}</div>`;
  h += `<div class="comqs">${q(1)}${q(2)}</div>`;
  const dias = Object.entries(c.d || {}).sort((a, b) => b[0].localeCompare(a[0]));
  if (dias.length) h += `<details class="comd"><summary>Ver día por día</summary>${dias.map(([dd, e]) => `<div class="comrow"><span>${+dd} de ${MESES_L[+mes.slice(5) - 1]}</span><span>${e.n || 0} ${e.n === 1 ? 'venta' : 'ventas'}</span><span>${QZ(e.v)}</span><b>${QZ(e.v * pct / 100)}</b></div>`).join('')}</details>`;
  return h + `<div class="rsmall" style="margin-top:6px">${pct} % de lo vendido en Hiboutik, sin costuras ni envíos. Las devoluciones se restan a quien hizo la venta. Se actualiza cada noche${c.at ? ` (última vez ${ago(tsMs(c.at))})` : ''}.</div></div>`;
}
function comMover(arg) {
  const [sid, dir] = arg.split('|'), mes = comMesDe(sid), d = new Date(mes + '-15T12:00:00');
  d.setMonth(d.getMonth() + (+dir));
  const nm = d.toISOString().slice(0, 7);
  if (nm > nowParts().day.slice(0, 7)) return;
  S.comMes = { ...(S.comMes || {}), [sid]: nm }; render();
}
// Lista de vendedores de Hiboutik (para conectar a cada persona). Solo Gerencia.
async function hibMetaCargar() {
  if (S.hibMeta || !(isAdmin() || isJefeVentas() || canVerPlanilla())) return;
  S.hibMeta = { loading: true };
  try { const s = await getDoc(D('meta', 'hiboutik')); S.hibMeta = s.exists() ? s.data() : {}; }
  catch (e) { console.error('hiboutik', e); S.hibMeta = { err: true }; }
  if (S.sheet && S.sheet.kind === 'user') render(); else rerender();
}
function hibSelect(u, sid) {
  if (!isAdmin() || !sid || isSup(u)) return '';
  const m = S.hibMeta; if (!m) { hibMetaCargar(); return ''; }
  const vend = m.vend || {}, cur = u.hib != null ? String(u.hib) : '';
  const usados = Object.fromEntries(Object.values(S.staff).filter(p => p.id !== sid && p.hib != null && p.hib !== '').map(p => [String(p.hib), p.n]));
  const fn = norm(first(u.n || '')).trim();
  const ops = Object.entries(vend).sort((a, b) => a[1].localeCompare(b[1])).map(([id, n]) => `<option value="${esc(id)}" ${id === cur ? 'selected' : ''}>${fn && norm(n || '').includes(fn) && !usados[id] ? '⭐ ' : ''}${esc(n || 'Vendedor ' + id)}${usados[id] ? ` (ya es de ${esc(first(usados[id]))})` : ''}</option>`).join('');
  return `<label class="lbl">💰 Vendedor en Hiboutik <span style="font-weight:400;color:#737373">(para sus comisiones)</span></label>
  <select id="u_hib" class="fin"><option value="">— Sin conectar —</option>${cur && !vend[cur] ? `<option value="${esc(cur)}" selected>Vendedor ${esc(cur)}</option>` : ''}${ops}</select>
  <div class="rsmall" style="margin:-4px 0 8px">${m.loading ? 'Cargando vendedores…' : !Object.keys(vend).length ? 'Todavía no hay vendedores: aparecen después de la primera lectura de Hiboutik.' : 'Se guarda al elegir. Sus ventas en Hiboutik se vuelven sus comisiones en Rosita.'}</div>`;
}
async function hibGuardar(val) {
  const sh = S.sheet; if (!sh || !sh.id) return;
  const cur = S.staff[sh.id];
  try { await updateDoc(D('staff', sh.id), { hib: val || deleteField() }); if (val) cur.hib = val; else delete cur.hib; sh.u = { ...(sh.u || {}), hib: val || undefined }; S.com = {}; toast(val ? `${first(cur.n)} quedó conectada a Hiboutik` : `${first(cur.n)} quedó sin conectar a Hiboutik`); }
  catch (e) { console.error(e); toast('No se pudo guardar'); }
  render();
}
/* Gestión → Comisiones (Gerencia y jefa de Ventas): resumen por asesora, devoluciones por revisar
   y pasar una venta a otra asesora. Lee comMes/{mes}, comisiones del mes y comAjustes del mes. */
const canComis = () => isAdmin() || isJefeVentas();
async function cmCargar(mes, force) {
  S.cm = S.cm || {};
  if (S.cm[mes] && !force) return;
  S.cm[mes] = { loading: true };
  hibMetaCargar();
  try {
    const [m, cs, as] = await Promise.all([getDoc(D('comMes', mes)), getDocs(query(C('comisiones'), where('mes', '==', mes))), getDocs(query(C('comAjustes'), where('mes', '==', mes)))]);
    const coms = {}; cs.docs.forEach(d => { const x = d.data(); coms[x.sid] = x; });
    const aj = {}; as.docs.forEach(d => aj[d.id] = d.data());
    S.cm[mes] = { m: m.exists() ? m.data() : null, coms, aj };
  } catch (e) { console.error('comisiones', e); S.cm[mes] = { err: e.code || e.message }; }
  rerender();
}
const hibNom = u => ((S.hibMeta || {}).vend || {})[u] || `Usuario ${u}`;
const hibTienda = t => ((S.hibMeta || {}).tiendas || {})[t] || `Tienda ${t}`;
const sidDeHib = u => (Object.values(S.staff).find(p => p.hib != null && String(p.hib) === String(u)) || {}).id || null;
const cmGente = () => Object.values(S.staff).filter(p => p.active !== false && tieneHib(p.id)).sort((a, b) => a.n.localeCompare(b.n));
function cmSelect(venta, mes, cur) {
  return `<select class="fin cmsel" data-cmaj="${venta}|${mes}"><option value="__auto" ${cur === undefined ? 'selected' : ''}>Automático</option><option value="" ${cur === '' ? 'selected' : ''}>A nadie</option>${cmGente().map(p => `<option value="${p.id}" ${cur === p.id ? 'selected' : ''}>${esc(p.n)} · ${esc(storeN(p.store))}</option>`).join('')}</select>`;
}
function cmVentaLinea(v) {
  const [i, t, u, b, dd, k] = v;
  return `<b>Venta ${i}</b> · ${esc(hibTienda(t))} · ${+dd} · ${esc(hibNom(u))} · <b class="${+b < 0 ? 'w' : ''}">${QZ(+b)}</b>${k === 'c' ? ' · cambio' : k === 'd' ? ' · devolución' : ''}`;
}
function viewComisiones() {
  const hoyMes = nowParts().day.slice(0, 7), mes = S.cmMes || hoyMes;
  cmCargar(mes);
  const x = S.cm[mes];
  let h = `<div class="plmes" style="margin:0 0 10px"><button data-cmmes="-1">‹</button><div><b>${mesTxt(mes)}</b><small>1ª quincena: 1–15 · 2ª: 16–${finMes(mes).slice(8)}</small></div><button data-cmmes="1" ${mes >= hoyMes ? 'disabled' : ''}>›</button></div>`;
  if (!x || x.loading) return h + loadView();
  if (x.err) return h + `<div class="note">No se pudieron cargar las comisiones (${esc(x.err)}).</div>`;
  const meta = S.hibMeta || {};
  if (meta.ok === false) h += `<div class="note">⚠️ La última lectura de Hiboutik falló: ${esc(meta.err || '')}</div>`;
  if (!x.m) return h + `<div class="note">Todavía no hay ventas de Hiboutik para este mes. Se leen cada noche.</div>`;
  const coms = Object.values(x.coms), c1 = coms.reduce((t, c) => t + (c.c1 || 0), 0), c2 = coms.reduce((t, c) => t + (c.c2 || 0), 0);
  h += comPrueba();
  h += `<div class="kpis2 plk"><div><b>${QZ(c1)}</b><span>comisiones 1ª quincena</span></div><div><b>${QZ(c2)}</b><span>comisiones 2ª quincena</span></div><div><b>${coms.length}</b><span>asesoras con venta</span></div></div>`;
  // Devoluciones y cancelaciones
  const rev = (x.m.rev || []).slice().sort((a, b) => b.i - a.i);
  const pend = rev.filter(r => !r.o && x.aj[r.i] === undefined);
  h += `<div class="h3">↩️ Devoluciones y cancelaciones <span>${rev.length}</span></div>`;
  h += `<div class="rsmall" style="margin:0 2px 8px">Se le restan solas a la asesora que vendió cuando la app encuentra la venta original (mismo monto en la misma tienda, o el número de venta escrito en la nota de Hiboutik). ${pend.length ? `<b class="w">${pend.length} sin amarrar</b>: elige a quién se le resta.` : 'Todas están amarradas ✅'}</div>`;
  h += rev.length ? `<div class="lcard">${rev.map(r => {
    const a = x.aj[r.i], st = a ? (a.sid ? `Se le resta a <b>${esc((S.staff[a.sid] || {}).n || '—')}</b> (lo eligió ${esc(first(dirP(a.por).n || ''))})` : 'No se le cuenta a nadie')
      : r.o ? `Se le restó a <b>${esc(sidDeHib(r.ou) ? S.staff[sidDeHib(r.ou)].n : hibNom(r.ou))}</b> · venta original ${r.o} (${esc(r.como)})`
      : `<b class="w">⚠️ Sin amarrar</b>: ${sidDeHib(r.u) ? `se le resta a ${esc(S.staff[sidDeHib(r.u)].n)}, que la registró` : 'no se le resta a nadie'}`;
    return `<div class="cmrow"><div>${cmVentaLinea([r.i, r.t, r.u, r.b, r.d.slice(8), 'd'])}${r.h ? ` · ${esc(r.h)}` : ''}<small>${st}</small></div>${cmSelect(r.i, mes, a ? a.sid : undefined)}</div>`;
  }).join('')}</div>` : '<div class="note">No hay devoluciones este mes.</div>';
  // Pasar una venta a otra asesora
  const ventas = (x.m.ventas || '').split(';').filter(Boolean).map(s => s.split('|'));
  const q = (S.cmBusca || '').trim(), hall = q ? ventas.find(v => v[0] === q) : null;
  h += `<div class="h3">🔁 Pasar una venta a otra asesora</div><div class="rsmall" style="margin:0 2px 8px">Para una venta que se hizo con el usuario equivocado. Escribe el número de venta de Hiboutik.</div>
    <div style="display:flex;gap:8px"><input id="cm_q" class="fin" inputmode="numeric" placeholder="Ej.: 41104" value="${esc(q)}" style="flex:1"><button class="ghost" data-cmbusca style="padding:0 16px">Buscar</button></div>`;
  if (q) h += hall ? `<div class="lcard"><div class="cmrow"><div>${cmVentaLinea(hall)}<small>${x.aj[hall[0]] ? (x.aj[hall[0]].sid ? `Cuenta para <b>${esc((S.staff[x.aj[hall[0]].sid] || {}).n || '—')}</b>` : 'No cuenta para nadie') : sidDeHib(hall[2]) ? `Cuenta para ${esc(S.staff[sidDeHib(hall[2])].n)}` : 'Su usuario no está conectado a nadie'}</small></div>${cmSelect(hall[0], mes, x.aj[hall[0]] ? x.aj[hall[0]].sid : undefined)}</div></div>` : `<div class="note">No encontré la venta ${esc(q)} en ${esc(mesTxt(mes))}.</div>`;
  const movidas = Object.entries(x.aj).filter(([id]) => !rev.some(r => String(r.i) === id));
  if (movidas.length) h += `<div class="lcard" style="margin-top:8px">${movidas.map(([id, a]) => { const v = ventas.find(w => w[0] === id); return `<div class="cmrow"><div>${v ? cmVentaLinea(v) : `<b>Venta ${esc(id)}</b>`}<small>${a.sid ? `Pasada a <b>${esc((S.staff[a.sid] || {}).n || '—')}</b>` : 'No cuenta para nadie'}</small></div>${cmSelect(id, mes, a.sid)}</div>`; }).join('')}</div>`;
  h += `<div class="rsmall" style="margin:6px 2px 0">Lo que cambies aquí se aplica en la siguiente lectura de Hiboutik (cada 30 minutos de 8 a. m. a 10 p. m.).</div>`;
  // Por asesora
  const filas = coms.map(c => ({ c, p: S.staff[c.sid] })).filter(f => f.p).sort((a, b) => (b.c.v1 + b.c.v2) - (a.c.v1 + a.c.v2));
  h += `<div class="h3">👩 Por asesora</div>${filas.length ? `<div class="lcard">${filas.map(({ c, p }) => `<button class="cmrow cmp" data-prof="${p.id}"><div><b>${esc(p.n)}</b><small>${esc(storeN(p.store))} · vendió ${QZ(c.v1 + c.v2)}${c.dv1 + c.dv2 ? ` · devoluciones ${QZ(c.dv1 + c.dv2)}` : ''}</small></div><div class="cmq"><span>1ª ${QZ(c.c1)}</span><span>2ª ${QZ(c.c2)}</span></div></button>`).join('')}</div>` : '<div class="note">Todavía nadie tiene comisión este mes: conecta a cada asesora con su usuario de Hiboutik en Personal → Editar usuario.</div>'}`;
  // Usuarios sin conectar
  const sin = Object.entries(x.m.sin || {}).filter(([u, v]) => v && !sidDeHib(u)).sort((a, b) => b[1] - a[1]);
  const recien = Object.keys(x.m.sin || {}).filter(u => sidDeHib(u));
  if (recien.length) h += `<div class="h3">✅ Conectados, esperando la siguiente lectura <span>${recien.length}</span></div><div class="rsmall" style="margin:0 2px 8px">Sus comisiones aparecen en su perfil en la próxima lectura de Hiboutik (cada 30 minutos de 8 a. m. a 10 p. m.).</div><div class="lcard">${recien.map(u => `<div class="cmrow"><div><b>${esc(hibNom(u))}</b><small>→ ${esc(S.staff[sidDeHib(u)].n)}</small></div>${isAdmin() ? `<button class="ghost" data-cmdes="${sidDeHib(u)}" style="padding:6px 12px">Quitar</button>` : ''}</div>`).join('')}</div>`;
  if (sin.length) h += `<div class="h3">🔌 Usuarios de Hiboutik sin conectar <span>${sin.length}</span></div><div class="rsmall" style="margin:0 2px 8px">Sus ventas no le cuentan a nadie. ${isAdmin() ? 'Conéctalos en Personal → Editar usuario → Vendedor en Hiboutik.' : 'Gerencia los conecta en Personal.'}</div><div class="lcard">${sin.map(([u, v]) => `<div class="cmrow"><div><b>${esc(hibNom(u))}</b><small>vendió ${QZ(v)} este mes</small></div>${isAdmin() ? `<select class="fin cmsel" data-cmcon="${esc(u)}"><option value="">Conectar con…</option>${hibSugeridas(u).map((p, j) => `<option value="${p.id}">${j === 0 && p._s ? '⭐ ' : ''}${esc(p.n)} · ${esc(storeN(p.store))}</option>`).join('')}</select>` : ''}</div>`).join('')}</div>`;
  return `<div>${h}</div>`;
}
// Personas sin usuario de Hiboutik, primero las que se parecen por nombre ("Jenyfer Metroplaza" → Jenyfer)
function hibSugeridas(u) {
  const pal = norm(hibNom(u)).split(/\s+/).filter(w => w.length > 2);
  return Object.values(S.staff).filter(p => p.active !== false && !isSup(p) && !tieneHib(p.id))
    .map(p => { const ws = norm(p.n).split(/\s+/); const sc = (pal.includes(ws[0]) ? 2 : 0) + ws.slice(1).filter(w => pal.includes(w)).length + (pal.some(w => norm(storeN(p.store)).includes(w)) ? 1 : 0); return { ...p, _s: sc >= 2 ? sc : 0 }; })
    .sort((a, b) => b._s - a._s || a.n.localeCompare(b.n));
}
async function cmConectar(u, sid) {
  if (!sid || !isAdmin()) return;
  try { await updateDoc(D('staff', sid), { hib: String(u) }); S.staff[sid].hib = String(u); S.com = {}; toast(`${first(S.staff[sid].n)} quedó conectada a ${hibNom(u)}`); }
  catch (e) { console.error(e); toast('No se pudo guardar'); }
  render();
}
async function cmGuardar(arg, val) {
  const [venta, mes] = arg.split('|'), x = (S.cm || {})[mes];
  try {
    if (val === '__auto') { await deleteDoc(D('comAjustes', venta)); if (x) delete x.aj[venta]; }
    else { const d = { mes, sid: val, por: S.me.id, en: serverTimestamp() }; await setDoc(D('comAjustes', venta), d); if (x) x.aj[venta] = d; }
    toast(val === '__auto' ? `Venta ${venta}: vuelve a automático` : val ? `Venta ${venta}: cuenta para ${first(S.staff[val].n)}` : `Venta ${venta}: no cuenta para nadie`);
  } catch (e) { console.error(e); toast('No se pudo guardar'); }
  render();
}
// Planilla: comisión sugerida por quincena (en gris) desde Hiboutik
async function plComCargar(mes) {
  S.plCom = S.plCom || {};
  if (S.plCom[mes]) return;
  S.plCom[mes] = {};
  try { const qs = await getDocs(query(C('comisiones'), where('mes', '==', mes))); qs.docs.forEach(d => { const x = d.data(); S.plCom[mes][x.sid] = x; }); }
  catch (e) { console.error('comisiones planilla', e); }
  rerender();
}
const plComSug = (mes, sid, k) => { const x = ((S.plCom || {})[mes] || {})[sid]; if (!x) return null; const v = k === 'com1' ? x.c1 : k === 'com2' ? x.c2 : null; return v ? v : null; };

/* ===== CREAR USUARIOS DE LA HOJA DE PLANILLA de una sola vez =====
   Cada persona recibe un PIN temporal; al entrar la primera vez crea el suyo y completa su perfil. */
function faltanDeHoja() {
  const gente = Object.values(S.staff), tienda = cod => Object.keys(COD_PREFIJO).find(k => COD_PREFIJO[k] === cod.split('-')[1]);
  return CODIGOS_INI.filter(([cod, n]) => {
    if (gente.some(p => p.cod === cod)) return false;
    const st = tienda(cod);
    return !gente.some(p => norm(p.n).trim() === norm(n).trim() || sameN(p.n, n) || (norm(first(p.n)) === norm(first(n)) && (cod.includes('-FUN-') ? p.role === 'fundador' : p.store === st)));
  }).map(([cod, n]) => { const fun = cod.includes('-FUN-'), ofi = cod.includes('-OFI-'); return { cod, n, store: fun || ofi ? 'of' : tienda(cod) || 'of', role: fun ? 'fundador' : ofi ? 'apoyo' : 'asesora', dept: fun ? 'gerencia' : ofi ? 'gerencia' : 'ventas', marcar: !fun && !ofi }; });
}
function bulkSheet(sh) {
  if (sh.hechos) return sheetWrap(`<h4>Usuarios creados: ${sh.hechos.length}</h4><div class="sub">Entrégale a cada quien su PIN temporal. Al entrar la primera vez crea su propio PIN y completa su perfil.</div>
    <div class="lcard" style="margin:8px 0">${sh.hechos.map(x => `<div class="lrow"><div style="flex:1;min-width:0"><b>${esc(x.n)}</b><small>${esc(x.cod)} · ${esc(storeN(x.store))}</small></div>${x.pin ? `<span class="st g" style="font-size:15px;letter-spacing:2px">${x.pin}</span>` : `<span class="st" style="background:var(--warn-bg);color:var(--warn)">${esc(x.err || 'error')}</span>`}</div>`).join('')}</div>
    <div class="note" style="margin:0 0 8px">⚠️ Esta lista no se vuelve a mostrar. Descárgala o tómale captura. Si alguien pierde su PIN, se restablece en Personas.</div>
    <button class="wide" data-bulkcsv>⬇ Descargar lista</button><button class="wide ghost" data-close>Cerrar</button>`);
  const xs = sh.lista;
  return sheetWrap(`<h4>Crear usuarios de la hoja</h4><div class="sub">${xs.length} personas de la hoja de planilla todavía no están en la app</div>
  <div class="placc">${xs.map((x, k) => `<label class="urow"><div style="flex:1;min-width:0"><b>${esc(x.n)}</b><small>${esc(x.cod)} · ${esc(storeN(x.store))} · ${esc(ROLES[x.role].l)}${x.marcar ? '' : ' · revisa su rol después'}</small></div><input type="checkbox" data-bulkpick="${k}" ${x.marcar ? 'checked' : ''}></label>`).join('')}</div>
  <div class="rsmall" style="margin:0 2px 8px">Las de tienda quedan como <b>Asesora de ventas</b> con el horario de su tienda. Oficina y fundadores van desmarcados: créalos solo si van a usar la app y después ajusta su rol en Personas.</div>
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-bulkok ${S.busy ? 'disabled' : ''}>${S.busy ? `Creando… ${sh.prog || ''}` : 'Crear usuarios marcados'}</button><button class="wide ghost" data-close>Cancelar</button>`);
}
async function bulkCrear() {
  const sh = S.sheet, sel = [...document.querySelectorAll('[data-bulkpick]:checked')].map(x => sh.lista[+x.dataset.bulkpick]);
  if (!sel.length) { sh.err = 'Marca al menos una persona'; return render(); }
  S.busy = true; sh.err = null; const hechos = [];
  for (let k = 0; k < sel.length; k++) {
    const x = sel[k]; sh.prog = `${k + 1}/${sel.length}`; render();
    try {
      let sid = slug(x.n) || 'persona'; if (S.staff[sid]) sid += '-' + Math.random().toString(36).slice(2, 5);
      const pin = String(Math.floor(1000 + Math.random() * 9000)), email = `${sid}-1@${LOGIN_DOMAIN}`, uid = await createAuthUser(email, pin);
      const horario = suggestHor(x.store), data = { n: x.n, puesto: ROLES[x.role].l, role: x.role, dept: x.dept, store: x.store, horario, descanso: -1, cumple: null, medios: [], medioT: 'am', medioH: null, cod: x.cod, pinTemp: true, perfilOk: false };
      const b = writeBatch(db);
      b.set(D('staff', sid), { ...data, active: true, authUid: uid, loginEmail: email, loginN: 1, createdAt: serverTimestamp(), createdBy: S.me.id });
      b.set(D('uids', uid), { sid, role: x.role, dept: x.dept, store: x.store });
      b.set(D('directory', sid), { n: x.n, puesto: data.puesto, role: x.role, store: x.store, active: true, loginEmail: email });
      await b.commit();
      S.staff[sid] = { id: sid, ...data, active: true, authUid: uid, loginEmail: email, loginN: 1 };
      S.dir.push({ id: sid, n: x.n, puesto: data.puesto, role: x.role, store: x.store, active: true, loginEmail: email });
      hechos.push({ ...x, pin });
    } catch (e) { console.error(e); hechos.push({ ...x, err: e.code === 'auth/email-already-in-use' ? 'ya existía' : 'no se creó' }); }
  }
  S.busy = false; sh.hechos = hechos; render();
}
function bulkCsv() {
  const xs = (S.sheet || {}).hechos || [], c = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Código', 'Nombre', 'Tienda', 'PIN temporal'], ...xs.map(x => [x.cod, x.n, storeN(x.store), x.pin || x.err])];
  const blob = new Blob(['﻿' + rows.map(r => r.map(c).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'PINs-temporales.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ===== HORAS EXTRA CON AUTORIZACIÓN (oficina) =====
   La persona pide permiso para trabajar horas extra; Gerencia lo aprueba y ese día se desbloquea
   el botón para iniciar y terminar las horas extra. extras/{id} = { sid, dia, mot, horas, estado, ... } */
const needsExtraAut = (p = S.me) => !!p && p.store === 'of' && !isSup(p);
const xDeHoy = (estado, day = nowParts().day) => (S.extras || []).find(x => x.sid === S.me.id && x.dia === day && x.estado === estado);
const xAut = () => xDeHoy('aprobado');
const xPendCount = () => isAdmin() ? (S.extras || []).filter(x => x.estado === 'pendiente').length : 0;
// Botón de horas extra en la tarjeta de inicio, según el caso
function xtraBtn(hor, enTurno) {
  if (hor && hor.flex) return '';
  // Las horas extra solo se pagan a oficina: el personal de tienda no las marca
  if (!needsExtraAut()) return '';
  const a = xAut(), pe = xDeHoy('pendiente') || xDeHoy('pendiente', addDays(nowParts().day, 1));
  if (a) return enTurno ? `<div class="xchip ok">✅ Horas extra autorizadas para hoy · podrás iniciarlas al marcar tu salida</div>` : `<button class="hbtn2" data-mark="extra" style="margin-top:10px">🌙 Iniciar horas extra <small style="opacity:.75">· autorizó ${esc(first(dirP(a.decidedBy).n))}</small></button>`;
  if (pe) return `<div class="xchip">⏳ Pediste horas extra para ${pe.dia === nowParts().day ? 'hoy' : 'mañana'} · esperando autorización</div>`;
  const re = xDeHoy('rechazado');
  return `${re ? `<div class="xchip no">✕ No se autorizaron tus horas extra de hoy</div>` : ''}<button class="hbtn2" data-xpedir style="margin-top:10px">🙋 Solicitar horas extra</button>`;
}
function xPedirSheet(sh) {
  const hoy = nowParts().day;
  return sheetWrap(`<div style="text-align:center"><div style="font-size:42px">🌙</div><h4>Solicitar horas extra</h4><div class="sub">Gerencia la revisa. Cuando la autorice, te aparece el botón para iniciar y terminar tus horas extra.</div></div>
  <label class="lbl">¿Para cuándo?</label><select id="xp_d" class="fin">${opt(hoy, 'Hoy · ' + niceDate(hoy), sh.dia || hoy)}${opt(addDays(hoy, 1), 'Mañana · ' + niceDate(addDays(hoy, 1)), sh.dia || hoy)}</select>
  <label class="lbl">¿Cuántas horas más o menos?</label><select id="xp_h" class="fin">${[1, 2, 3, 4, 5, 6].map(n => opt(n, n + (n === 1 ? ' hora' : ' horas'), sh.horas || 2)).join('')}</select>
  <label class="lbl">¿Qué vas a hacer?</label><input id="xp_m" class="fin" maxlength="140" value="${esc(sh.mot || '')}" placeholder="Ej.: Cerrar el inventario de bodega">
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-xpsave ${S.busy ? 'disabled' : ''}>Enviar solicitud</button><button class="wide ghost" data-close>Cancelar</button>`);
}
async function xPedir() {
  const sh = S.sheet, dia = $('#xp_d').value, horas = +$('#xp_h').value, mot = $('#xp_m').value.trim().slice(0, 140);
  Object.assign(sh, { dia, horas, mot });
  if (mot.length < 4) { sh.err = 'Cuéntale a Gerencia qué vas a hacer'; return render(); }
  S.busy = true; sh.err = null; render();
  try {
    const b = writeBatch(db), ref = doc(C('extras'));
    b.set(ref, { sid: S.me.id, dia, horas, mot, estado: 'pendiente', at: serverTimestamp() });
    Object.values(S.staff).filter(p => p.role === 'admin' && p.active !== false && p.id !== S.me.id).forEach(p => b.set(doc(C('avisos')), { to: p.id, from: S.me.id, type: 'xpide', post: null, c: false, tx: `${dia === nowParts().day ? 'Hoy' : 'Mañana'} · ${horas} h · ${mot}`.slice(0, 140), at: serverTimestamp(), read: false, sent: false }));
    await b.commit(); S.busy = false; S.sheet = null; render(); toast('Solicitud enviada · te avisamos cuando la autoricen');
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo enviar: ' + (e.code || e.message); render(); }
}
// Gerencia: Gestión → Horas extra
function viewExtras(parte) {
  const xs = (S.extras || []).slice().sort((a, b) => (a.estado === 'pendiente' ? 0 : 1) - (b.estado === 'pendiente' ? 0 : 1) || b.dia.localeCompare(a.dia) || tsMs(b.at) - tsMs(a.at));
  const pend = xs.filter(x => x.estado === 'pendiente'), rest = xs.filter(x => x.estado !== 'pendiente').slice(0, 30);
  const row = x => { const p = dirP(x.sid), usado = x.estado === 'aprobado' && x.min; return `<div class="lrow">${av(p)}<div style="flex:1;min-width:0"><b>${esc(p.n)}</b><small>${x.dia === nowParts().day ? 'Hoy' : esc(niceDate(x.dia))} · ${x.horas || '?'} h · ${esc(x.mot || '')}${x.decidedBy ? ` · ${x.estado === 'aprobado' ? 'autorizó' : 'rechazó'} ${esc(first(dirP(x.decidedBy).n))}` : ''}</small></div>${x.estado === 'pendiente' ? `<button class="st g" style="border:0;cursor:pointer" data-xok="${x.id}">Autorizar</button><button class="st" style="border:0;cursor:pointer;background:var(--warn-bg);color:var(--warn);margin-left:4px" data-xno="${x.id}">No</button>` : `<span class="st ${x.estado === 'aprobado' ? 'g' : 'p'}">${x.estado === 'aprobado' ? '✓ autorizada' : 'rechazada'}</span>`}</div>`; };
  if (parte === 'pend') return pend.length ? `<div class="lcard">${pend.map(row).join('')}</div><div class="rsmall" style="margin:4px 2px 0">Al autorizarlas, ese día le aparece el botón para <b>iniciar y terminar</b> sus horas extra y lo que trabaje queda en la planilla.</div>` : '';
  return rest.length ? `<div class="lcard">${rest.map(row).join('')}</div>` : '<div class="empty">Todavía no hay horas extra.</div>';
}
async function xDecidir(id, ok) {
  const x = (S.extras || []).find(y => y.id === id); if (!x) return;
  try {
    const b = writeBatch(db);
    b.update(D('extras', id), { estado: ok ? 'aprobado' : 'rechazado', decidedBy: S.me.id, decidedAt: serverTimestamp() });
    b.set(doc(C('avisos')), { to: x.sid, from: S.me.id, type: 'xaut', post: null, c: ok, tx: ok ? `Autorizó tus horas extra de ${x.dia === nowParts().day ? 'hoy' : niceDate(x.dia)}. Ya puedes iniciarlas desde Inicio.` : `No autorizó tus horas extra de ${x.dia === nowParts().day ? 'hoy' : niceDate(x.dia)}.`, at: serverTimestamp(), read: false, sent: false });
    await b.commit(); toast(ok ? `Horas extra autorizadas · ${first(dirP(x.sid).n)} ya puede iniciarlas` : 'Solicitud rechazada');
  } catch (e) { console.error(e); toast('No se pudo guardar: ' + (e.code || e.message)); }
}

/* ===== ASIGNAR HORARIOS: la jefa de Ventas asigna, Gerencia aprueba =====
   Dos modelos (ver data.js):
   - Salcajá (todas las tiendas que no son de centro comercial): una semana fija de horas por día para todas
     y, por persona, qué días trabaja y cuáles descansa. Además, días especiales (p. ej. domingos) con las personas que van.
   - Centros comerciales: cada tienda tiene 3 turnos (A, B, C) con su hora y su día de descanso. Cada persona va en un turno
     todo el mes; las horas de los turnos se pueden ajustar por semana y cada mes se rotan (A→B→C→A).
   - Cada cambio de la jefa queda en hcambios como "pendiente" y se aplica cuando Gerencia lo aprueba. Si es para una fecha futura
     se guarda en staff.asigN / asigNDesde y se activa solo ese día.
   - Los cambios de turno entre compañeras van en cambios (tipo 'turno'): la compañera acepta y la jefa de Ventas aprueba. */
const canAsig = () => isAdmin() || isJefeVentas();
const asigGente = () => teamGente().filter(p => p.store !== 'of');
const hcPend = () => (S.hcam || []).filter(c => c.estado === 'pendiente');
// Horario de la tienda para asignar días: el aprobado o, si aún no tiene, el que está esperando aprobación
const horVista = sid => { const st = S.stores[sid] || {}; return ((hcPend().find(c => c.tipo === 'tienda' && (c.stores || [c.store]).includes(sid)) || {}).despues) || st.hor || null; };
const hcPendCount = () => isAdmin() ? hcPend().length : 0;
const sameArr = (a, b) => Array.isArray(a) && Array.isArray(b) && a.join() === b.join();
const mesSig = () => { const d = nowParts().day; const [y, m] = d.split('-').map(Number); return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`; };
const fechaLarga = ds => { const d = new Date(ds + 'T12:00:00'); return `${DIAS[d.getDay()].toLowerCase()} ${d.getDate()} de ${MESES_L[d.getMonth()]}`; };
const mesN = ds => MESES_L[Number(ds.slice(5, 7)) - 1];
const hc = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')}`; };
const rango = t => t ? `${hc(t.ini)} – ${hc(t.fin)}` : '';
// Grupos de tiendas: Salcajá (todas las que no son de centro comercial) o cada centro comercial por separado
const SALC = 'salcaja';
const grupoDe = sid => (S.stores[sid] || {}).mall ? sid : SALC;
const ordT = (a, b) => (a.order ?? 99) - (b.order ?? 99);
const tiendasGrupo = g => g === SALC ? Object.values(S.stores).filter(s => s.id !== 'of' && !s.mall).sort(ordT) : [S.stores[g]].filter(Boolean);
const grupoN = g => g === SALC ? 'Salcajá' : storeN(g);
// Semana de Salcajá: la de la primera tienda que ya la tenga (todas comparten la misma)
const horSalc = () => { for (const s of tiendasGrupo(SALC)) { const h = horVista(s.id); if (h && h.dia) return h; } return null; };
const SALC_INI = { modo: 'fija', tol: 5, dia: { 0: null, 1: { ini: '07:45', fin: '18:00' }, 2: { ini: '07:30', fin: '18:00' }, 3: { ini: '07:45', fin: '18:00' }, 4: { ini: '07:45', fin: '18:00' }, 5: { ini: '07:45', fin: '18:00' }, 6: { ini: '07:30', fin: '18:00' } } };
const TURNOS_INI = { A: { ini: '09:00', fin: '17:00', desc: 1 }, B: { ini: '11:00', fin: '19:00', desc: 2 }, C: { ini: '13:00', fin: '21:00', desc: 3 } };
// Lo que se ve hoy para una persona: propuesta pendiente, cambio programado o su asignación actual
const asigPendDe = sid => hcPend().find(c => c.tipo === 'persona' && c.sid === sid);
function asigBase(p) {
  const pc = asigPendDe(p.id); if (pc) return { a: pc.despues, k: 'pend', c: pc };
  if (Array.isArray(p.asigN) && p.asigNDesde > nowParts().day) return { a: p.asigN, k: 'prox' };
  if (Array.isArray(asigHoy(p))) return { a: asigHoy(p), k: 'ok' };
  return { a: asigSugerido(p), k: 'nada' };
}
// Sugerencia para quien aún no tiene asignación: los días de su plantilla actual (o la que tenía antes de "solo entrada y salida")
function asigSugerido(p) {
  const h = S.horarios[p.horario === H_LIBRE && p.horarioAntes ? p.horarioAntes : p.horario];
  if (!h || h.flex) return null;
  return [0, 1, 2, 3, 4, 5, 6].map(wd => (h.dias || []).includes(wd) && Number(p.descanso) !== wd ? 'c' : 'd');
}
// Resumen de días con las mismas horas: "Lun Mié Jue Vie 7:45 – 6:00 · Mar Sáb 7:30 – 6:00"
// "Lun Mar Mié" seguidos → "Lun a Mié"; los 7 → "Todos los días"
const diasCorto = d => { if (d.length === 7) return 'Todos los días'; const ix = d.map(x => SEMANA.indexOf(x)); return d.length >= 3 && ix.every((v, i) => !i || v === ix[i - 1] + 1) ? `${DIAS_C[d[0]]} a ${DIAS_C[d[d.length - 1]]}` : d.map(x => DIAS_C[x]).join(' '); };
const diasTxt = dia => { const g = []; for (const wd of SEMANA) { const t = dia[wd]; if (!t) continue; const k = rango(t), x = g.find(y => y.k === k); if (x) x.d.push(wd); else g.push({ k, d: [wd] }); } const cerr = SEMANA.filter(wd => !dia[wd]); return g.map(x => `${diasCorto(x.d)} ${x.k}`).concat(cerr.length ? [`${cerr.map(d => DIAS_C[d]).join(' ')} cerrado`] : []).join(' · '); };
const horTiendaTxt = (hor, sem) => {
  if (!hor) return '';
  if (sem && esTurnos(hor)) return `Semana del ${niceDate(sem)}: ` + LETRAS.filter(k => (hor.tu || {})[k]).map(k => `${TURNOS[k]} ${rango(horasTurno(hor, k, sem))}`).join(' · ');
  if (esTurnos(hor)) return LETRAS.filter(k => (hor.tu || {})[k]).map(k => `${TURNOS[k]} ${rango(hor.tu[k])} (descansa ${DIAS_C[hor.tu[k].desc]})`).join(' · ') + ` · tolerancia ${hor.tol ?? 5} min`;
  if (hor.dia) return diasTxt(hor.dia) + ` · tolerancia ${hor.tol ?? 5} min`;
  const xs = [`Abre ${hor.ini}–${hor.fin}`];
  if ((hor.mer || []).length && hor.merIni) xs.push(`${hor.mer.map(d => DIAS_C[d]).join(' y ')} (mercado) ${hor.merIni}–${hor.merFin}`);
  ['m', 't', 'x'].forEach(k => { const t = (hor.tm || {})[k]; if (t && t.ini) xs.push(`${TURNOS[k]} ${t.ini}–${t.fin}`); });
  xs.push(`tolerancia ${hor.tol ?? 5} min`);
  return xs.join(' · ');
};
const chipsSem = (a, hor) => `<span class="asem">${SEMANA.map(wd => { const c = (a || [])[wd] || 'd'; return `<i class="ac-${c}" title="${DIAS[wd]}: ${TURNOS[c]}">${DIAS_C[wd][0]}<b>${TURNO_C[c]}</b></i>`; }).join('')}</span>`;
// Cómo se ve una asignación en las listas: "Turno B" o los días de la semana
const hcc = t => hc(t).replace(/:00$/, '');
const asigVer = (a, hor) => esPorPersona(a) ? `<span class="asem ap">${SEMANA.map(wd => { const t = horaDeCod(a[wd]); return `<i class="${t ? 'ac-c' : 'ac-d'}" title="${DIAS[wd]}${t ? ' ' + rango(t) : ': descansa'}">${DIAS_C[wd][0]}<b>${t ? hcc(t.ini) : '·'}</b>${t ? `<small>${hcc(t.fin)}</small>` : ''}</i>`; }).join('')}</span>` : letraDe(a) && esTurnos(hor) ? `<b class="tchip t${letraDe(a)}">${TURNOS[letraDe(a)]}</b>` : chipsSem(a, hor);
function hcRow(c) {
  const adm = isAdmin(), quien = dirP(c.por), st = S.stores[c.store] || {}, pend = c.estado === 'pendiente';
  let what;
  if (c.tipo === 'tienda') what = `<b>${c.sem ? 'Horas de la semana' : 'Horario'} de ${esc((c.stores || []).length > 1 ? 'Salcajá' : st.n || 'la tienda')}</b>${c.sem ? '' : `<small>Antes: ${c.antes ? esc(horTiendaTxt(c.antes)) : 'sin horario'}</small>`}<small>Ahora: <b>${esc(horTiendaTxt(c.despues, c.sem))}</b></small>`;
  else if (c.tipo === 'especial') what = `<b>⭐ Día especial · ${espTxt(c)}</b><small>${rango(c)} · ${(c.sids || []).length} ${(c.sids || []).length === 1 ? 'persona' : 'personas'}</small><small>${esc((c.sids || []).map(s => first((S.staff[s] || dirP(s)).n || '')).join(', '))}</small>`;
  else {
    const p = S.staff[c.sid] || dirP(c.sid), hor = horVista(c.store);
    what = `<b>${esc(p.n || 'Persona')}</b><small>${esc(st.n || '')} · desde ${fechaLarga(c.desde)}</small><div class="hcab"><span>Antes</span>${c.antes ? asigVer(c.antes, hor) : '<em>sin asignar</em>'}</div><div class="hcab"><span>Ahora</span>${asigVer(c.despues, hor)}</div>${hor ? `<small>${esc(asigResumen(hor, c.despues))}</small>` : ''}`;
  }
  const est = pend ? '' : `<small>${c.estado === 'aprobado' ? '✅ Aprobado' : c.estado === 'rechazado' ? '✗ No aprobado' : '↩️ Reemplazado'}${c.decidedBy && c.decidedBy !== c.por ? ` por ${esc(first(dirP(c.decidedBy).n))}` : ''}${c.decEn ? ' · ' + ago(tsMs(c.decEn)) : ''}</small>`;
  return `<div class="crowc hcrow">${av(quien)}<div style="flex:1;min-width:0">${what}<small style="color:#9a9a9a">Envió ${esc(first(quien.n || ''))}${c.en ? ' · ' + ago(tsMs(c.en)) : ''}</small>${est}
    ${pend && adm ? `<div class="hcbtn"><button class="st g" data-hcok="${c.id}" ${S.busy ? 'disabled' : ''}>Aprobar</button><button class="st p" data-hcno="${c.id}" ${S.busy ? 'disabled' : ''}>No aprobar</button></div>` : ''}</div></div>`;
}
const sinAsig = p => !Array.isArray(asigHoy(p)) && !asigPendDe(p.id) && !Array.isArray(p.asigN);
function viewAsig() {
  const adm = isAdmin(), gente = asigGente(), pend = hcPend();
  let h = '';
  if (adm && pend.length) h += `<button class="wide ghost" data-sub="aprobar" style="margin:0 0 10px">⏳ ${pend.length} ${pend.length === 1 ? 'cambio de horario' : 'cambios de horario'} por aprobar</button>`;
  const mine = pend.filter(c => c.por === S.me.id);
  if (!adm && mine.length) h += `<div class="h3" style="margin-top:0">Esperando aprobación de Gerencia <span>${mine.length}</span></div><div class="lcard" style="margin-bottom:14px">${mine.map(hcRow).join('')}</div>`;
  const grupos = [...new Set(gente.map(p => grupoDe(p.store)))].sort((a, b) => a === SALC ? -1 : b === SALC ? 1 : ordT(S.stores[a], S.stores[b]));
  // Gerencia: la oficina y las plantillas de horario (antes era otra pestaña "Horarios") van aquí mismo
  if (adm) grupos.push('plant');
  if (!grupos.length) return `<div>${h}${espCard()}<div class="note">No tienes personas de tienda a tu cargo.</div></div>`;
  if (!S.asigStore || !grupos.includes(S.asigStore)) S.asigStore = grupos[0];
  h += espCard();
  const tPend = S.cambios.filter(c => c.tipo === 'turno' && c.estado === 'pendiente' && canDecide(c)).length;
  if (tPend) h += `<button class="wide ghost" data-sub="aprobar" style="margin:0 0 10px">🔄 ${tPend} ${tPend === 1 ? 'cambio de turno' : 'cambios de turno'} por aprobar</button>`;
  h += `<div class="achips">${grupos.map(g => { if (g === 'plant') return `<button data-astore="plant" class="${S.asigStore === g ? 'on' : ''}">Oficina <small>y plantillas</small></button>`; const xs = gente.filter(p => grupoDe(p.store) === g), sin = xs.filter(sinAsig).length; return `<button data-astore="${g}" class="${S.asigStore === g ? 'on' : ''}">${esc(grupoN(g))} <small>${xs.length}${sin ? ` · ${sin} sin asignar` : ''}</small></button>`; }).join('')}</div>`;
  const team = gente.filter(p => grupoDe(p.store) === S.asigStore).sort((a, b) => ordT(S.stores[a.store] || {}, S.stores[b.store] || {}) || a.n.localeCompare(b.n));
  const tLib = S.asigStore === 'plant' ? [] : team.filter(p => p.horario === H_LIBRE);
  h += S.asigStore === 'plant' ? `<div style="margin-top:10px">${viewHorarios()}</div>` : (tLib.length ? libreCard(S.asigStore, tLib) : '') + (S.asigStore === SALC ? asigSalcaja(team) : asigMall(S.stores[S.asigStore], team));
  const hist = (S.hcam || []).filter(c => c.estado !== 'pendiente' && (adm || c.por === S.me.id)).slice(0, 15);
  if (hist.length) h += `<div class="h3">Últimos cambios</div><div class="lcard">${hist.map(hcRow).join('')}</div>`;
  return `<div>${h}</div>`;
}
// Borrador de cambios de la jefa (por grupo) y lo que se ve para cada persona
const draftDe = g => (S.asigDraft || {})[g] || {};
const valsDe = (team, g) => { const dr = draftDe(g); return team.map(p => { const b = asigBase(p); return { p, b, a: dr[p.id] || b.a, chg: !!dr[p.id] && !sameArr(dr[p.id], b.a) }; }); };
const estTxt = v => v.chg ? '✏️ sin enviar' : v.b.k === 'pend' ? '⏳ por aprobar' : v.b.k === 'prox' ? `desde ${niceDate(v.p.asigNDesde)}` : v.p.horario === H_LIBRE ? '🕐 solo entrada y salida' : v.b.k === 'nada' ? 'sin asignar' : '';
function envioCard(nchg) {
  if (!nchg) return '';
  const ds = S.asigDesde || 'mes', hoy = nowParts().day, adm = isAdmin();
  return `<div class="lcard" style="padding:12px;margin-top:10px"><label class="lbl" style="margin-top:0">¿Desde cuándo?</label><select id="as_desde" class="fin">${opt('hoy', `Desde hoy (${niceDate(hoy)})`, ds)}${opt('mes', `Desde el 1 de ${mesN(mesSig())}`, ds)}${opt('otra', 'Otra fecha', ds)}</select>
    ${ds === 'otra' ? `<input id="as_fecha" class="fin" type="date" min="${hoy}" value="${S.asigFecha || addDays(hoy, 1)}">` : ''}
    ${S.asigErr ? `<div class="err">${esc(S.asigErr)}</div>` : ''}
    <button class="wide" data-asend ${S.busy ? 'disabled' : ''}>${adm ? `Guardar ${nchg} ${nchg === 1 ? 'cambio' : 'cambios'}` : `Enviar ${nchg} ${nchg === 1 ? 'cambio' : 'cambios'} a Gerencia`}</button><button class="wide ghost" data-asdrop>Descartar cambios</button></div>`;
}
// ---- Salcajá: semana fija + días por persona + días especiales ----
function asigSalcaja(team) {
  const hor = horSalc(), pendT = hcPend().find(c => c.tipo === 'tienda' && tiendasGrupo(SALC).some(s => (c.stores || [c.store]).includes(s.id)));
  let h = `<div class="lcard" style="padding:12px;margin:10px 0"><div class="ahd"><b>🕐 Semana de Salcajá</b><button class="lnk" data-asfija>${hor ? 'Editar' : 'Poner horas'}</button></div>`;
  if (!hor) return h + `<div class="rsmall" style="margin:4px 0 0">Pon la hora de entrada y salida de cada día. Vale para todas las tiendas de Salcajá.</div></div>`;
  h += `<div class="awk">${SEMANA.map(wd => { const t = hor.dia[wd]; return `<div class="${t ? '' : 'off'}">${DIAS_C[wd]}<b>${t ? hc(t.ini) : '—'}</b>${t ? `<small>${hc(t.fin)}</small>` : ''}</div>`; }).join('')}</div>`;
  if (pendT) h += `<div class="rsmall" style="margin:8px 0 0">⏳ Hay un cambio esperando aprobación de Gerencia.</div>`;
  h += `</div>`;
  const hoy = nowParts().day;
  // Días por persona
  const vals = valsDe(team, SALC);
  h += `<div class="rsmall" style="margin:0 2px 6px">Toca un día para cambiar entre <b>trabaja</b> y <b>descansa</b>. La semana se repite hasta que la cambies.</div><div class="atab"><table><thead><tr><th></th>${SEMANA.map(wd => `<th>${DIAS_C[wd]}</th>`).join('')}</tr></thead><tbody>`;
  let tcur = null;
  for (const v of vals) {
    if (v.p.store !== tcur) { tcur = v.p.store; h += `<tr class="agrp"><td colspan="8">${esc(storeN(tcur))}</td></tr>`; }
    const est = estTxt(v);
    h += `<tr class="${v.chg ? 'chg' : ''} ${v.b.k === 'nada' && !draftDe(SALC)[v.p.id] ? 'sug' : ''}"><td class="an">${esc(v.p.n)}${est ? `<small>${est}</small>` : ''}</td>${SEMANA.map(wd => { const c = (v.a || [])[wd], t = c && turnoHoras(hor, c === 'd' ? 'd' : 'c', wd); if (!hor.dia[wd]) return `<td><span class="ac ac-n">—</span></td>`; return `<td><button class="ac ${t ? 'ac-c' : c ? 'ac-d' : 'ac-n'}" data-acell="${v.p.id}|${wd}">${t ? hc(t.ini) : c ? 'Desc' : '–'}</button></td>`; }).join('')}</tr>`;
  }
  const cuenta = wd => vals.filter(v => v.a && v.a[wd] && v.a[wd] !== 'd' && hor.dia[wd]).length;
  h += `</tbody><tfoot><tr><td class="an">Trabajan</td>${SEMANA.map(wd => `<td>${hor.dia[wd] ? cuenta(wd) : ''}</td>`).join('')}</tr></tfoot></table></div>`;
  return h + envioCard(vals.filter(v => v.chg).length);
}
// ---- Centro comercial: horario por persona (Alan, 14 dic 2026) ----
// Cada persona con sus días, sus horas de cada día y su descanso. Ya no hay turnos A/B/C de la tienda
// (las asignaciones viejas con turno se siguen leyendo y se muestran con sus horas).
const codsDe = (p, a) => { const hor = horVista(p.store); return Array.isArray(a) ? [0, 1, 2, 3, 4, 5, 6].map(wd => codHora(turnoHoras(hor, a[wd], wd))) : null; };
function asigMall(st, team) {
  const vals = valsDe(team, st.id), nDr = vals.filter(v => v.chg).length;
  let h = `<div class="rsmall" style="margin:12px 2px 6px">Toca a una persona para poner <b>sus días, sus horas y su descanso</b>. Su semana se repite hasta que la cambies.</div>`;
  if (nDr) h += `<div class="rsmall" style="margin:0 2px 8px">✏️ ${nDr} ${nDr === 1 ? 'cambio' : 'cambios'} sin enviar (en rosa). Envíalos abajo.</div>`;
  h += `<div class="atab apers"><table><thead><tr><th></th>${SEMANA.map(wd => `<th>${DIAS_C[wd]}</th>`).join('')}</tr></thead><tbody>`;
  const cods = vals.map(v => v.b.k === 'nada' && !v.chg ? null : codsDe(v.p, v.a));
  vals.forEach((v, i) => {
    const est = estTxt(v), c = cods[i];
    h += `<tr class="${v.chg ? 'chg' : ''}" data-apers="${v.p.id}"><td class="an">${esc(v.p.n)}${est ? `<small>${est}</small>` : ''}</td>${SEMANA.map(wd => { const t = c && horaDeCod(c[wd]); return `<td>${!c ? '<span class="ac ac-n">–</span>' : t ? `<span class="ac ac-c ach"><b>${hc(t.ini)}</b><small>${hc(t.fin)}</small></span>` : '<span class="ac ac-d">Desc</span>'}</td>`; }).join('')}</tr>`;
  });
  const cuenta = wd => cods.filter(c => c && horaDeCod(c[wd])).length;
  h += `</tbody><tfoot><tr><td class="an">Trabajan</td>${SEMANA.map(wd => `<td>${cuenta(wd)}</td>`).join('')}</tr></tfoot></table></div>`;
  h += `<div class="rsmall" style="margin:6px 2px 10px">Arriba la hora de entrada y abajo la de salida. "Desc" = descansa.</div>`;
  return h + envioCard(nDr);
}
// Hoja: la semana de una persona de centro comercial
function apersPrevia(p) {
  const g = grupoDe(p.store), a = draftDe(g)[p.id] || asigBase(p).a, c = codsDe(p, a);
  if (c && c.some(x => horaDeCod(x))) return c;
  const h = S.horarios[p.horario === H_LIBRE && p.horarioAntes ? p.horarioAntes : p.horario];
  if (h && !h.flex && h.ini && h.fin) return [0, 1, 2, 3, 4, 5, 6].map(wd => (h.dias || []).includes(wd) && Number(p.descanso) !== wd ? `${h.ini}-${h.fin}` : 'd');
  return Array(7).fill('09:30-17:30');
}
const comunDe = a => { const n = {}; a.filter(x => horaDeCod(x)).forEach(x => { n[x] = (n[x] || 0) + 1; }); return Object.keys(n).sort((x, y) => n[y] - n[x])[0] || '09:30-17:30'; };
function apersSheet(sh) {
  const p = S.staff[sh.sid] || {}, a = sh.a = sh.a || apersPrevia(p), q = horaDeCod(sh.q || comunDe(a)), desc = SEMANA.filter(wd => a[wd] === 'd');
  const comp = asigGente().filter(x => x.store === p.store && x.id !== p.id).map(x => ({ x, c: codsDe(x, draftDe(grupoDe(x.store))[x.id] || asigBase(x).a) })).filter(o => o.c && o.c.some(y => horaDeCod(y)));
  return sheetWrap(`<h4>${esc(p.n || '')}</h4><div class="sub">${esc(storeN(p.store))} · sus días, horas y descanso</div>
  <div class="lcard aprap"><b>⚡ Rápido</b><div class="rsmall" style="margin:2px 0 4px">Pon su horario normal y su día de descanso, y luego ajusta el día que sea distinto.</div>
    ${tPar('apq', 'Horario', q)}<div class="tpar"><span>Descansa</span><select id="apq_d" class="fin">${opt(-1, 'Ningún día', desc.length === 1 ? desc[0] : -1)}${SEMANA.map(wd => opt(wd, DIAS[wd], desc.length === 1 ? desc[0] : -1)).join('')}</select></div>
    <button class="wide ghost" data-apfill style="margin:6px 0 0">Poner en toda la semana</button></div>
  <div class="apdias">${SEMANA.map(wd => { const t = horaDeCod(a[wd]); return `<div class="apdia ${t ? '' : 'off'}"><b>${DIAS_C[wd]}</b>${t ? `<input id="ap${wd}i" class="fin" type="time" value="${t.ini}"><em>a</em><input id="ap${wd}f" class="fin" type="time" value="${t.fin}">` : '<span class="apdesc">Descansa 🌷</span>'}<button class="lnk" data-aptog="${wd}">${t ? 'Descansa' : 'Trabaja'}</button></div>`; }).join('')}</div>
  ${comp.length ? `<div class="tpar" style="margin-top:10px"><span>Copiar de</span><select id="ap_cp" class="fin"><option value="">Elegir compañera…</option>${comp.map(o => opt(o.x.id, first(o.x.n), '')).join('')}</select></div>` : ''}
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}
  <button class="wide" data-apok>Listo</button><button class="wide ghost" data-close>Cancelar</button>
  <div class="rsmall" style="margin:6px 2px">Queda en la lista para enviar${isAdmin() ? '' : ' a Gerencia'}, con la fecha desde la que vale.</div>`, 'tall');
}
// Lee lo que está escrito en la hoja (sin validar) para no perderlo al volver a dibujar
function apersLee(sh) {
  SEMANA.forEach(wd => { if (sh.a[wd] !== 'd') { const i = vIn(`ap${wd}i`), f = vIn(`ap${wd}f`); sh.a[wd] = `${i || '00:00'}-${f || '00:00'}`; } });
  const qi = vIn('apqi'), qf = vIn('apqf'); if (qi || qf) sh.q = `${qi}-${qf}`;
}
function apersAccion(d) {
  const sh = S.sheet; if (!sh || sh.kind !== 'apers') return;
  apersLee(sh); sh.err = null;
  if (d.aptog !== undefined) { const wd = Number(d.aptog); sh.a[wd] = sh.a[wd] === 'd' ? (horaDeCod(sh.q) ? sh.q : comunDe(sh.a)) : 'd'; }
  if (d.apfill !== undefined) {
    let t; try { t = leePar('apq', 'Horario', true); } catch (e) { sh.err = e.message; return render(); }
    const dd = Number(vIn('apq_d')); sh.a = [0, 1, 2, 3, 4, 5, 6].map(wd => wd === dd ? 'd' : codHora(t));
  }
  if (d.apcp) { const x = S.staff[d.apcp]; const c = x && codsDe(x, draftDe(grupoDe(x.store))[x.id] || asigBase(x).a); if (c) { sh.a = [...c]; toast(`Copiado de ${first(x.n)}`); } }
  S._keepScroll = true; render();
}
function apersOk() {
  const sh = S.sheet, p = S.staff[sh.sid]; if (!p) return;
  apersLee(sh);
  try { SEMANA.forEach(wd => { if (sh.a[wd] !== 'd') { const t = leePar(`ap${wd}`, DIAS[wd], true); sh.a[wd] = codHora(t); } }); }
  catch (e) { sh.err = e.message; return render(); }
  if (!sh.a.some(c => horaDeCod(c))) { sh.err = 'Pon al menos un día de trabajo'; return render(); }
  const fuera = SEMANA.map(wd => { const t = horaDeCod(sh.a[wd]); return t && fueraAten(S.stores[p.store], t, wd); }).filter(Boolean);
  const g = grupoDe(p.store), dr = (S.asigDraft = S.asigDraft || {})[g] = (S.asigDraft[g] || {}), base = asigBase(p).a;
  if (base && sameArr(sh.a, base)) delete dr[p.id]; else dr[p.id] = [...sh.a];
  S.asigErr = null; S.sheet = null; S._keepScroll = true; render();
  if (fuera.length) toast('Ojo: ' + fuera[0] + '. Se puede enviar igual; queda señalado.');
}
function asigCell(sid, wd) {
  const p = S.staff[sid], hor = p && horVista(p.store); if (!hor) return;
  if (hor.dia && !hor.dia[wd]) return;
  const g = grupoDe(p.store), tds = turnosDe(hor), dr = (S.asigDraft = S.asigDraft || {})[g] = (S.asigDraft[g] || {});
  const base = asigBase(p).a;
  // Si la persona no tenía nada: todos los días abiertos como trabajo y el día tocado cambia
  const cur = dr[sid] ? [...dr[sid]] : base ? [...base] : [0, 1, 2, 3, 4, 5, 6].map(d => hor.dia ? (hor.dia[d] ? 'c' : 'd') : 'd');
  if (hor.dia) cur[wd] = turnoHoras(hor, cur[wd], wd) ? 'd' : 'c';
  else { const i = tds.indexOf(cur[wd]); cur[wd] = tds[(i + 1) % tds.length]; }
  if (base && sameArr(cur, base)) delete dr[sid]; else dr[sid] = cur;
  S.asigErr = null; S._keepScroll = true; render();
}
// Pasar a una persona a un turno (borrador)
function asigTurno(sid, k) {
  const p = S.staff[sid]; if (!p) return;
  const g = grupoDe(p.store), dr = (S.asigDraft = S.asigDraft || {})[g] = (S.asigDraft[g] || {}), base = asigBase(p).a, cur = Array(7).fill(k);
  if (base && sameArr(cur, base)) delete dr[sid]; else dr[sid] = cur;
  S.asigErr = null; S.sheet = null; S._keepScroll = true; render();
}
// Rotación del mes: cada quien pasa al turno siguiente (A→B→C→A) desde el 1 del mes que viene
function asigRotar(store) {
  const hor = horVista(store); if (!esTurnos(hor)) return;
  const ks = LETRAS.filter(k => hor.tu[k]), dr = (S.asigDraft = S.asigDraft || {})[store] = {};
  let n = 0;
  for (const p of asigGente().filter(x => x.store === store)) {
    const k = letraDe(asigHoy(p)) || letraDe(asigBase(p).a); if (!k || !ks.includes(k)) continue;
    const nk = ks[(ks.indexOf(k) + 1) % ks.length], cur = Array(7).fill(nk);
    if (!sameArr(cur, asigBase(p).a)) { dr[p.id] = cur; n++; }
  }
  S.asigDesde = 'mes'; S.asigErr = null; render();
  toast(n ? `Listo: revisa los turnos de ${mesN(mesSig())} y envíalos` : 'Ya está preparada la rotación');
}
// Cambios de horario: crea el registro (pendiente o, si es Gerencia, ya aprobado y aplicado)
function aplicarPersona(b, c) {
  const p = S.staff[c.sid]; if (!p) return null;
  const hoy = nowParts().day, upd = {};
  if (c.desde <= hoy) {
    Object.assign(upd, { asig: c.despues, asigDesde: c.desde, horario: H_TIENDA, descanso: -1, asigN: deleteField(), asigNDesde: deleteField() });
    if (p.horario !== H_TIENDA && p.horario !== H_LIBRE) upd.horarioAntes = p.horario || null;
  } else Object.assign(upd, { asigN: c.despues, asigNDesde: c.desde });
  b.update(D('staff', p.id), upd);
  return () => { Object.entries(upd).forEach(([k, v]) => { if (k === 'asigN' && c.desde <= hoy || k === 'asigNDesde' && c.desde <= hoy) delete p[k]; else p[k] = v; }); };
}
function aplicarTienda(b, c) {
  const ids = c.stores || [c.store];
  ids.forEach(id => b.update(D('stores', id), { hor: c.despues }));
  return () => ids.forEach(id => { if (S.stores[id]) S.stores[id].hor = c.despues; });
}
// Día especial aprobado: un registro en cambios por persona (trabaja ese día con esas horas) y un aviso a cada una
// Puede ser un solo día o varios seguidos (fecha → hasta); grp une los registros del mismo día especial
const espFechas = c => { const xs = []; for (let d = c.fecha; d <= (c.hasta || c.fecha) && xs.length < 31; d = addDays(d, 1)) xs.push(d); return xs; };
const espTxt = c => c.hasta && c.hasta !== c.fecha ? `${niceDate(c.fecha)} al ${niceDate(c.hasta)}` : fechaLarga(c.fecha).replace(/^./, m => m.toUpperCase());
function aplicarEspecial(b, c) {
  const ds = espFechas(c);
  for (const sid of c.sids || []) {
    const p = S.staff[sid]; if (!p) continue;
    for (const d of ds) b.set(doc(C('cambios')), { tipo: 'especial', grp: c.id || null, sid, dept: p.dept || null, store: p.store, rest: d, work: d, ini: c.ini, fin: c.fin, mot: '', estado: 'aprobado', by: c.por, at: serverTimestamp(), decidedBy: S.me.id });
    if (sid !== S.me.id) b.set(doc(C('avisos')), { to: sid, from: S.me.id, type: 'hesp', post: null, c: true, tx: `${espTxt(c)}, ${rango(c)}`.slice(0, 140), at: serverTimestamp(), read: false, sent: false });
  }
  return null;
}
// Días especiales que vienen (los ve Gerencia completos; la jefa de Ventas, los de su gente) y los que esperan aprobación
function espCard() {
  const hoy = nowParts().day, adm = isAdmin(), g = {};
  S.cambios.filter(c => c.tipo === 'especial' && c.estado === 'aprobado' && c.rest >= hoy && S.staff[c.sid] && (adm || canGrant(c.sid))).forEach(c => {
    const k = c.grp || `${c.rest}|${c.ini}|${c.fin}`, x = g[k] = g[k] || { fecha: c.rest, hasta: c.rest, ini: c.ini, fin: c.fin, sids: [] };
    if (c.rest < x.fecha) x.fecha = c.rest; if (c.rest > x.hasta) x.hasta = c.rest; if (!x.sids.includes(c.sid)) x.sids.push(c.sid);
  });
  const pend = hcPend().filter(c => c.tipo === 'especial' && (adm || c.por === S.me.id));
  const filas = [...Object.values(g), ...pend.map(c => ({ fecha: c.fecha, hasta: c.hasta || c.fecha, ini: c.ini, fin: c.fin, sids: c.sids || [], pend: true }))].sort((a, b) => a.fecha.localeCompare(b.fecha));
  let h = `<div class="lcard" style="padding:12px;margin:0 0 10px"><div class="ahd"><b>⭐ Días especiales</b><button class="lnk" data-esnew>＋ Agregar día especial</button></div>`;
  h += filas.length ? filas.map(x => `<div class="aesp ${x.pend ? 'pend' : ''}"><div class="ahd"><b>${espTxt(x)}</b>${x.pend ? '<span class="st y">Por aprobar</span>' : ''}</div><small>${rango(x)} · ${x.sids.length} ${x.sids.length === 1 ? 'persona' : 'personas'}</small><div class="appl">${x.sids.map(s => `<span>${av(dirP(s))}${esc(first((S.staff[s] || dirP(s)).n || ''))}</span>`).join('')}</div></div>`).join('')
    : `<div class="rsmall" style="margin:4px 0 0">Para un día (o varios) fuera de lo normal, como un domingo o un inventario: eliges la fecha, las horas y quiénes trabajan, de tienda u oficina. A cada quien le aparece en su horario.</div>`;
  return h + `</div>`;
}
const avisarGer = (b, tx) => Object.values(S.staff).filter(p => p.role === 'admin' && p.active !== false && p.id !== S.me.id).forEach(p => b.set(doc(C('avisos')), { to: p.id, from: S.me.id, type: 'hpide', post: null, c: false, tx: tx.slice(0, 140), at: serverTimestamp(), read: false, sent: false }));
async function asigEnviar() {
  const g = S.asigStore, dr = draftDe(g), hoy = nowParts().day, adm = isAdmin();
  const sel = $('#as_desde') ? $('#as_desde').value : 'mes', fecha = $('#as_fecha') ? $('#as_fecha').value : '';
  const desde = sel === 'hoy' ? hoy : sel === 'mes' ? mesSig() : fecha;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde || '') || desde < hoy) { S.asigErr = 'Elige una fecha de hoy en adelante'; return render(); }
  const ids = Object.keys(dr).filter(sid => S.staff[sid] && !sameArr(dr[sid], asigBase(S.staff[sid]).a));
  if (!ids.length) return;
  S.busy = true; render();
  try {
    // Las reglas leen la ficha de cada persona (canGrant) y Firestore solo deja 20 lecturas así por lote:
    // con muchas personas a la vez se manda en grupos de 8 (13 dic 2026: 26 cambios de Astrid daban permission-denied)
    const after = [];
    for (let i = 0; i < ids.length; i += 8) {
    const b = writeBatch(db), parte = ids.slice(i, i + 8), ultimo = i + 8 >= ids.length;
    for (const sid of parte) {
      const p = S.staff[sid], prev = asigPendDe(sid);
      if (prev) b.update(D('hcambios', prev.id), { estado: 'reemplazado', decidedBy: S.me.id, decEn: serverTimestamp() });
      const c = { tipo: 'persona', sid, store: p.store, antes: (Array.isArray(p.asigN) ? p.asigN : asigHoy(p)) || null, despues: dr[sid], desde, por: S.me.id, en: serverTimestamp(), estado: adm ? 'aprobado' : 'pendiente' };
      if (adm) { c.decidedBy = S.me.id; c.decEn = serverTimestamp(); after.push(aplicarPersona(b, c)); }
      b.set(doc(C('hcambios')), c);
    }
    if (!adm && ultimo) avisarGer(b, `${ids.length} ${ids.length === 1 ? 'cambio' : 'cambios'} de horario en ${grupoN(g)} · desde ${niceDate(desde)}`);
    await b.commit(); after.splice(0).forEach(f => f && f());
    }
    delete S.asigDraft[g]; S.busy = false; S.asigErr = null; render();
    toast(adm ? 'Horarios guardados' : 'Enviado a Gerencia para aprobación');
  } catch (e) { console.error(e); S.busy = false; S.asigErr = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}
async function hcDecidir(ids, ok) {
  const cs = ids.map(id => (S.hcam || []).find(c => c.id === id)).filter(c => c && c.estado === 'pendiente'); if (!cs.length) return;
  // Los días de una persona necesitan el horario de su tienda: si aún no está aprobado, hay que aprobarlo junto (o antes)
  const falta = ok && cs.find(c => c.tipo === 'persona' && !esPorPersona(c.despues) && !(S.stores[c.store] || {}).hor && !cs.some(x => x.tipo === 'tienda' && (x.stores || [x.store]).includes(c.store)));
  if (falta) return toast(`Primero aprueba el horario de ${storeN(falta.store)}`);
  // Primero las tiendas, para que los turnos de las personas ya existan
  cs.sort((a, b) => (a.tipo === 'tienda' ? 0 : 1) - (b.tipo === 'tienda' ? 0 : 1));
  S.busy = true; render();
  try {
    const b = writeBatch(db), after = [], quien = {};
    for (const c of cs) {
      b.update(D('hcambios', c.id), { estado: ok ? 'aprobado' : 'rechazado', decidedBy: S.me.id, decEn: serverTimestamp() });
      if (ok) after.push(c.tipo === 'tienda' ? aplicarTienda(b, c) : c.tipo === 'especial' ? aplicarEspecial(b, c) : aplicarPersona(b, c));
      if (c.por !== S.me.id) (quien[c.por] = quien[c.por] || []).push(c);
    }
    const nom = c => c.tipo === 'tienda' ? 'Horario de ' + ((c.stores || []).length > 1 ? 'Salcajá' : storeN(c.store)) : c.tipo === 'especial' ? 'Día especial ' + niceDate(c.fecha) : first((S.staff[c.sid] || {}).n || '');
    Object.entries(quien).forEach(([to, xs]) => b.set(doc(C('avisos')), { to, from: S.me.id, type: 'haut', post: null, c: ok, tx: `${xs.length === 1 ? nom(xs[0]) : xs.length + ' cambios de horario'}`.slice(0, 140), at: serverTimestamp(), read: false, sent: false }));
    await b.commit(); after.forEach(f => f && f());
    S.busy = false; render(); toast(ok ? (cs.length === 1 ? 'Cambio aprobado' : `${cs.length} cambios aprobados`) : 'Cambio no aprobado');
  } catch (e) { console.error(e); S.busy = false; render(); toast('No se pudo guardar: ' + (e.code || e.message)); }
}
// Guarda un cambio de horario de tienda(s): pendiente para la jefa, aplicado si es Gerencia
async function hcTienda(ids, hor, extra, txt) {
  const adm = isAdmin(), b = writeBatch(db), after = [];
  hcPend().filter(c => c.tipo === 'tienda' && (c.stores || [c.store]).some(id => ids.includes(id)) && (adm || c.por === S.me.id)).forEach(prev => b.update(D('hcambios', prev.id), { estado: 'reemplazado', decidedBy: S.me.id, decEn: serverTimestamp() }));
  const c = { tipo: 'tienda', store: ids[0], ...(ids.length > 1 ? { stores: ids } : {}), ...extra, antes: (S.stores[ids[0]] || {}).hor || null, despues: hor, desde: nowParts().day, por: S.me.id, en: serverTimestamp(), estado: adm ? 'aprobado' : 'pendiente' };
  if (adm) { c.decidedBy = S.me.id; c.decEn = serverTimestamp(); after.push(aplicarTienda(b, c)); } else avisarGer(b, txt);
  b.set(doc(C('hcambios')), c);
  await b.commit(); after.forEach(f => f && f());
  return adm;
}
const tPar = (id, lbl, t) => `<div class="tpar"><span>${lbl}</span><input id="${id}i" class="fin" type="time" value="${(t || {}).ini || ''}"><em>a</em><input id="${id}f" class="fin" type="time" value="${(t || {}).fin || ''}"></div>`;
const vIn = id => ($('#' + id) || {}).value || '';
function leePar(a, lbl, req) { const i = vIn(a + 'i'), f = vIn(a + 'f'); if (!i && !f) { if (req) throw new Error(`${lbl}: pon la hora de entrar y la de salir`); return null; } if (!i || !f) throw new Error(`${lbl}: pon la hora de entrar y la de salir`); if (toMin(f) <= toMin(i)) throw new Error(`${lbl}: la salida debe ser después de la entrada`); return { ini: i, fin: f }; }
// Horario de atención: lo que queda fuera se guarda igual, con aviso
const atenTxt = st => 'Abre ' + diasTxt(atenDe(st)).replace(/cerrado/, 'cerrada');
function revisaAten(xs) {
  // Solo avisa: lo que queda fuera del horario de la tienda se guarda igual y se señala (no se bloquea)
  const malos = [...new Set(xs.filter(Boolean))]; if (malos.length) toast('Ojo: ' + malos[0] + '. Se guardó igual y queda señalado como fuera de horario.');
  return true;
}
const subApr = () => isAdmin() ? 'Se aplica al guardar' : 'Gerencia lo aprueba antes de aplicarse';
const btnApr = (attr, l) => `<button class="wide" ${attr} ${S.busy ? 'disabled' : ''}>${isAdmin() ? 'Guardar' : l || 'Enviar a Gerencia'}</button><button class="wide ghost" data-close>Cancelar</button>`;
// Hoja: semana de Salcajá (horas de cada día; vacío = cerrado)
function asfijaSheet(sh) {
  const x = horSalc() || SALC_INI;
  return sheetWrap(`<h4>Semana de Salcajá</h4><div class="sub">${subApr()} · vale para todas las tiendas de Salcajá</div>
  <div class="rsmall" style="margin:0 0 6px">Deja vacío el día en que no se abre. Los domingos que sí se abren se ponen como día especial.</div>
  ${SEMANA.map(wd => tPar('af' + wd, DIAS[wd], x.dia[wd])).join('')}
  <label class="lbl">Tolerancia (min)</label><input id="af_tol" class="fin" type="number" min="0" max="60" value="${x.tol ?? 5}">
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}${btnApr('data-asfijasave')}`);
}
async function asfijaGuardar() {
  const sh = S.sheet; let hor;
  try {
    const dia = {}; SEMANA.forEach(wd => { dia[wd] = leePar('af' + wd, DIAS[wd]); });
    if (!SEMANA.some(wd => dia[wd])) throw new Error('Pon al menos un día');
    hor = { modo: 'fija', dia, tol: Math.max(0, Math.min(60, Number(vIn('af_tol')) || 0)) };
    revisaAten(tiendasGrupo(SALC).flatMap(st => SEMANA.map(wd => dia[wd] && fueraAten(st, dia[wd], wd))));
  } catch (e) { sh.err = e.message; return render(); }
  const ids = tiendasGrupo(SALC).map(s => s.id), old = horSalc();
  if (old && JSON.stringify(old.dia) === JSON.stringify(hor.dia) && old.tol === hor.tol && ids.every(id => (S.stores[id] || {}).hor && S.stores[id].hor.dia)) { S.sheet = null; return render(); }
  S.busy = true; sh.err = null; render();
  try { const adm = await hcTienda(ids, hor, {}, `Semana de Salcajá: ${diasTxt(hor.dia)}`); S.busy = false; S.sheet = null; render(); toast(adm ? 'Semana de Salcajá guardada' : 'Enviado a Gerencia para aprobación'); }
  catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}
// Hoja: los 3 turnos de un centro comercial
function asturnosSheet(sh) {
  const st = S.stores[sh.store] || {}, x = horVista(sh.store), tu = esTurnos(x) ? x.tu : TURNOS_INI;
  return sheetWrap(`<h4>Turnos de ${esc(st.n || '')}</h4><div class="sub">${subApr()}</div>
  <div class="rsmall" style="margin:0 0 6px">Cada turno con su hora y su día de descanso. Si la tienda solo usa 2, deja vacío el tercero.</div>
  ${LETRAS.map(k => `<div class="aturno t${k}" style="margin:8px 0">${tPar('at' + k, TURNOS[k], tu[k])}<div class="tpar"><span>Descansa</span><select id="at${k}d" class="fin">${SEMANA.map(wd => opt(wd, DIAS[wd], (tu[k] || {}).desc ?? -1)).join('')}</select></div></div>`).join('')}
  <label class="lbl">Tolerancia (min)</label><input id="at_tol" class="fin" type="number" min="0" max="60" value="${(x || {}).tol ?? 5}">
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}${btnApr('data-asturnossave')}`);
}
async function asturnosGuardar() {
  const sh = S.sheet, st = S.stores[sh.store], old = horVista(sh.store); let hor;
  try {
    const tu = {}; LETRAS.forEach(k => { const t = leePar('at' + k, TURNOS[k]); if (t) tu[k] = { ...t, desc: Number(vIn(`at${k}d`)) }; });
    if (!Object.keys(tu).length) throw new Error('Pon al menos un turno');
    // No dejar sin turno a quien ya lo usa
    const usan = k => Object.values(S.staff).filter(p => p.store === sh.store && p.active !== false && [p.asig, p.asigN, (asigPendDe(p.id) || {}).despues].some(a => letraDe(a) === k));
    for (const k of LETRAS) if (!tu[k] && usan(k).length) throw new Error(`${usan(k).map(p => first(p.n)).join(', ')} ${usan(k).length === 1 ? 'está' : 'están'} en el ${TURNOS[k]}: pásalas a otro turno antes de quitarlo`);
    // Se guarda junto con lo anterior para que quien aún tiene el horario viejo siga igual hasta que la pasen a un turno
    hor = { ...(old || {}), modo: 'turnos', tu, sem: (old || {}).sem || {}, tol: Math.max(0, Math.min(60, Number(vIn('at_tol')) || 0)) };
    revisaAten(Object.entries(tu).flatMap(([k, t]) => SEMANA.filter(wd => wd !== t.desc).map(wd => { const e = fueraAten(st, t, wd); return e && `${TURNOS[k]}: ${e}`; })));
  } catch (e) { sh.err = e.message; return render(); }
  if (old && JSON.stringify(old) === JSON.stringify(hor)) { S.sheet = null; return render(); }
  S.busy = true; sh.err = null; render();
  try { const adm = await hcTienda([sh.store], hor, {}, `Turnos de ${st.n}: ${horTiendaTxt(hor)}`); S.busy = false; S.sheet = null; render(); toast(adm ? 'Turnos guardados' : 'Enviado a Gerencia para aprobación'); }
  catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}
// Hoja: horas de los turnos para una semana
function assemSheet(sh) {
  const st = S.stores[sh.store] || {}, x = horVista(sh.store), lun = sh.lun, ks = LETRAS.filter(k => x.tu[k]);
  return sheetWrap(`<h4>Horas de la semana</h4><div class="sub">${esc(st.n || '')} · del ${niceDate(lun)} al ${niceDate(addDays(lun, 6))} · ${subApr()}</div>
  <div class="rsmall" style="margin:0 0 6px">Solo para esta semana. Las demás semanas siguen con las horas de cada turno.</div>
  ${ks.map(k => `<div class="aturno t${k}" style="margin:8px 0">${tPar('as' + k, TURNOS[k], horasTurno(x, k, lun))}<small class="rsmall">Normal: ${rango(x.tu[k])}</small></div>`).join('')}
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}${btnApr('data-assemsave')}`);
}
async function assemGuardar() {
  const sh = S.sheet, st = S.stores[sh.store], old = horVista(sh.store), lun = sh.lun; let hor;
  try {
    const w = {}; LETRAS.filter(k => old.tu[k]).forEach(k => { const t = leePar('as' + k, TURNOS[k], true); if (t.ini !== old.tu[k].ini || t.fin !== old.tu[k].fin) w[k] = t; });
    // Solo se guardan las semanas de hoy en adelante
    const sem = Object.fromEntries(Object.entries(old.sem || {}).filter(([d]) => d >= lunesDe(nowParts().day) && d !== lun));
    if (Object.keys(w).length) sem[lun] = w;
    hor = { ...old, sem };
    revisaAten(Object.entries(w).flatMap(([k, t]) => SEMANA.filter(wd => wd !== old.tu[k].desc).map(wd => { const e = fueraAten(st, t, wd); return e && `${TURNOS[k]}: ${e}`; })));
  } catch (e) { sh.err = e.message; return render(); }
  if (JSON.stringify(old) === JSON.stringify(hor)) { S.sheet = null; return render(); }
  S.busy = true; sh.err = null; render();
  try { const adm = await hcTienda([sh.store], hor, { sem: lun }, `${st.n}, ${horTiendaTxt(hor, lun)}`); S.busy = false; S.sheet = null; render(); toast(adm ? 'Horas de la semana guardadas' : 'Enviado a Gerencia para aprobación'); }
  catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}
// Hoja: elegir el turno de una persona
function aturnoSheet(sh) {
  const p = S.staff[sh.sid] || {}, hor = horVista(p.store), cur = letraDe(draftDe(grupoDe(p.store))[p.id] || asigBase(p).a);
  return sheetWrap(`<h4>${esc(p.n || '')}</h4><div class="sub">${esc(storeN(p.store))} · ¿en qué turno va?</div>
  ${LETRAS.filter(k => hor.tu[k]).map(k => `<button class="aopc t${k} ${cur === k ? 'on' : ''}" data-aturnok="${p.id}|${k}"><b>${TURNOS[k]}</b><small>${rango(hor.tu[k])} · descansa ${DIAS[hor.tu[k].desc].toLowerCase()}</small>${cur === k ? '<i>✓</i>' : ''}</button>`).join('')}
  <div class="rsmall" style="margin:8px 2px">El cambio queda en la lista para enviar${isAdmin() ? '' : ' a Gerencia'}, con la fecha desde la que vale.</div><button class="wide ghost" data-close>Cancelar</button>`);
}
// Hoja: nuevo día especial (para cualquiera: tienda u oficina)
// Gente: Gerencia elige a cualquiera que marca; la jefa de Ventas, a su equipo
const espGente = () => (isAdmin() ? Object.values(S.staff).filter(p => p.active !== false && !isSup(p) && p.id !== S.me.id) : teamGente())
  .sort((a, b) => (esOficina(b) - esOficina(a)) || ordT(S.stores[a.store] || {}, S.stores[b.store] || {}) || a.n.localeCompare(b.n));
function esnewSheet(sh) {
  const hoy = nowParts().day, gente = espGente();
  let dom = hoy; while (new Date(dom + 'T12:00:00').getDay() !== 0) dom = addDays(dom, 1);
  const sel = new Set(sh.sids || []);
  let tcur = null, lista = '';
  for (const p of gente) { if (p.store !== tcur) { tcur = p.store; lista += `<div class="ahd gh" style="margin:10px 2px 2px"><span>${esc(storeN(tcur))}</span><button class="lnk" data-estodos="${tcur}">Todos</button></div>`; } lista += `<label class="urow"><div style="flex:1;min-width:0"><b>${esc(p.n)}</b><small>${esc(p.puesto || (PUESTOS[ptoOf(p)] || {}).l || "")}</small></div><input type="checkbox" data-espick="${p.id}" data-st="${p.store}" ${sel.has(p.id) ? 'checked' : ''}></label>`; }
  return sheetWrap(`<h4>⭐ Día especial</h4><div class="sub">${subApr()}</div>
  <div style="display:flex;gap:8px"><div style="flex:1"><label class="lbl">Fecha</label><input id="es_fecha" class="fin" type="date" min="${hoy}" value="${sh.fecha || dom}"></div><div style="flex:1"><label class="lbl">Hasta <span style="font-weight:400;color:#737373">(si son varios días)</span></label><input id="es_hasta" class="fin" type="date" min="${hoy}" value="${sh.hasta || ''}"></div></div>
  ${tPar('es_', 'Horas', { ini: sh.ini || '08:00', fin: sh.fin || '14:00' })}
  <label class="lbl">¿Quiénes trabajan? <span id="es_n">${sel.size}</span></label><div class="placc">${lista}</div>
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}${btnApr('data-essave')}`, 'tall');
}
async function esGuardar() {
  const sh = S.sheet, fecha = vIn('es_fecha'), hasta = vIn('es_hasta'), sids = [...document.querySelectorAll('[data-espick]:checked')].map(x => x.dataset.espick);
  Object.assign(sh, { fecha, hasta, sids, ini: vIn('es_i'), fin: vIn('es_f') });
  let t; try { t = leePar('es_', 'Horas', true); } catch (e) { sh.err = e.message; return render(); }
  Object.assign(sh, t);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha < nowParts().day) { sh.err = 'Elige una fecha de hoy en adelante'; return render(); }
  if (hasta && (hasta < fecha || hasta > addDays(fecha, 30))) { sh.err = '"Hasta" debe ser después de la fecha y como máximo 31 días'; return render(); }
  if (!sids.length) { sh.err = 'Elige al menos una persona'; return render(); }
  try { const ds = espFechas({ fecha, hasta }); revisaAten(sids.flatMap(sid => ds.map(d => fueraAten(S.stores[(S.staff[sid] || {}).store], t, new Date(d + 'T12:00:00').getDay())))); } catch (e) { sh.err = e.message; return render(); }
  S.busy = true; sh.err = null; render();
  try {
    const adm = isAdmin(), b = writeBatch(db), ref = doc(C('hcambios')), h2 = hasta && hasta !== fecha ? hasta : null;
    const c = { tipo: 'especial', grupo: 'todos', store: S.staff[sids[0]].store, fecha, ...(h2 ? { hasta: h2 } : {}), ini: t.ini, fin: t.fin, sids, desde: fecha, por: S.me.id, en: serverTimestamp(), estado: adm ? 'aprobado' : 'pendiente' };
    if (adm) { c.decidedBy = S.me.id; c.decEn = serverTimestamp(); aplicarEspecial(b, { ...c, id: ref.id }); } else avisarGer(b, `Día especial ${espTxt(c)}, ${rango(t)} · ${sids.length} ${sids.length === 1 ? 'persona' : 'personas'}`);
    b.set(ref, c);
    await b.commit(); S.busy = false; S.sheet = null; render(); toast(adm ? 'Día especial guardado' : 'Enviado a Gerencia para aprobación');
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}
// Cambios programados que ya llegaron a su fecha: los activa Gerencia o Sistemas al abrir la app (el servidor también lo hace)
async function promoverAsig() {
  if (!canUsers()) return;
  const hoy = nowParts().day, xs = Object.values(S.staff).filter(p => Array.isArray(p.asigN) && p.asigNDesde && p.asigNDesde <= hoy);
  if (!xs.length) return;
  try {
    const b = writeBatch(db), after = xs.map(p => aplicarPersona(b, { sid: p.id, despues: p.asigN, desde: p.asigNDesde }));
    await b.commit(); after.forEach(f => f && f()); render();
  } catch (e) { console.error('promoverAsig', e); }
}

/* ===== MI HORARIO: la semana de cada quien y los cambios de turno con una compañera ===== */
// Lo que le toca a una persona en una fecha: { t: {ini, fin} | null, k: 'especial' | 'turno' | 'permiso' | 'descanso' }
function diaDe(p, d) {
  const hor = horP(p);
  if (!worksOn(p, hor, d, S.cambios)) { const r = restReason(p, hor, d, S.cambios); return { t: null, k: r.k === 'permiso' ? 'permiso' : r.k === 'cambio' && r.c && r.c.tipo === 'turno' ? 'turno' : 'descanso' }; }
  const h = horDe(p, d); return { t: h && !h.flex ? { ini: h.ini, fin: h.fin } : null, k: h && h.dcam || (h && h.perm ? 'permiso' : '') };
}
// Cambios de turno: la compañera debe aceptar (espera), luego la jefa de Ventas aprueba (pendiente → aprobado)
const usaTurnos = p => !!p && (esTurnos((S.stores[p.store] || {}).hor) && !!letraDe(asigHoy(p)) || !!(S.stores[p.store] || {}).mall && esPorPersona(asigHoy(p)));
const tPara = (c, sid) => (c.para || {})[sid];
const tTxt = t => t ? rango(t) : 'descansa';
function miAsigTxt(u, hor) {
  const st = S.stores[u.store] || {}, hoy = nowParts().day, tu = hor.turno && (st.hor || {}).tu && st.hor.tu[hor.turno];
  let h = tu ? `<b>${TURNOS[hor.turno]}</b> · ${rango(tu)} · descansas el ${DIAS[tu.desc].toLowerCase()}` : `<b>${esc(hor.n)}</b>`;
  h += `<div class="mias">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(hoy, i), x = diaDe(u, d); const ic = x.k === 'especial' ? '⭐ ' : x.k === 'turno' ? '🔄 ' : x.k === 'permiso' ? '📝 ' : ''; return `<div class="${i === 0 ? 'hoy' : ''} ${x.k === 'especial' || x.k === 'turno' ? 'esp' : ''}"><span>${ic}${i === 0 ? '<b>Hoy</b> · ' : ''}${niceDate(d)}${x.k === 'especial' ? ' · especial' : x.k === 'turno' ? ' · cambio de turno' : ''}</span><b>${x.t ? rango(x.t) : x.k === 'permiso' ? 'Permiso' : 'Descansas 🌷'}</b></div>`; }).join('')}</div>`;
  if (Array.isArray(u.asigN) && u.asigNDesde > hoy) h += `<div style="margin-top:8px">📅 Desde el <b>${fechaLarga(u.asigNDesde)}</b>: ${esc(asigResumen(st.hor, u.asigN))}</div>`;
  return h;
}
function misTurnos() {
  const u = S.me; if (!usaTurnos(u)) return '';
  const hoy = nowParts().day, xs = S.cambios.filter(c => c.tipo === 'turno' && (c.sid === u.id || c.con === u.id) && c.rest >= hoy).sort((a, b) => a.rest.localeCompare(b.rest));
  let h = `<div class="h3">Cambios de turno</div><button class="act sec" data-tswap style="padding:12px;font-size:15px;width:100%;margin-bottom:8px"><span class="ic">${ico('swap')}</span><span>Cambiar turno con una compañera<small>Ella acepta y la jefa de Ventas lo aprueba</small></span></button>`;
  for (const c of xs) {
    const yo = c.sid === u.id, otra = dirP(yo ? c.con : c.sid), paso = c.estado === 'espera' ? 1 : c.estado === 'pendiente' ? 2 : 3;
    h += `<div class="lcard tswap"><div class="ahd"><b>${niceDate(c.rest)}</b>${chipT(c)}</div><div class="rsmall">${yo ? 'Le pediste a' : 'Te pide'} <b>${esc(first(otra.n || ''))}</b> cambiar: tú ${tTxt(tPara(c, u.id))}, ${esc(first(otra.n || ''))} ${tTxt(tPara(c, otra.id))}</div>
      ${['rechazado', 'anulado'].includes(c.estado) ? '' : `<div class="tsteps"><span class="dn">✓ ${yo ? 'Pediste' : `${esc(first(otra.n || ''))} pidió`}</span><span class="${paso > 1 ? 'dn' : 'nw'}">${paso > 1 ? '✓ ' : ''}${yo ? esc(first(otra.n || '')) : 'Tú'} ${paso > 1 ? 'aceptó' : 'acepta'}</span><span class="${paso > 2 ? 'dn' : paso === 2 ? 'nw' : ''}">${paso > 2 ? '✓ Aprobado' : 'Jefa de Ventas'}</span></div>`}
      ${!yo && c.estado === 'espera' ? `<div class="two"><button class="wide" data-tacepta="${c.id}" style="margin:0" ${S.busy ? 'disabled' : ''}>Aceptar</button><button class="wide ghost" data-tno="${c.id}" style="margin:0" ${S.busy ? 'disabled' : ''}>No puedo</button></div>` : ''}</div>`;
  }
  return h;
}
const chipT = c => c.estado === 'espera' ? '<span class="st y">Espera a la compañera</span>' : chipC(c);
function tswapSheet(sh) {
  const u = S.me, hoy = nowParts().day, days = []; for (let i = 0; i < 21; i++) days.push(addDays(hoy, i));
  const d = sh.dia || days[0], mio = diaDe(u, d);
  const comp = Object.values(S.staff).filter(p => p.id !== u.id && p.active !== false && p.store === u.store && !isSup(p) && horP(p)).map(p => ({ p, x: diaDe(p, d) })).filter(o => o.x.k !== 'permiso' && (!!o.x.t !== !!mio.t || (o.x.t && mio.t && (o.x.t.ini !== mio.t.ini || o.x.t.fin !== mio.t.fin))));
  return sheetWrap(`<h4>🔄 Cambiar turno</h4><div class="sub">Tu compañera acepta y luego la jefa de Ventas lo aprueba</div>
  <label class="lbl">¿Qué día?</label><select id="ts_d" class="fin">${days.map(x => { const m = diaDe(u, x); return opt(x, `${niceDate(x)}${x === hoy ? ' · hoy' : ''} · tú: ${tTxt(m.t)}`, d); }).join('')}</select>
  <label class="lbl">¿Con quién? (ese día tiene otro horario)</label>
  ${comp.length ? comp.map(o => `<label class="urow"><div style="flex:1;min-width:0"><b>${esc(o.p.n)}</b><small>${o.x.t ? rango(o.x.t) : 'descansa ese día'}</small></div><input type="radio" name="ts_con" value="${o.p.id}" ${sh.con === o.p.id ? 'checked' : ''}></label>`).join('') : '<div class="note">Nadie de tu tienda tiene otro horario ese día.</div>'}
  <div class="rsmall" style="margin:6px 2px">${mio.t ? `Ese día tú entras a las <b>${hc(mio.t.ini)}</b>. Si cambian, tomas el horario de ella y ella el tuyo.` : 'Ese día descansas: si cambian, trabajas en el horario de ella y ella descansa.'}</div>
  <label class="lbl">Motivo (opcional)</label><input id="ts_mot" class="fin" value="${esc(sh.mot || '')}" placeholder="Ej.: cita médica en la mañana">
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-tsave ${S.busy || !comp.length ? 'disabled' : ''}>Enviar a mi compañera</button><button class="wide ghost" data-close>Cancelar</button>`);
}
async function tswapGuardar() {
  const sh = S.sheet, u = S.me, d = vIn('ts_d'), con = (document.querySelector('input[name="ts_con"]:checked') || {}).value, mot = vIn('ts_mot').trim();
  Object.assign(sh, { dia: d, con, mot });
  if (!con) { sh.err = 'Elige a tu compañera'; return render(); }
  const p = S.staff[con], mio = diaDe(u, d), suyo = diaDe(p, d);
  if (S.cambios.some(c => c.tipo === 'turno' && c.rest === d && ['espera', 'pendiente'].includes(c.estado) && [c.sid, c.con].some(x => x === u.id || x === con))) { sh.err = 'Ya hay un cambio pedido para ese día'; return render(); }
  S.busy = true; sh.err = null; render();
  try {
    const b = writeBatch(db);
    const ref = doc(C('cambios'));
    b.set(ref, { tipo: 'turno', sid: u.id, con, dept: u.dept || null, store: u.store, rest: d, para: { [u.id]: suyo.t || null, [con]: mio.t || null }, mot: '', estado: 'espera', by: u.id, at: serverTimestamp() });
    motSet(b, ref, { sid: u.id, con, dept: u.dept, rest: d, mot });
    b.set(doc(C('avisos')), { to: con, from: u.id, type: 'tpide', post: null, c: false, tx: `${niceDate(d)}: tú ${tTxt(mio.t)} ⇄ ${tTxt(suyo.t)}`.slice(0, 140), at: serverTimestamp(), read: false, sent: false });
    await b.commit(); S.busy = false; S.sheet = null; render(); toast(`Enviado a ${first(p.n)}`);
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo enviar: ' + (e.code || e.message); render(); }
}
// La compañera responde. Si acepta, le llega a la jefa de Ventas (y a quien pueda aprobar a quien pidió)
async function tResponder(id, ok) {
  const c = S.cambios.find(x => x.id === id); if (!c || c.con !== S.me.id || c.estado !== 'espera') return;
  S.busy = true; render();
  try {
    const b = writeBatch(db), quien = dirP(c.sid);
    b.update(D('cambios', id), { estado: ok ? 'pendiente' : 'rechazado', aceptoEn: serverTimestamp() });
    if (ok) Object.values(S.staff).filter(p => p.active !== false && p.role === 'jefe' && p.dept === c.dept && p.id !== S.me.id).forEach(p => b.set(doc(C('avisos')), { to: p.id, from: S.me.id, type: 'tjefa', post: null, c: false, tx: `${first(quien.n || '')} y ${first(S.me.n)} · ${niceDate(c.rest)}`.slice(0, 140), at: serverTimestamp(), read: false, sent: false }));
    b.set(doc(C('avisos')), { to: c.sid, from: S.me.id, type: 'taut', post: null, c: ok, tx: niceDate(c.rest), at: serverTimestamp(), read: false, sent: false });
    await b.commit(); S.busy = false; render(); toast(ok ? 'Aceptado: ahora lo aprueba la jefa de Ventas' : 'Le avisamos que no puedes');
  } catch (e) { console.error(e); S.busy = false; render(); toast('No se pudo guardar: ' + (e.code || e.message)); }
}

// El motivo de cada cambio vive aparte (cambiosMot/{id}) para que no lo lea todo el personal
function motSet(b, ref, { sid, con, dept, rest, mot }) {
  const m = String(mot || '').trim().slice(0, 200); if (!m) return;
  b.set(D('cambiosMot', ref.id), { sid, ...(con ? { con } : {}), by: S.me.id, dept: dept || '', rest, mot: m });
}
function conMot() {
  if (!S.me) return;
  const me = S.me.id, jefe = role() === 'jefe' && S.me.dept;
  for (const c of S.cambios || []) {
    if (!c.mot && (S.mots || {})[c.id]) { c.mot = S.mots[c.id]; continue; }
    if (c.mot || isAdmin() || S.prueba || !S.motPedidos || S.motPedidos.has(c.id)) continue;
    // Igual que la regla de cambiosMot: la persona, su compañera, quien lo registró y los jefes de su área
    if (!(c.sid === me || c.con === me || c.by === me || (jefe && (c.dept || '') === S.me.dept))) continue;
    S.motPedidos.add(c.id);
    getDoc(D('cambiosMot', c.id)).then(d => { if (d.exists()) { S.mots[c.id] = d.data().mot; conMot(); rerender(); } }).catch(() => { });
  }
}
/* ===== GESTIÓN ===== */
// Gestión ordenada (dic 2026): cada cosa se asigna en un solo lugar y lo pendiente va en una sola bandeja
// Por aprobar: Gerencia, Sistemas (PIN) y los jefes que tienen a alguien en su área (si no, la pestaña sale vacía)
const canAprobar = () => isAdmin() || canUsers() || (role() === 'jefe' && teamGente().length > 0);
const canPersonal = () => canUsers() || canPtos();
function aprobarCount() {
  const camb = S.cambios.filter(c => c.estado === 'pendiente' && canDecide(c)).length;
  return camb + xPendCount() + hcPendCount() + preqPend().length;
}
function gestionTabs() {
  const t = [];
  if (canSeeLive()) t.push(['live', 'Hoy']);
  if (canAprobar()) t.push(['aprobar', 'Por aprobar']);
  if (canPersonal()) t.push(['personal', 'Personal']);
  if (canAsig()) t.push(['asig', 'Horarios']);
  if (canVerPlanilla()) t.push(['planilla', 'Planilla 💰']);
  if (canComis()) t.push(['comis', 'Comisiones 💵']);
  if (canVerVisitas()) t.push(['visitas', 'Visitas 🏬']);
  if (isAdmin()) t.push(['ajustes', 'Ajustes ⚙️']);
  return t;
}
// Pestañas viejas (avisos y enlaces guardados) → la nueva que las reemplaza
const SUB_NUEVA = { camb: 'aprobar', extras: 'aprobar', people: 'personal', puestos: 'personal', equipos: 'personal', stores: 'ajustes', rachas: 'live', hor: 'asig' };
function viewGestion() {
  const tabs = gestionTabs();
  if (!tabs.length) return viewMiTienda();
  if (SUB_NUEVA[S.sub]) S.sub = SUB_NUEVA[S.sub];
  if (!S.sub || !tabs.some(t => t[0] === S.sub)) S.sub = tabs[0][0];
  const nAp = aprobarCount();
  let h = `<div class="gtabs">${tabs.map(([k, l]) => `<button data-sub="${k}" class="${S.sub === k ? 'on' : ''}">${l}${k === 'aprobar' && nAp ? ` <i>${nAp}</i>` : ''}</button>`).join('')}</div><div class="gbody">`;
  h += ({ live: viewHoy, aprobar: viewAprobar, personal: viewPersonal, planilla: viewPlanilla, asig: viewAsig, visitas: viewVisitas, ajustes: viewAjustes, comis: viewComisiones })[S.sub]();
  return h + `</div>`;
}
// Hoy: quién llegó (En vivo) y, abajo, las rachas
function viewHoy() {
  const on = S.hoyRachas;
  return `<div class="achips" style="margin:0 0 10px"><button data-hoyr="0" class="${on ? '' : 'on'}">En vivo</button><button data-hoyr="1" class="${on ? 'on' : ''}">Rachas 🔥</button></div>` + (on ? viewRachas() : viewLive());
}
// Por aprobar: todo lo que espera una decisión, en una sola bandeja
function viewAprobar() {
  const sec = (t, n, body) => body ? `<div class="h3">${t} <span>${n}</span></div>${body}` : '';
  let h = pinReqsCard();
  if (isAdmin() && hcPend().length) { const pend = hcPend(); h += sec('🕐 Horarios que envió la jefa de Ventas', pend.length, `<button class="wide" data-hcall style="margin:0 0 8px" ${S.busy ? 'disabled' : ''}>Aprobar todo (${pend.length})</button><div class="lcard">${pend.map(hcRow).join('')}</div>`); }
  if (isMgr()) h += sec('📝 Permisos, descansos y cambios de turno', S.cambios.filter(c => c.estado === 'pendiente' && canDecide(c)).length, viewCambios('pend'));
  if (isAdmin()) h += sec('🌙 Horas extra', xPendCount(), viewExtras('pend'));
  h = (h || '<div class="note" style="margin:0 0 4px">✅ No hay nada pendiente.</div>').replace('<div class="h3">', '<div class="h3" style="margin-top:0">');
  // Registro: dar permisos o mover descansos, lo que viene y lo que ya pasó
  if (isMgr()) h += `<div class="h3" style="margin-top:22px">📅 Permisos y descansos</div>` + viewCambios();
  if (isAdmin()) h += `<div class="h3">🌙 Horas extra de los últimos días</div>` + viewExtras();
  return `<div>${h}</div>`;
}
// Personal: una ficha por persona (puesto, tienda, código, PIN y si está activa)
function viewPersonal() {
  const fh = isAdmin() ? faltanDeHoja().length : 0;
  let h = canUsers() ? `<button class="wide" data-unew style="margin-bottom:${fh ? 8 : 12}px">＋ Crear usuario</button>${fh ? `<button class="wide ghost" data-bulk style="margin-bottom:12px">👥 Crear usuarios de la hoja de planilla (${fh})</button>` : ''}` : '';
  return `<div>${h}${viewPuestos()}</div>`;
}
// Ajustes (solo Gerencia): tiendas, quién ve la planilla y Google Calendar
function viewAjustes() {
  return `<div class="h3" style="margin-top:0">💰 Planilla</div><div class="note" style="margin:0 0 8px">Elige quién llena la planilla y asigna salarios, y quién solo la puede ver.</div><button class="wide ghost" data-placc>🔐 Quién ve la planilla</button>
  ${gcalCard()}
  <div class="h3">🏪 Tiendas</div>${viewStores()}`;
}
function viewMiTienda() {
  const u = S.me, day = nowParts().day, arr = (S.today || {}).arr || {}, out = (S.today || {}).out || {};
  const team = Object.values(S.staff).filter(p => p.active !== false && !isSup(p) && p.store === u.store);
  return `<div style="padding:14px 16px"><div class="h3" style="margin-top:0">${esc(storeN(u.store))} <span>${team.length} personas</span></div>` + team.map(p => {
    const w = worksOn(p, horP(p), day, S.cambios), a = arr[p.id];
    return `<div class="mate">${av(dirP(p.id))}<div style="flex:1"><b>${p.id === u.id ? 'Tú' : esc(p.n)}</b><small>${esc(p.puesto || (ROLES[p.role] || {}).l)}${(rachas() || { per: {} }).per[p.id] ? ` · 🔥 ${rachas().per[p.id].cur}` : ''}</small></div>${isFlex(p) && !a && !out[p.id] ? '<span class="st p">horario flexible</span>' : !w ? `<span class="st p">${restReason(p, horP(p), day, S.cambios).k === 'permiso' ? 'permiso' : 'descansa'}</span>` : out[p.id] ? '<span class="st b">ya salió</span>' : permFuera((S.liveMarks || []).filter(m => m.sid === p.id), day) ? '<span class="st y">📝 con permiso</span>' : a ? '<span class="st g">● en tienda</span>' : '<span class="st p">aún no llega</span>'}</div>`;
  }).join('') + `<div class="note">Tu equipo ve si ya llegaste, nunca tus tardanzas. Eso solo lo ven tus jefes.</div></div>`;
}
// Salida y regreso reales de un permiso por horas (para En vivo)
function permTxt(pm, day) {
  const s = pm.filter(m => m.day === day && m.type === 'permsal').pop(), r = pm.filter(m => m.day === day && m.type === 'permreg').pop();
  if (!s) return ''; if (!r) return ` · salió ${s.hm}`;
  return ` · salió ${s.hm}, regresó ${r.hm}${r.tarde > 0 ? ` (+${r.tarde} min)` : ''}`;
}
/* ====== Salidas sin marcar: Gerencia (o el jefe del área) da la salida y la persona recibe un aviso ====== */
const SAL_DIAS = 3; // días hacia atrás que se revisan
const hm12 = hm => { const [h, m] = (hm || '0:0').split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
const diaLargo = ds => { const d = new Date(ds + 'T12:00:00'); return `${DIAS[d.getDay()].toLowerCase()} ${d.getDate()} de ${MESES_L[d.getMonth()]}`; };
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
// Personas que marcaron entrada pero no salida (hoy, ya pasada su hora de salida, y los días anteriores)
function salidasPend() {
  if (!canSal()) return [];
  const np = nowParts(), out = [];
  for (let i = 0; i <= SAL_DIAS; i++) {
    const day = addDays(np.day, -i), d = i === 0 ? (S.today || {}) : ((S.pendDays || {})[day] || {});
    const arr = d.arr || {}, outs = d.out || {};
    for (const sid of Object.keys(arr)) {
      const p = S.staff[sid]; if (!p || p.active === false || isSup(p) || outs[sid] || !canSalTo(sid)) continue;
      const hor = horDe(p, day);
      if (i === 0) { if (!hor || hor.flex || np.min < toMin(hor.fin) + 30) continue; const pm = (S.liveMarks || []).filter(m => m.sid === sid); if (openExtra(pm)) continue; }
      if (i === 1 && openExtra((S.liveMarks || []).filter(m => m.sid === sid))) continue;
      out.push({ sid, day, ent: entDe(sid, day), fin: hor && !hor.flex ? hor.fin : '' });
    }
  }
  return out.sort((a, b) => b.day.localeCompare(a.day));
}
// Hoy: quien ya marcó entrada y aún no tiene salida (sin esperar a su hora de salida; sirve también para horario flexible)
function sinSalidaHoy(sid) {
  const day = nowParts().day, T = diaCon(S.today || {}, day), a = T.arr[sid], p = S.staff[sid];
  if (!a || (T.out || {})[sid] || !p || p.active === false || isSup(p) || !canSal() || !canSalTo(sid)) return null;
  const hor = horDe(p, day);
  return { sid, day, ent: entDe(sid, day), fin: hor && !hor.flex ? hor.fin : '', hm: nowParts().hm };
}
// Constancia de la salida que dio otra persona (para mostrarla en En vivo)
const salDada = (sid, day) => (S.salDadas || []).find(x => x.sid === sid && x.day === day);
function salPendBlock() {
  const xs = salidasPend();
  if (!xs.length) return '';
  return `<div class="vvsec w"><div class="vvh"><b>⚠️ Salidas sin marcar</b><span>${xs.length}</span></div><div class="vvsub">Entraron y no marcaron su salida. Toca <b>Dar salida</b> para registrarla.</div>` + xs.map(x => `<div class="lrow">${av(dirP(x.sid))}<div style="flex:1;min-width:0"><b>${esc(dirP(x.sid).n)}</b><small>${x.day === nowParts().day ? 'Hoy' : esc(niceDate(x.day))}${x.ent ? ` · entró ${x.ent}` : ' · marcó entrada'}${x.fin ? ` · salía ${x.fin}` : ''}</small></div><button class="st y" style="border:0;cursor:pointer" data-darsal="${x.sid}|${x.day}">Dar salida</button></div>`).join('') + `</div>`;
}
// Salidas que dieron los jefes (7 días): plegadas al final de En vivo, agrupadas por día
function salDadasBlock() {
  const xs = S.salDadas || []; if (!xs.length) return '';
  const sinVer = xs.filter(x => !x.visto).length, on = !!S.vivoSalAb, hoy = nowParts().day, ayer = addDays(hoy, -1);
  let h = `<div class="vvfold${on ? ' on' : ''}"><button data-vivosal><span class="vvic">🔵</span><span style="flex:1;min-width:0"><b>Salidas que marcaron los jefes</b><small>${xs.length} en los últimos 7 días${sinVer ? ` · ${sinVer} aún no ${sinVer === 1 ? 'lo ha visto' : 'lo han visto'}` : ' · todas ya lo vieron'}</small></span><i>${on ? '▴' : '▾'}</i></button>`;
  if (on) {
    h += `<div class="vvsub" style="padding:0 12px 8px">Cuando alguien no marca su salida, su jefe la marca por ella y a ella le llega un aviso. Aquí ves si ya lo vio.</div>`;
    const dias = [...new Set(xs.map(x => x.day))].sort().reverse();
    for (const d of dias) {
      h += `<div class="vvday">${d === hoy ? 'Hoy' : d === ayer ? 'Ayer' : esc(niceDate(d))}</div>` + xs.filter(x => x.day === d).sort((a, b) => (a.hm || '').localeCompare(b.hm || '')).map(x => `<div class="lrow">${av(dirP(x.sid))}<div style="flex:1;min-width:0"><b>${esc(dirP(x.sid).n)}</b><small>salida ${x.hm} · ${x.por === S.me.id ? 'la marcaste tú' : `la marcó ${esc(first(dirP(x.por).n))}`}</small></div>${x.visto ? `<span class="st g">✓ ya lo vio</span>` : '<span class="st p">aún no lo ve</span>'}</div>`).join('');
    }
  }
  return h + `</div>`;
}
function darSalSheet(sh) {
  const p = dirP(sh.sid), n = (S.salGer || []).length;
  return sheetWrap(`<h4>Dar salida a ${esc(first(p.n))}</h4><div class="sub">${esc(diaLargo(sh.day))}${sh.ent ? ` · entró ${sh.ent}` : ''}</div>
  <label class="lbl">Hora de salida</label><input id="ds_hm" class="fin" type="time" value="${sh.hm || sh.fin || '18:00'}">
  <div class="note" style="margin-top:4px">Cuando ${esc(first(p.n))} vuelva a abrir la app le aparecerá un aviso de que su salida la marcaste tú, y tendrá que confirmarlo. Tú verás aquí cuándo lo vio.</div>
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-dssave ${S.busy ? 'disabled' : ''}>Registrar salida</button><button class="wide ghost" data-close>Cancelar</button>`);
}
async function saveDarSal() {
  const sh = S.sheet, hm = ($('#ds_hm') || {}).value || '';
  if (!/^\d\d:\d\d$/.test(hm)) { sh.err = 'Escoge la hora de salida'; return render(); }
  if (sh.ent && toMin(hm) <= toMin(sh.ent)) { sh.err = `La salida debe ser después de su entrada (${sh.ent})`; sh.hm = hm; return render(); }
  if (sh.day === nowParts().day && toMin(hm) > nowParts().min) { sh.err = `Todavía no son las ${hm}: la salida de hoy no puede ser más tarde que ahora (${nowParts().hm})`; sh.hm = hm; return render(); }
  const p = S.staff[sh.sid] || {}; S.busy = true; sh.err = null; render();
  try {
    const b = writeBatch(db);
    b.set(doc(C('marks')), { sid: sh.sid, type: 'salida', day: sh.day, hm, min: toMin(hm), at: serverTimestamp(), store: p.store || '', gps: { ok: false }, late: 0, por: S.me.id });
    b.set(D('days', sh.day), { out: { [sh.sid]: hm }, outPor: { sid: sh.sid, por: S.me.id } }, { merge: true });
    b.set(doc(C('salidasGer')), { sid: sh.sid, day: sh.day, hm, ent: sh.ent || '', por: S.me.id, at: serverTimestamp(), visto: null });
    b.set(doc(C('avisos')), { to: sh.sid, from: S.me.id, type: 'salida', post: null, c: false, tx: `No marcaste tu salida el ${diaLargo(sh.day)}. Se registró por ti a las ${hm12(hm)}`, at: serverTimestamp(), read: false, sent: false });
    await b.commit();
    S.busy = false; S.sheet = null; render(); toast(`Salida registrada · ${first(p.n)} recibirá el aviso`);
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo registrar: ' + (e.code || e.message); render(); }
}
/* ====== Novedades de la app: aviso que cada persona ve una sola vez al abrir la app ====== */
const NOVEDADES = [
  // Comisiones (20 dic 2026): aviso a la gente de tienda mientras están en prueba (hasta el 30 dic)
  { id: 'comisiones-pronto-2026-12', ic: '💰', t: '¡Pronto podrás ver tus comisiones!', hasta: '2026-12-30',
    tx: 'Muy pronto vas a ver en tu perfil cuánto llevas de <b>comisión</b> en cada quincena, calculada con tus ventas de Hiboutik.',
    tx2: 'Para que cada venta te cuente a ti, vende siempre con <b>tu propio usuario</b> de Hiboutik.',
    para: p => !isSup(p) && !esOficina(p) },
  { id: 'talento-2026-12', ic: '🌷', t: 'Ahora somos Rosita Talento',
    tx: 'La app del equipo cambió de nombre: ahora se llama <b>Rosita Talento</b>.',
    tx2: 'Todo sigue igual: tu marcaje, tus rachas, tus reconocimientos y el muro del equipo.' },
  { id: 'sin-almuerzo-2026-11', ic: '🕐', t: 'Cambio en el marcaje',
    tx: 'A partir de ahora solo marcas tu <b>entrada</b> y tu <b>salida</b>. Ya no se marca la salida a almuerzo.',
    tx2: 'Recuerda marcar tu salida todos los días al terminar tu jornada. Si se te olvida, tu jefe tendrá que marcarla por ti y te llegará un aviso.',
    para: p => !isSup(p) },
  // Puestos (dic 2026): cada quien ve lo nuevo de su puesto la primera vez que se lo asignan
  { id: 'puesto-encargada', ic: '👑', t: 'Ahora eres Encargada de tienda', para: p => p.pto === 'encargada',
    tx: p => `Te asignaron como encargada de <b>${esc(storeN(p.store))}</b>.`,
    tx2: 'Desde el botón ➕ ahora puedes publicar <b>anuncios</b> para tu tienda, compartir fotos de vitrina y <b>felicitar a tu equipo con un reconocimiento 👏</b> en el muro.' },
  { id: 'puesto-marsab', ic: '📅', t: 'Tu pago es semanal', para: p => p.pto === 'marsab',
    tx: 'Tu puesto es <b>Asesora de martes y sábado</b>: se te paga por cada día trabajado, semana por semana.',
    tx2: 'Marca tu entrada y tu salida cada martes y sábado para que cuenten tus días.' },
  { id: 'puesto-planilla', ic: '💰', t: 'Administradora de planilla', para: p => p.pto === 'planilla',
    tx: 'Ese es tu puesto en la app: ya <b>no marcas</b> entrada ni salida.',
    tx2: 'Ves la planilla en <b>Gestión → Planilla 💰</b> y ahí asignas el salario de cada persona.' },
  { id: 'puesto-jventas', ic: '🏷️', t: 'Nuevo: los puestos de tu equipo', para: p => p.pto === 'jventas' || (!p.pto && p.role === 'jefe' && p.dept === 'ventas'),
    tx: 'En <b>Gestión → Personal</b> eliges quién es <b>encargada</b>, <b>asesora</b> o de <b>martes y sábado</b> en cada tienda.',
    tx2: 'La encargada podrá publicar anuncios en su tienda y felicitar a su equipo con reconocimientos 👏, y la planilla sabrá a quién pagar por semana.' },
  { id: 'visitas-codigo-2026-12', ic: '🔐', t: 'Nuevo: código de visita',
    tx: 'Cuando llegue a tu tienda un <b>jefe de área</b>, alguien de <b>Sistemas</b> o de <b>Contabilidad</b>, muéstrale tu código de visita: en Inicio toca <b>Mostrar código</b>.',
    tx2: 'Te sale un QR y 6 números que cambian cada minuto. Esa persona lo escanea o lo escribe en su app y a ti te aparece ✅ cuando registra su llegada y su salida.',
    para: p => ['asesora', 'encargada', 'apoyo'].includes(p.role) && !esVisitante(p) && !!(S.stores[p.store] || {}).mall },
  { id: 'visitas-registro-2026-12', ic: '🏬', t: 'Nuevo: registra tus visitas a tiendas',
    tx: 'Cuando visites una tienda de centro comercial, registra tu llegada: en Inicio toca <b>Registrar mi llegada</b> y escanea el QR o escribe el código que te muestra el personal.',
    tx2: 'Al irte toca <b>Marcar salida</b>, o <b>Pasar a otra tienda</b> si sigues a otra. En la bodega escanea el QR pegado en la pared, y en un evento o capacitación toca <b>Evento, capacitación u otro lugar</b>. Así Gerencia sabe dónde estás.',
    para: p => esVisitante(p) },
  // Música en las notas (sale desde el 11 dic 2026 por la mañana)
  { id: 'notas-musica-2026-12', ic: '🎵', t: '¡Ponle música a tu nota!', desde: '2026-12-11', go: 'nota', ok: '🎵 Agregar mi canción',
    tx: 'Ahora tu nota puede llevar <b>tu canción favorita</b>, como en Instagram. Toca tu foto arriba en Inicio, luego <b>Música</b>, busca la canción y elige la parte que más te guste ✂️.',
    tx2: 'Cuando alguien toque tu nota, va a sonar tu canción. ¡Y tú escucha las de tus compañeros! 🎶' },
];
// Puestos que avisan a la persona (campana y celular) cuando se los asignan
const PTO_AVISA = new Set(['encargada', 'marsab', 'planilla', 'jventas', 'jmercadeo', 'joperaciones', 'contadora', 'auxiliar', 'sistemas']);
const novVista = id => !!((S.novVistas || {})[id]) || (() => { try { return !!localStorage.getItem('rp_nov_' + S.me.id + '_' + id); } catch (e) { return false; } })();
const novPend = () => S.novVistas ? NOVEDADES.find(n => (!n.para || n.para(S.me)) && (!n.desde || nowParts().day >= n.desde) && (!n.hasta || nowParts().day <= n.hasta) && !novVista(n.id)) : null;
function novSheet(sh) {
  const n = NOVEDADES.find(x => x.id === sh.id) || {};
  return sheetWrap(`<div style="text-align:center"><div style="font-size:46px">${n.ic || '📣'}</div><h4>${esc(n.t || 'Novedades')}</h4></div>
  <div class="note" style="margin:10px 0">${typeof n.tx === 'function' ? n.tx(S.me) : n.tx || ''}</div>${n.tx2 ? `<div class="sub" style="text-align:center;margin:10px 0">${n.tx2}</div>` : ''}
  ${n.go ? `<button class="wide" data-novgo="${n.id}">${n.ok || 'Probarlo'}</button><button class="wide ghost" data-novok="${n.id}">Después</button>` : `<button class="wide" data-novok="${n.id}">👍 Entendido</button>`}`);
}
async function novOk(id) {
  S.novVistas = { ...(S.novVistas || {}), [id]: Date.now() }; S.sheet = null; render();
  try { localStorage.setItem('rp_nov_' + S.me.id + '_' + id, '1'); } catch (e) { }
  try { await setDoc(D('privado', S.me.id), { nov: { [id]: serverTimestamp() } }, { merge: true }); } catch (e) { console.error('nov', e); }
}
// Del lado de la persona: aviso al abrir la app hasta que lo confirme
const SAL_OK = new Set(); // confirmados en este celular (mientras el servidor guarda la hora)
const salPend = () => (S.salGer || []).filter(x => !x.visto && !SAL_OK.has(x.id));
function checkSalGer() { if (S.phase === 'app' && !S.sheet && salPend().length) render(); }
function salGerSheet() {
  const pend = salPend(), mes = nowParts().day.slice(0, 7), nMes = (S.salGer || []).filter(x => x.day.startsWith(mes)).length;
  const xs = pend.length ? pend : (S.salGer || []).slice(-1);
  return sheetWrap(`<div style="text-align:center"><div style="font-size:46px">⏰</div><h4>${pend.length > 1 ? 'No marcaste tu salida estos días' : 'No marcaste tu salida'}</h4></div>
  ${xs.map(x => `<div class="note" style="margin:8px 0">El <b>${esc(diaLargo(x.day))}</b> no marcaste tu salida. <b>${esc(dirP(x.por).n || 'Gerencia')}</b> tuvo que registrarla por ti: <b>salida a las ${hm12(x.hm)}</b></div>`).join('')}
  ${nMes > 1 ? `<div class="sub" style="text-align:center;margin:6px 0;color:var(--warn)">Este mes ya van <b>${nMes}</b> salidas que alguien más tuvo que marcar por ti.</div>` : ''}
  <div class="sub" style="text-align:center;margin:10px 0">Marcar tu salida es parte de tu compromiso con el equipo: así sabemos que terminaste bien tu jornada. Tu jefe verá cuándo leíste este aviso.</div>
  ${pend.length ? `<button class="wide" data-salok ${S.busy ? 'disabled' : ''}>💪 Entendido, me comprometo a marcarla</button>` : '<div class="sub" style="text-align:center">✓ Ya lo confirmaste</div><button class="wide ghost" data-close>Cerrar</button>'}`);
}
async function salGerOk() {
  const pend = salPend(); S.busy = true; render();
  try { const b = writeBatch(db); pend.forEach(x => b.update(D('salidasGer', x.id), { visto: serverTimestamp() })); pend.forEach(x => SAL_OK.add(x.id)); await b.commit(); pend.forEach(x => SAL_OK.add(x.id)); S.busy = false; S.sheet = null; render(); toast('¡Gracias! Hoy no se te olvida 🔵'); }
  catch (e) { console.error(e); S.busy = false; render(); toast('No se pudo guardar. Revisa tu internet.'); }
}
// El resumen del día (days/{fecha}) a veces se queda sin la entrada aunque la marca sí llegó (Vilma, 15 dic 2026:
// ella veía "Trabajando" y Gestión "no ha llegado"). Quien ya escucha las marcas del equipo completa con ellas lo que falte.
function diaCon(T, day) {
  const arr = { ...(T.arr || {}) }, out = { ...(T.out || {}) };
  for (const m of S.liveMarks || []) {
    if (m.day !== day) continue;
    if (m.type === 'entrada' && !arr[m.sid]) arr[m.sid] = { st: m.store, late: lateCat(m.late || 0), far: !!(m.gps && m.gps.inside === false), dm: 1 };
    if (m.type === 'salida' && !out[m.sid]) out[m.sid] = m.hm;
  }
  return { ...T, arr, out };
}
// En vivo (dic 2026): resumen arriba con filtros, lo que hay que resolver, cada tienda ordenada y las salidas dadas plegadas al final
const VIVO_F = [['', 'Todos'], ['trab', 'Trabajando'], ['falta', 'Faltan'], ['tarde', 'Tarde'], ['sal', 'Ya salieron'], ['desc', 'Descansan']];
function viewLive() {
  const day = nowParts().day, T = diaCon(S.today || {}, day), arr = T.arr, out = T.out, lunch = T.lunch || {}, npm = nowParts().min;
  // Cada jefe ve solo a la gente de su área (la jefa de Ventas, a todas las tiendas)
  const ppl = Object.values(S.staff).filter(p => p.active !== false && !isSup(p) && (role() !== 'jefe' || canGrant(p.id) || (isJefeVentas() && p.dept === 'ventas')));
  const exp = ppl.filter(p => expected(p, day, arr));
  const miss = exp.filter(p => { const h = horDe(p, day); return !arr[p.id] && h && !h.flex && npm > toMin(h.ini) + (h.tol || 5); });
  // Estado de cada persona: desc (descansa/permiso), sal (ya salió), trab (está trabajando), falta (ya pasó su hora y no llega), esp (aún no es su hora)
  const est = p => !worksOn(p, horP(p), day, S.cambios) ? 'desc' : out[p.id] ? 'sal' : arr[p.id] ? 'trab' : miss.includes(p) ? 'falta' : 'esp';
  const n = { trab: 0, falta: 0, tarde: 0, sal: 0, desc: 0 };
  ppl.forEach(p => { const k = est(p); if (n[k] != null) n[k]++; if (arr[p.id] && arr[p.id].late > 0) n.tarde++; });
  const f = S.vivoF || '', pasa = p => !f || (f === 'tarde' ? !!(arr[p.id] && arr[p.id].late > 0) : est(p) === f);
  const pres = exp.filter(p => arr[p.id]).length, pct = exp.length ? Math.round(pres * 100 / exp.length) : 0;
  let h = `<div class="vvres"><div class="vvtop"><div><b>${pres}</b><span> de ${exp.length} llegaron hoy</span></div><small>${esc(diaLargo(day))} · ${hm12(nowParts().hm)}</small></div><div class="vvbar"><i style="width:${pct}%"></i></div>
  <div class="vvf">${VIVO_F.map(([k, l]) => { const c = k ? n[k] : null; return `<button data-vivof="${k}" class="${f === k ? 'on' : ''}${k === 'falta' && c ? ' w' : ''}${k === 'tarde' && c ? ' a' : ''}">${l}${c != null ? ` <em>${c}</em>` : ''}</button>`; }).join('')}</div></div>`;
  if (canSal() && !f) h += salPendBlock();
  const ORD = { falta: 0, trab: 1, esp: 2, sal: 3, desc: 4 };
  const stores = Object.values(S.stores).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  let algo = false;
  for (const st of stores) {
    const team = ppl.filter(p => p.store === st.id); if (!team.length) continue;
    const vis = team.filter(pasa).sort((a, b) => ORD[est(a)] - ORD[est(b)] || a.n.localeCompare(b.n)); if (!vis.length) continue;
    algo = true;
    // Sin filtro, las que descansan van juntas en una sola línea al final de su tienda
    const lista = f ? vis : vis.filter(p => est(p) !== 'desc'), descansan = f ? [] : vis.filter(p => est(p) === 'desc');
    h += `<div class="vvsec"><div class="vvh"><b>${esc(st.n)}</b><span>${team.filter(p => arr[p.id]).length}/${team.filter(p => expected(p, day, arr)).length} llegaron</span></div>`;
    for (const p of lista) {
      const w = worksOn(p, horP(p), day, S.cambios), a = arr[p.id], hor = horDe(p, day);
      const pm = (S.liveMarks || []).filter(m => m.sid === p.id), xo = openExtra(pm), xm = extraMin(pm, day);
      let chip;
      if (!w) { const r = restReason(p, hor, day, S.cambios); chip = `<span class="st p">${r.k === 'permiso' ? '📝 permiso' : r.k === 'cambio' ? '🔁 descanso movido' : 'descansa'}</span>`; }
      else if (out[p.id]) { const sd = salDada(p.id, day); chip = `<span class="st b">${a && entDe(p.id, day) ? `${entDe(p.id, day)} → ` : ''}salió ${out[p.id]}${sd ? ` · la marcó ${sd.por === S.me.id ? 'tú' : esc(first(dirP(sd.por).n))}` : ''}</span>`; }
      else if (lunch[p.id] && !lunch[p.id].r) chip = `<span class="st y">almuerzo ${lunch[p.id].o}</span>`;
      else if (permFuera(pm, day)) chip = `<span class="st y">📝 permiso desde ${permFuera(pm, day).hm}</span>`;
      else if (a) { const lm = lateDe(p.id, day); chip = `<span class="st ${a.late > 0 ? 'y' : 'g'}">● ${entDe(p.id, day) || 'llegó'}${!fixedIn(hor) ? '' : a.late > 0 ? (lm > 0 ? ` · +${lm} min` : ' · tarde') : ' ✓'}${a.far ? ' · 📍fuera' : ''}</span>`; }
      else if (hor && hor.flex) chip = `<span class="st p">${hor.temporal ? 'aún no marca' : 'flexible · no ha marcado'}</span>`;
      else chip = miss.includes(p) ? `<span class="st" style="background:var(--warn-bg);color:var(--warn)">no ha llegado · entraba ${hor.ini}</span>` : `<span class="st p">entra ${hor ? hor.ini : '—'}</span>`;
      if (xo) chip = `<span class="st b">🌙 extra desde ${xo.hm}</span>`;
      else if (w && sinSalidaHoy(p.id) && !permFuera(pm, day)) chip += `<button class="st y" style="border:0;cursor:pointer;margin-left:4px" data-darsal="${p.id}|${day}">Dar salida</button>`;
      const avz = pm.filter(m => m.day === day && m.avance && m.avance.trim()).pop();
      h += `<div class="lrow">${av(dirP(p.id))}<div style="flex:1;min-width:0"><b>${esc(p.n)}</b><small>${esc(p.puesto || (ROLES[p.role] || {}).l)}${w && hor && hor.medio ? ` · ½ día ${hor.ini}–${hor.fin}${hor.why === 'permiso' ? ' (permiso)' : ''}` : ''}${w && hor && hor.perm ? ` · 📝 permiso ${hor.perm.desde}–${hor.perm.hasta}${permTxt(pm, day)}` : ''}${!xo && xm ? ` · 🌙 extra ${hmin(xm)}` : ''}${avz ? `<span style="display:block;color:#3a3b3c">📝 ${esc(avz.avance)}</span>` : ''}</small></div><div class="vvch">${chip}</div></div>`;
    }
    if (descansan.length) h += `<div class="vvdesc">😴 Descansan hoy: ${descansan.map(p => { const r = restReason(p, horDe(p, day), day, S.cambios); return esc(first(p.n)) + (r.k === 'permiso' ? ' (permiso)' : ''); }).join(', ')}</div>`;
    h += `</div>`;
  }
  if (!algo) h += `<div class="vzempty"><div>👌</div><b>Nadie en este grupo</b><small>Toca <b>Todos</b> para ver a todo el equipo.</small></div>`;
  if (canSal() && !f) h += salDadasBlock();
  return h;
}
// Oficina: la misma tabla persona × día de las tiendas, agrupada por plantilla (Alan, 14 dic 2026).
// Tocar a alguien abre su ficha (plantilla y descanso); tocar el nombre de la plantilla la edita.
function ofCelda(p, h, wd) {
  if (!h) return '<span class="ac ac-n">–</span>';
  if (h.temporal) return '<span class="ac ac-c ach"><b>Libre</b><small>—</small></span>';
  if (!(h.dias || []).includes(wd) || Number(p.descanso) === wd) return '<span class="ac ac-d">Desc</span>';
  if (h.flex) return `<span class="ac ac-c ach"><b>${h.flexIni ? hc(h.ini) : 'Flex'}</b><small>${h.flexIni ? 'libre' : 'sin hora'}</small></span>`;
  let ini = h.ini, fin = h.fin;
  if ((p.medios || []).includes(wd)) { const c = corte(p, h); if ((p.medioT || 'am') === 'am') fin = c; else ini = c; }
  return `<span class="ac ac-c ach"><b>${hc(ini)}</b><small>${hc(fin)}</small></span>`;
}
const ofTrabaja = (p, h, wd) => !!h && (h.temporal || ((h.dias || []).includes(wd) && Number(p.descanso) !== wd));
function viewHorarios() {
  // El modo temporal "Solo entrada y salida" es de la gente de tienda: se ve en la pestaña de cada tienda, no aquí
  const hs = Object.values(S.horarios).filter(x => x.id !== H_LIBRE).sort((a, b) => a.n.localeCompare(b.n));
  const ofLib = libreGente('plant').filter(p => p.horario === H_LIBRE);
  const gente = Object.values(S.staff).filter(p => p.active !== false && p.store === 'of').sort((a, b) => a.n.localeCompare(b.n));
  const grupos = [...hs, { id: H_LIBRE, n: 'Solo entrada y salida' }, { id: '', n: 'Sin horario' }].map(x => ({ x, ps: gente.filter(p => x.id ? p.horario === x.id : !S.horarios[p.horario]) })).filter(g => g.ps.length);
  let h = ofLib.length ? libreCard('plant', ofLib) : '';
  if (gente.length) {
    h += `<div class="rsmall" style="margin:0 2px 6px">${isAdmin() ? 'Toca a una persona para cambiar <b>su plantilla y su descanso</b>, o el nombre de una plantilla para cambiar sus horas.' : 'Horario de cada persona de oficina.'}</div>`;
    h += `<div class="atab apers"><table><thead><tr><th></th>${SEMANA.map(wd => `<th>${DIAS_C[wd]}</th>`).join('')}</tr></thead><tbody>`;
    for (const g of grupos) {
      const ed = isAdmin() && g.x.id && g.x.id !== H_LIBRE && S.horarios[g.x.id];
      h += `<tr class="agrp"><td colspan="8">${ed ? `<button class="lnk" data-hedit="${g.x.id}" style="font:inherit;color:inherit;text-transform:inherit;letter-spacing:inherit;padding:0">${esc(g.x.n)} ✏️</button>` : esc(g.x.n)}</td></tr>`;
      for (const p of g.ps) {
        const hh = S.horarios[p.horario] || null;
        h += `<tr ${isAdmin() ? `data-uedit="${p.id}"` : ''}><td class="an">${esc(p.n)}${p.puesto ? `<small>${esc(p.puesto)}</small>` : ''}</td>${SEMANA.map(wd => `<td>${ofCelda(p, hh, wd)}</td>`).join('')}</tr>`;
      }
    }
    const cuenta = wd => gente.filter(p => ofTrabaja(p, S.horarios[p.horario], wd)).length;
    h += `</tbody><tfoot><tr><td class="an">Trabajan</td>${SEMANA.map(wd => `<td>${cuenta(wd)}</td>`).join('')}</tr></tfoot></table></div>`;
    h += `<div class="rsmall" style="margin:6px 2px 14px">Arriba la hora de entrada y abajo la de salida. "Desc" = descansa. "libre" abajo = salida libre.</div>`;
  }
  // Plantillas que nadie de oficina usa (o todas, para crear y editar)
  const libres = hs.filter(x => !gente.some(p => p.horario === x.id));
  h += `<button class="wide" data-hnew style="margin-bottom:12px">＋ Nuevo horario</button>`;
  if (libres.length) h += `<div class="h3" style="margin-top:4px">Otras plantillas <span>${libres.length}</span></div>` + libres.map(x => { const n = Object.values(S.staff).filter(p => p.horario === x.id).length; return `<button class="urow" data-hedit="${x.id}"><div class="hic">${ico('clock')}</div><div style="flex:1"><b>${esc(x.n)}</b><small>${horLbl(x)}${x.flex ? '' : ` · ${(x.dias || []).map(d => DIAS_C[d]).join(' ')}`} · ${n} ${n === 1 ? 'persona' : 'personas'}</small></div>${ico('edit')}</button>`; }).join('');
  return h;
}
/* ===== Modo "solo entrada y salida" (temporal, mientras se asignan horarios) =====
   Se les pone el horario h-libre (flexible, sin hora fija) y se guarda el que tenían en horarioAntes para poder devolverlo. */
const libreGente = (g = S.sheet && S.sheet.g) => Object.values(S.staff).filter(p => p.active !== false && !isSup(p) && (!g || (g === 'plant' ? p.store === 'of' : p.store !== 'of' && grupoDe(p.store) === g))).sort((a, b) => (esOficina(a) - esOficina(b)) || storeN(a.store).localeCompare(storeN(b.store)) || a.n.localeCompare(b.n));
// Aviso en la pestaña de cada tienda (y en Oficina si alguien de oficina está así): quiénes siguen en el modo temporal
function libreCard(g, xs) {
  return `<div class="lcard" style="padding:12px;margin:10px 0"><b>🕐 ${xs.length === 1 ? '1 persona marca' : `${xs.length} personas marcan`} solo entrada y salida</b><div class="rsmall" style="margin:4px 0 ${isAdmin() ? 8 : 0}px">${xs.map(p => esc(first(p.n))).join(', ')}. ${xs.length === 1 ? 'Todavía no tiene hora de entrada, así que no le cuentan tardanzas ni racha.' : 'Todavía no tienen hora de entrada, así que no les cuentan tardanzas ni racha.'} ${g === 'plant' ? (xs.length === 1 ? 'Asígnale su horario para que salga de este modo.' : 'Asígnales su horario para que salgan de este modo.') : (xs.length === 1 ? 'Ponle su horario abajo: cuando se apruebe, sale sola de este modo y empieza su racha.' : 'Ponles su horario abajo: cuando se apruebe, salen solas de este modo y empieza su racha.')}</div>
    ${isAdmin() ? `<button class="wide ghost" data-libre="${g}" style="margin:0">Elegir quién marca solo entrada y salida</button>` : ''}</div>`;
}
function libreSheet(sh) {
  const xs = libreGente();
  return sheetWrap(`<h4>Solo entrada y salida</h4><div class="sub">Marcadas: marcan entrada y salida sin hora fija. Desmarcadas: siguen con su horario.</div>
  <div class="placc">${xs.map(p => { const on = p.horario === H_LIBRE || (!esOficina(p) && !S.horarios[H_LIBRE]), fijo = p.horario === H_LIBRE && !libreVuelta(p); return `<label class="urow"><div style="flex:1;min-width:0"><b>${esc(p.n)}</b><small>${esc(storeN(p.store))} · ${fijo ? 'sin horario todavía: pónselo en la pestaña de su tienda' : p.horario === H_LIBRE ? 'ya marca solo entrada y salida' + (p.horarioAntes && S.horarios[p.horarioAntes] ? ` (antes: ${esc(S.horarios[p.horarioAntes].n)})` : '') : esc((horP(p) || {}).n || 'sin horario')}</small></div><input type="checkbox" data-librepick="${p.id}" ${on ? 'checked' : ''} ${fijo ? 'disabled' : ''}></label>`; }).join('')}</div>
  <div class="rsmall" style="margin:0 2px 8px">Oficina y On line van desmarcadas: siguen con su horario. Si desmarcas a alguien que estaba en este modo, regresa al horario que tenía antes. Quien nunca tuvo horario sale de este modo cuando se lo asignan en su tienda.</div>
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-libreok ${S.busy ? 'disabled' : ''}>${S.busy ? 'Guardando…' : 'Guardar'}</button><button class="wide ghost" data-close>Cancelar</button>`);
}
// A qué horario regresa alguien al salir del modo temporal: el que tenía antes; la oficina, al sugerido.
// La gente de tienda sin horario anterior no sale de aquí (caería en una plantilla de oficina): se le asigna en su tienda.
const libreVuelta = p => (p.horarioAntes === H_TIENDA && p.asig) || (p.horarioAntes && S.horarios[p.horarioAntes] && p.horarioAntes !== H_LIBRE) ? p.horarioAntes : esOficina(p) ? suggestHor(p.store) : null;
async function libreGuardar() {
  const sh = S.sheet, sel = new Set([...document.querySelectorAll('[data-librepick]:checked, [data-librepick]:disabled')].map(x => x.dataset.librepick));
  const poner = libreGente().filter(p => sel.has(p.id) && p.horario !== H_LIBRE);
  const quitar = libreGente().filter(p => !sel.has(p.id) && p.horario === H_LIBRE);
  if (!poner.length && !quitar.length) { S.sheet = null; render(); return toast('No hubo cambios'); }
  S.busy = true; sh.err = null; render();
  try {
    const b = writeBatch(db), back = p => libreVuelta(p) || suggestHor(p.store);
    if (poner.length && !S.horarios[H_LIBRE]) b.set(D('horarios', H_LIBRE), H_LIBRE_DOC);
    poner.forEach(p => b.update(D('staff', p.id), { horario: H_LIBRE, horarioAntes: p.horario || null }));
    quitar.forEach(p => b.update(D('staff', p.id), { horario: back(p) }));
    await b.commit();
    if (poner.length && !S.horarios[H_LIBRE]) S.horarios[H_LIBRE] = { id: H_LIBRE, ...H_LIBRE_DOC };
    quitar.forEach(p => { p.horario = back(p); });
    poner.forEach(p => { p.horarioAntes = p.horario || null; p.horario = H_LIBRE; });
    S.busy = false; S.sheet = null; render();
    toast([poner.length ? `${poner.length} ahora marcan solo entrada y salida` : '', quitar.length ? `${quitar.length} regresaron a su horario` : ''].filter(Boolean).join(' · '));
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}
function viewStores() {
  const st = Object.values(S.stores).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  return `<div class="note" style="margin:0 0 12px">Para verificar que la gente marque desde su tienda, guarda la <b>ubicación de cada tienda</b>: ve a la tienda, abre aquí la tienda y toca <b>Usar mi ubicación actual</b>.</div>` +
    st.map(s => `<button class="urow" data-sedit="${s.id}"><div class="hic">${ico('store')}</div><div style="flex:1"><b>${esc(s.n)}</b><small>${esc(s.city || '')}${s.mall ? ' · centro comercial' : ''} · ${s.lat ? `📍 ubicación guardada (${s.radius || 150} m)` : '<span style="color:var(--amber)">sin ubicación</span>'}<br>🕐 ${esc(atenTxt(s))}${s.aten ? '' : ' (general)'}</small></div>${ico('edit')}</button>`).join('') + `<button class="wide ghost" data-snew style="margin-top:12px">＋ Nueva tienda</button>`;
}
// Quién puede dar o aprobar permisos/descansos de una persona: Gerencia a cualquiera (menos a sí misma);
// un jefe solo a la gente de su departamento que no sea jefe, y nunca a sí mismo.
// Dar salida: además de quien puede autorizar (canGrant), Sistemas a cualquiera menos a sí mismo, Gerencia y fundadores
const canSalTo = sid => canGrant(sid) || (role() === 'sistemas' && !!S.me && sid !== S.me.id && !isSup(S.staff[sid]));
const canGrant = sid => { const p = S.staff[sid] || {}; if (!S.me || sid === S.me.id) return false; if (isAdmin()) return true; return role() === 'jefe' && p.dept === S.me.dept && !['jefe', 'admin', 'fundador'].includes(p.role); };
const canDecide = c => canGrant(c.sid);
// Registro de permisos y descansos (dic 2026): Gerencia ve los de todos; un jefe, solo los de su área y los suyos
const veCambio = c => isAdmin() || (!!S.me && (c.sid === S.me.id || canGrant(c.sid)));
function viewCambios(parte) {
  const pend = S.cambios.filter(c => c.estado === 'pendiente' && canDecide(c)), rest = S.cambios.filter(c => !['pendiente', 'espera'].includes(c.estado) && veCambio(c)).sort((a, b) => b.rest.localeCompare(a.rest)).slice(0, 40);
  if (parte === 'pend') return pend.length ? pend.map(c => cambioRow(c, true)).join('') : '';
  let h = `<div style="display:flex;gap:8px;margin-bottom:12px"><button class="wide" data-cnew2 style="margin:0;flex:1">${ico('swap')} Mover descanso</button><button class="wide ghost" data-pnew2 style="margin:0;flex:1">${ico('cal')} Dar permiso</button></div><div class="note" style="margin:0 0 12px">Cuando alguien necesita faltar, hay dos caminos: <b>mover su descanso</b> (descansa ese día y trabaja otro, sin descuento) o darle un <b>permiso</b> de día completo, medio día o por horas.</div>`;
  // Registro de ausencias: lo que viene (aprobado) agrupado por día, y el historial de lo que ya pasó
  const hoy = nowParts().day, prox = S.cambios.filter(c => c.estado === 'aprobado' && c.rest >= hoy && veCambio(c)).sort((a, b) => a.rest.localeCompare(b.rest));
  h += `<div class="h3">Próximas ausencias <span>${prox.length}</span></div>`;
  if (!prox.length) h += '<div class="empty">Nadie tiene permiso ni descanso movido en los próximos días.</div>';
  let dcur = null;
  for (const c of prox) { if (c.rest !== dcur) { dcur = c.rest; h += `<div class="gh" style="margin:12px 2px 4px">${c.rest === hoy ? 'Hoy · ' : c.rest === addDays(hoy, 1) ? 'Mañana · ' : ''}${niceDate(c.rest)}</div>`; } h += cambioRow(c, false); }
  const past = rest.filter(c => !(c.estado === 'aprobado' && c.rest >= hoy));
  h += `<div class="h3">Historial</div>` + (past.length ? past.map(c => cambioRow(c, false)).join('') : '<div class="empty">Todavía no hay cambios.</div>');
  return h;
}
function gcalCard() {
  const g = S.gcal || {}, ok = g.estado === 'ok', err = g.estado === 'error';
  return `<div class="h3">📅 Google Calendar</div><div class="note" style="margin:0 0 12px">
  ${ok ? `<b style="color:var(--ok,#1a7f37)">✓ Conectado.</b> Cada permiso o cambio de descanso aprobado aparece solo en tu calendario <b>Permisos D'La Rossa</b>.` : err ? `<b style="color:var(--warn)">No se pudo escribir en el calendario.</b> ${esc(g.msg || '')}` : g.id ? 'Calendario guardado. En unos minutos se conecta…' : 'Conecta un calendario de Google para que cada ausencia aprobada aparezca ahí y te avise en todos tus dispositivos.'}
  ${ok ? '' : `<ol style="margin:8px 0 0 18px;padding:0;line-height:1.5">
  <li>En Google Calendar (computadora) crea un calendario nuevo llamado <b>Permisos D'La Rossa</b>.</li>
  <li>En su <b>Configuración y uso compartido → Compartir con personas</b> agrega este correo con permiso <b>Hacer cambios en los eventos</b>:<br><code style="word-break:break-all;user-select:all">${esc(g.sa || 'aparece aquí en unos minutos…')}</code></li>
  <li>Copia el <b>ID del calendario</b> (sección Integrar calendario) y pégalo aquí.</li></ol>`}</div>
  <input id="gcal_id" class="fin" placeholder="ID del calendario (…@group.calendar.google.com)" value="${esc(g.id || '')}"><button class="wide ghost" data-gcalsave style="margin-top:8px">Guardar calendario</button>`;
}
function cambioRow(c, act) {
  const p = dirP(c.sid);
  return `<div class="crowc">${av(p)}<div style="flex:1;min-width:0"><b>${esc(p.n)}</b><small>${cambioTxt(c)}${c.mot ? ` · “${esc(c.mot)}”` : ''}${act ? '' : decTxt(c)}</small></div>${!act && c.estado === 'aprobado' && canGrant(c.sid) ? `<button class="st" data-canul="${c.id}" style="border:0;cursor:pointer;margin-right:6px">Anular</button>` : ''}${act ? `<div class="paybtns"><button data-cok="${c.id}">✓</button><button data-cno="${c.id}" style="color:var(--warn)">✕</button></div>` : chipC(c)}</div>`;
}

/* ===== HOJAS (bottom sheets) ===== */
const sheetWrap = (inner, cls = '') => `<div class="sheet-bg" data-bgclose><div class="sheet ${cls}" style="max-height:94%;overflow:auto">${inner}</div></div>`;
const opt = (v, l, sel) => `<option value="${esc(v)}" ${String(sel) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
function sheetHtml() {
  const sh = S.sheet; if (!sh) return '';
  if (sh.kind === 'prueba') return pruebaSheet();
  if (sh.kind === 'ajustes') return ajustesSheet();
  if (sh.kind === 'coms') return comsSheet(sh);
  if (sh.kind === 'viscod') return visCodSheet(sh);
  if (sh.kind === 'visnueva') return visNuevaSheet(sh);
  if (sh.kind === 'visscan') return visScanSheet(sh);
  if (sh.kind === 'visfijo') return visFijoSheet(sh);
  if (sh.kind === 'vissal') return visSalSheet(sh);
  if (sh.kind === 'avisos') return bellSheet(sh);
  if (sh.kind === 'seen') return seenSheet(sh);
  if (sh.kind === 'perfil') return profSheet(sh);
  if (sh.kind === 'texto') return textoSheet(sh);
  if (sh.kind === 'about') return sheetWrap(`<img class="r" src="${(window.RositaLabs && window.RositaLabs.mascota) || 'rosita.svg'}" alt=""><div class="awm"><img class="rlwm" src="wordmark-dark.svg" alt="rosita labs" style="width:160px;height:auto"></div><div class="app">Talento</div>
    <div class="rows"><div class="row"><span>Versión</span><span>${VERSION}</span></div><div class="row"><span>Para</span><span>Textiles D'La Rossa</span></div><div class="row"><span>Hecho por</span><span>Rosita Labs</span></div></div>${window.RositaLabs && window.RositaLabs.navidad ? '<div class="fies">¡Felices fiestas de parte de Rosita Labs!</div>' : ''}<div class="made">Hecho en Quetzaltenango, Guatemala</div><button class="aclose" data-close>Cerrar</button>`, 'about');
  if (sh.kind === 'user') return userSheet(sh);
  if (sh.kind === 'plpago') return plPagoSheet(sh);
  if (sh.kind === 'plbono') return plBonoSheet(sh);
  if (sh.kind === 'onb') return onbSheet(sh);
  if (sh.kind === 'xpedir') return xPedirSheet(sh);
  if (sh.kind === 'bulk') return bulkSheet(sh);
  if (sh.kind === 'team') return teamSheet(sh);
  if (sh.kind === 'asfija') return asfijaSheet(sh);
  if (sh.kind === 'asturnos') return asturnosSheet(sh);
  if (sh.kind === 'assem') return assemSheet(sh);
  if (sh.kind === 'aturno') return aturnoSheet(sh);
  if (sh.kind === 'apers') return apersSheet(sh);
  if (sh.kind === 'esnew') return esnewSheet(sh);
  if (sh.kind === 'tswap') return tswapSheet(sh);
  if (sh.kind === 'placc') return plAccSheet(sh);
  if (sh.kind === 'visacc') return visAccSheet(sh);
  if (sh.kind === 'plcod') return plCodSheet(sh);
  if (sh.kind === 'hor') return horSheet(sh);
  if (sh.kind === 'bienv') return bienvSheet(sh);
  if (sh.kind === 'libre') return libreSheet(sh);
  if (sh.kind === 'store') return storeSheet(sh);
  if (sh.kind === 'mapa') return `<div class="sheet-bg"><div class="sheet mapsheet"><h4>📍 ${esc(sh.back.s.n || 'Tienda')}</h4><div class="sub">Toca el mapa o arrastra el pin hasta la tienda</div>
    <div style="display:flex;gap:8px;margin-bottom:8px"><input id="m_q" class="fin" style="flex:1;margin:0" placeholder="Buscar lugar. Ej.: Utz Ulew Quetzaltenango"><button class="wide ghost" data-mq style="margin:0;width:auto;padding:0 14px">${ico('search')}</button></div>
    <div id="map"></div><div class="rsmall" id="m_ll" style="margin:6px 0">${sh.lat ? `${sh.lat.toFixed(5)}, ${sh.lng.toFixed(5)}` : 'Sin punto elegido'}</div>
    <div style="display:flex;gap:8px"><button class="wide ghost" data-mcancel style="margin:0;flex:1">Cancelar</button><button class="wide" data-mok style="margin:0;flex:2">Usar esta ubicación</button></div></div></div>`;
  if (sh.kind === 'cambio') return cambioSheet(sh);
  if (sh.kind === 'darsal') return darSalSheet(sh);
  if (sh.kind === 'salger') return salGerSheet(sh);
  if (sh.kind === 'novedad') return novSheet(sh);
  if (sh.kind === 'permiso') return permisoSheet(sh);
  if (sh.kind === 'pin') return sheetWrap(`<h4>Cambiar mi PIN</h4><div class="sub">Necesitas tu PIN actual</div>
    <input id="p_old" class="fin pinin" type="password" inputmode="numeric" maxlength="4" placeholder="PIN actual"><input id="p_new" class="fin pinin" type="password" inputmode="numeric" maxlength="4" placeholder="PIN nuevo"><input id="p_new2" class="fin pinin" type="password" inputmode="numeric" maxlength="4" placeholder="Repite el PIN nuevo">
    ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-pinsave ${S.busy ? 'disabled' : ''}>Guardar</button><button class="wide ghost" data-close>Cancelar</button>`);
  if (sh.kind === 'crear') {
    const op = (k, ic, t, s) => `<button class="crow" data-crear2="${k}"><span>${ic}</span><div><b>${t}</b><small>${s}</small></div></button>`;
    return sheetWrap(`<h4>Crear</h4><div class="sub">¿Qué quieres compartir con el equipo?</div>${op('texto', '✍️', 'Publicación', 'Escribe algo · menciona con @')}${op('foto', '📷', 'Foto', 'Vitrina, producto nuevo, tu equipo trabajando')}${canVideo() ? op('video', '🎬', 'Video de TikTok o Instagram', 'Pega el enlace y se ve aquí en el muro') : ''}${['encargada', 'jefe', 'admin', 'fundador', 'sistemas'].includes(role()) ? op('reco', '👏', 'Reconocer a alguien', role() === 'encargada' ? 'A alguien de tu tienda' : 'A cualquier persona') : ''}${canLead() ? op('anuncio', '📣', 'Anuncio', role() === 'encargada' ? 'Para tu tienda' : 'Para la empresa o una tienda') : ''}<button class="wide ghost" data-close style="margin-top:6px">Cancelar</button>`);
  }
  if (sh.kind === 'anuncio') {
    const enc = role() === 'encargada';
    return sheetWrap(`<h4>📣 Nuevo anuncio</h4><div class="sub">${enc ? `Lo ve el personal de <b>${esc(storeN(S.me.store))}</b>` : 'Elige quién lo ve'}</div>
    ${enc ? '' : `<select id="a_aud" class="fin">${opt('all', 'Toda la empresa', sh.aud)}${Object.values(S.stores).map(s => opt(s.id, 'Solo ' + s.n, sh.aud)).join('')}</select>`}
    ${menBox(`<textarea id="a_tx" class="fin" rows="4" data-men placeholder="Ej.: Mañana inventario general a las 7:00">${esc(sh.tx || '')}</textarea>`)}${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-apub ${S.busy ? 'disabled' : ''}>Publicar</button><button class="wide ghost" data-close>Cancelar</button>`);
  }
  if (sh.kind === 'foto') return sheetWrap(`<h4>Nueva foto</h4><div class="sub">La ve todo D'La Rossa</div>
    <label class="fpick">${sh.img ? `<img src="${sh.img}">` : `<span>${ico('camera')}</span><b>Tomar o elegir foto</b><small>Vitrina, producto, la tienda lista</small>`}<input type="file" accept="image/*" data-fotoimg hidden></label>
    <label class="lbl" style="margin-top:10px">¿Dónde fue?</label><select id="f_st" class="fin">${Object.values(S.stores).filter(s => role() !== 'encargada' || s.id === S.me.store).sort((a, b) => (a.order ?? 99) - (b.order ?? 99)).map(s => opt(s.id, s.n, sh.store || S.me.store)).join('')}${opt('fuera', '📍 En otra actividad / fuera', sh.store)}</select>
    ${sh.store === 'fuera' ? `<input id="f_lugar" class="fin" value="${esc(sh.lugar || '')}" placeholder="¿Dónde? Ej.: Feria de Xela, apoyo a Mercadeo">` : ''}
    <div class="ideas" style="margin:10px 0">${FTAGS.map(t => `<button data-ftag="${t}" class="${sh.tag === t ? 'on' : ''}">${t}</button>`).join('')}<button data-ftag="otro" class="${sh.tag === 'otro' ? 'on' : ''}">✏️ Otro</button></div>
    ${sh.tag === 'otro' ? `<input id="f_tagx" class="fin" maxlength="24" value="${esc(sh.tagx || '')}" placeholder="Escribe la etiqueta. Ej.: Capacitación">` : ''}
    <textarea id="f_cap" class="fin" rows="2" placeholder="Escribe una descripción…">${esc(sh.cap || '')}</textarea>${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-fpub ${S.busy ? 'disabled' : ''}>Compartir</button><button class="wide ghost" data-close>Cancelar</button>`);
  // Menú ••• de una publicación: borrar pide confirmar en el mismo menú (antes bastaban dos toques en ••• y se borraba sin querer)
  if (sh.kind === 'pmenu') {
    const it = S.posts.find(x => x.id === sh.id); if (!it) return '';
    return sheetWrap(sh.seguro ? `<div style="text-align:center"><div style="font-size:40px">🗑️</div><h4>¿Borrar esta publicación?</h4><div class="sub">Ya no la verá nadie. No se puede deshacer.</div></div><button class="wide danger" data-pdelsi="${it.id}">Sí, borrar</button><button class="wide ghost" data-close>No, dejarla</button>`
      : `<h4>Publicación</h4>${it.vid && vidUrl(it.vid) ? `<a class="wide ghost" style="display:block;text-align:center;text-decoration:none;box-sizing:border-box" href="${esc(vidUrl(it.vid))}" target="_blank" rel="noopener">🎬 Abrir en ${VID_NAME[it.vid.p]}</a>` : ''}<button class="wide ghost" data-pdelok="${it.id}" style="color:var(--warn)">🗑️ Borrar publicación</button><button class="wide ghost" data-close>Cancelar</button>`);
  }
  if (sh.kind === 'reco') {
    const pool = Object.values(S.staff).filter(p => p.active !== false && p.id !== S.me.id && (role() !== 'encargada' || p.store === S.me.store));
    return sheetWrap(`<h4>Reconocer a alguien</h4><div class="sub">Se publica en Novedades y queda en su perfil</div>
    <div class="pchips">${pool.map(p => `<button data-rpick="${p.id}" class="${sh.to === p.id ? 'on' : ''}">${av(dirP(p.id))}${esc(first(p.n))}<small>${esc(storeN(p.store))}</small></button>`).join('')}</div>
    <div class="ideas" style="margin-bottom:10px">${RCATS.map(c => `<button data-rcat="${c[0]}" class="${sh.cat === c[0] ? 'on' : ''}">${c[1]} ${c[2]}</button>`).join('')}</div>
    <textarea id="r_tx" class="fin" rows="2" placeholder="Cuenta qué hizo">${esc(sh.tx || '')}</textarea>${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-rpub ${S.busy ? 'disabled' : ''}>👏 Publicar reconocimiento</button><button class="wide ghost" data-close>Cancelar</button>`);
  }
  if (sh.kind === 'nota') {
    const n0 = S.notes[S.me.id], vivo = n0 && n0.tx && Date.now() - tsMs(n0.at) < 864e5, n = n0 && n0.tx ? n0 : null, v = sh.tx ?? (vivo ? n.tx : '');
    if (sh.mus === undefined) sh.mus = vivo && n.mus ? n.mus : null;
    if (sh.tool === undefined) sh.tool = sh.mus ? 'mus' : null;
    return sheetWrap(`<div class="nhd"><h4>Tu nota</h4><div class="sub">La ve todo D'La Rossa durante 24 horas</div></div>
    <div class="ncomp"><div class="nthink"><div id="nbm">${notaMusLine(sh.mus)}</div><textarea id="n_tx" maxlength="60" rows="1" placeholder="Comparte algo corto con el equipo…" autocomplete="off">${esc(v)}</textarea><span id="ncount" class="ncnt">${v.length}/60</span><i class="d1"></i><i class="d2"></i></div>
    <div class="nface">${av(S.me)}</div></div>
    <div class="ntools">${NTOOLS.map(([k, l, svg]) => `<button type="button" class="nt nt-${k} ${sh.tool === k ? 'on' : ''}" data-ntool="${k}" title="${l}">${svg}<small>${l}</small></button>`).join('')}</div>
    <div id="npanel" class="npanel">${notaPanel()}</div>
    ${n && Object.keys(n.rx || {}).length ? `<div class="h3" style="margin:4px 0 6px">Reacciones a tu nota</div><div class="nrxlist">${noteRxList(n)}</div>` : ''}
    <button class="wide" data-nsave>Compartir nota</button>${n ? '<button class="wide ghost" data-ndel>Borrar mi nota</button>' : '<button class="wide ghost" data-close>Cancelar</button>'}`);
  }
  if (sh.kind === 'insignia') { const bs = BADGES.filter(x => sh.keys.includes(x[0])); return sheetWrap(`<div style="text-align:center"><div class="bnew">${bs.map(x => x[1]).join(' ')}</div><h4>${bs.length > 1 ? '¡Nuevas insignias!' : '¡Nueva insignia!'}</h4>
    ${bs.map(x => `<div style="margin:6px 0"><b>${x[2]}</b><div class="sub" style="margin:0">${x[3]}</div></div>`).join('')}<button class="wide" data-close style="margin-top:12px">¡Genial!</button></div>`); }
  if (sh.kind === 'salconf') return sheetWrap(`<div style="text-align:center"><div style="font-size:42px">⏰</div><h4>¿Ya te vas?</h4><div class="sub">${sh.tx}</div><div class="sub">Si te vas antes, marca tu salida. Si fue sin querer, toca <b>Sigo trabajando</b>.</div></div>
    <button class="wide" data-close>Sigo trabajando</button><button class="wide ghost" data-salsi>Sí, marcar mi salida</button>`);
  if (sh.kind === 'avance') return sheetWrap(`<h4>¿Qué avanzaste hoy?</h4><div class="sub">Opcional · lo ve tu jefe</div>
    <textarea id="av_tx" class="fin" rows="3" maxlength="300" placeholder="Ej.: terminé 12 güipiles, avancé el pedido de Metroplaza"></textarea>
    <button class="wide" data-avok>Marcar salida</button><button class="wide ghost" data-close>Cancelar</button>`);
  if (sh.kind === 'xtra') return sheetWrap(`<div style="text-align:center"><div style="font-size:42px">🌙</div><h4>¿Vas a trabajar horas extra?</h4><div class="sub">Estás marcando fuera de tu horario de hoy (${sh.hor.ini}–${sh.hor.fin}).</div></div>
    <button class="wide" data-xyes>Sí, son horas extra</button><button class="wide ghost" data-xnormal>No, es mi entrada normal</button><button class="wide ghost" data-close>Cancelar</button>`);
  if (sh.kind === 'bio') return sheetWrap(`<h4>Tu frase</h4><div class="sub">Aparece en tu perfil y la ve todo D'La Rossa</div>
    <div style="position:relative"><input id="b_tx" maxlength="80" class="fin" value="${esc(sh.tx ?? bioOf(S.me.id))}" placeholder="Ej.: Con trabajo y fe todo se logra" autocomplete="off"></div>
    <button class="wide" data-bsave>Guardar frase</button>${bioOf(S.me.id) ? '<button class="wide ghost" data-bdel>Quitar mi frase</button>' : '<button class="wide ghost" data-close>Cancelar</button>'}`);
  if (sh.kind === 'vernota') {
    const p = dirP(sh.id), n = S.notes[sh.id];
    return sheetWrap(`<div style="text-align:center"><div class="ncomp ver"><div class="nthink">${notaMusLine(n.mus)}${n.tx === '🎵' && n.mus ? '' : `<p>${esc(n.tx)}</p>`}<i class="d1"></i><i class="d2"></i></div><div class="nface">${av(p)}</div></div><b style="font-size:16px">${esc(p.n)}</b><div class="sub" style="margin-top:2px">${esc(p.puesto || '')}${isSup(p) ? '' : ` · ${esc(storeN(p.store))}`} · ${ago(tsMs(n.at))}</div>${n.bio ? `<div class="biov">“${esc(n.bio)}”</div>` : ''}
    <div id="mbox" class="mbox" style="text-align:left">${musBox()}</div>
    <div class="nrxbar">${RX.map(([e, l]) => `<button data-nrx="${e}" class="${(n.rx || {})[S.me.id] === e ? 'on' : ''}" title="${l}">${emo(e)}</button>`).join('')}</div>
    ${Object.keys(n.rx || {}).length ? `<div class="sub" style="margin:2px 0 0">${Object.keys(n.rx).length} ${Object.keys(n.rx).length === 1 ? 'reacción' : 'reacciones'}</div>` : ''}
    <button class="peek" data-prof="${sh.id}">Ver perfil</button>${isAdmin() || canGrant(sh.id) ? '<button class="peek" data-nhide style="color:var(--warn)">Ocultar esta nota</button>' : ''}<button class="wide ghost" data-close>Cerrar</button></div>`);
  }
  return '';
}
// Siguiente código libre para la tienda (o FUN para fundadores): DLR-REG-05, DLR-OFI-09…
function codSugerido(store, role) {
  const px = 'DLR-' + codPrefijo(store, role) + '-';
  const n = Math.max(0, ...Object.values(S.staff).map(x => x.cod || '').filter(c => c.startsWith(px)).map(c => parseInt(c.slice(px.length), 10) || 0));
  return px + String(n + 1).padStart(2, '0');
}
const movTxt = (k, store) => ptoDeTienda(k) ? `📍 Como <b>${esc(PUESTOS[k].l)}</b> trabaja en una tienda: elige en cuál y guarda. Así pasa a ese equipo.` : `📍 Como <b>${esc(PUESTOS[k].l)}</b> pasa a <b>${esc(storeN(store || 'of'))}</b>. Si trabaja en otro lugar, cámbialo aquí abajo y guarda.`;
function userSheet(sh) {
  const u = sh.u || {}, isNew = !sh.id, hs = Object.values(S.horarios);
  // Solo Gerencia da o quita roles altos; Sistemas tampoco cambia el rol ni el área de un jefe o de Sistemas
  const fijo = !isAdmin() && ROLES_ALTOS.includes(u.role);
  const pt0 = u.pto && PUESTOS[u.pto] ? u.pto : ptoOf({ ...u, role: u.role || 'asesora' });
  const ptos = fijo ? [pt0] : Object.keys(PUESTOS).filter(k => isAdmin() || !PUESTOS[k].alto);
  const deptDef = u.dept || (['asesora', 'encargada'].includes(u.role || 'asesora') ? 'ventas' : '');
  return sheetWrap(`<h4>${isNew ? 'Crear usuario' : 'Editar usuario'}</h4><div class="sub">${isNew ? 'Al guardar, la persona aparece en la pantalla de ingreso' : esc(u.n)}</div>
  <label class="lbl">Nombre completo</label><input id="u_n" class="fin" value="${esc(u.n || '')}" placeholder="Ej.: Elizabeth Pérez">
  <label class="lbl">Nombre completo <span style="font-weight:400;color:#737373">(para la planilla)</span></label><input id="u_nc" class="fin" value="${esc(u.nc || '')}" placeholder="Lo llena la persona al entrar">
  <label class="lbl">Código de colaborador</label><input id="u_cod" class="fin" value="${esc(u.cod || (isNew ? codSugerido(u.store || 'of', u.role) : ''))}" placeholder="${esc(codSugerido(u.store || 'of', u.role))}" style="text-transform:uppercase">
  <div class="rsmall" style="margin:-4px 0 8px">Se asigna solo (DLR + tienda donde empieza + número). Es de la persona: no cambia aunque la muevan de tienda.</div>
  <label class="lbl">Puesto</label><select id="u_pt" class="fin"${fijo ? ' disabled' : ''}>${ptos.map(k => opt(k, PUESTOS[k].l, pt0)).join('')}</select>
  <input type="hidden" id="u_r" value="${esc(PUESTOS[pt0].role)}">
  <div class="rsmall" id="u_rd" style="margin:-4px 0 8px">${esc(ROLES[PUESTOS[pt0].role].d)}</div>
  <div id="u_ofi" style="${pt0 === 'oficina' ? '' : 'display:none'}"><label class="lbl">Detalle del puesto <span style="font-weight:400;color:#737373">(opcional, solo para Oficina)</span></label><input id="u_p" class="fin" value="${esc(GENERICOS.has(u.puesto || '') ? '' : (u.puesto || ''))}" placeholder="Ej.: Jefa de Ventas, Planilla">
  <label class="lbl">Departamento</label><select id="u_d" class="fin"${fijo ? ' disabled' : ''}>${deptDef ? '' : opt('', '— Elige el área —', '')}${Object.entries(DEPTS).map(([k, l]) => opt(k, l, deptDef)).join('')}</select></div>
  ${fijo ? '<div class="rsmall" style="margin:-4px 0 8px">El rol y el área de jefes y Sistemas solo los cambia Gerencia.</div>' : ''}
  <label class="lbl">Dónde trabaja</label><select id="u_s" class="fin">${u.store === '' ? opt('', '— Elige la tienda —', '') : ''}${Object.values(S.stores).sort((a, b) => (a.order ?? 99) - (b.order ?? 99)).map(s => opt(s.id, s.n + ' · ' + (s.city || ''), u.store ?? 'of')).join('')}</select>
  <div class="note" id="u_mov" style="margin:6px 0;${sh.mov ? '' : 'display:none'}">${sh.mov ? movTxt(pt0, u.store) : ''}</div>
  <div class="note" id="u_htda" style="margin:6px 0;${esOficina(u.store ? u : { store: 'of' }) ? 'display:none' : ''}">🕐 Sus días y horario se asignan en <b>Gestión → Horarios</b>.</div>
  <div id="u_hbox" style="${esOficina(u.store ? u : { store: 'of' }) ? '' : 'display:none'}">
  <label class="lbl">Horario</label><select id="u_h" class="fin">${horOpts(u.horario || suggestHor(u.store || 'of'), u)}</select>
  <label class="lbl">Día de descanso</label><select id="u_ds" class="fin">${opt(-1, 'Según su horario (sin día fijo)', u.descanso ?? -1)}${DIAS.map((d, i) => opt(i, d, u.descanso ?? -1)).join('')}</select>
  <label class="lbl">Días de medio día <span style="font-weight:400;color:#737373">(opcional)</span></label>
  <div class="daypick" id="u_md">${DIAS_C.map((d, i) => `<label><input type="checkbox" value="${i}" ${(u.medios || []).includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
  <div class="rsmall" style="margin:4px 0 6px">Marca los días en que solo trabaja medio turno.</div>
  <div style="display:flex;gap:8px"><div style="flex:1"><label class="lbl">Ese día trabaja</label><select id="u_mt" class="fin">${opt('am', 'En la mañana', u.medioT || 'am')}${opt('pm', 'En la tarde', u.medioT || 'am')}</select></div>
  <div style="flex:1"><label class="lbl">Hora de corte</label><input id="u_mh" class="fin" type="time" value="${esc(u.medioH || '')}" placeholder="13:00"></div></div>
  <div class="rsmall" style="margin:4px 0 8px">Mañana: sale a esa hora. Tarde: entra a esa hora. Si la dejas vacía se usa la mitad de su horario.</div></div>
  <label class="lbl">Cumpleaños <span style="font-weight:400;color:#737373">(opcional, para felicitarla)</span></label><input id="u_b" class="fin" type="date" value="${u.cumple ? '2000-' + u.cumple : ''}">
  ${isNew ? `<label class="lbl">PIN inicial (4 dígitos)</label><input id="u_pin" class="fin" inputmode="numeric" maxlength="4" value="${esc(sh.pin || '')}"><div class="rsmall" style="margin:-4px 0 8px">Dáselo en persona. Puede cambiarlo después desde su perfil.</div>` : ''}
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}
  <button class="wide" data-usave ${S.busy ? 'disabled' : ''}>${S.busy ? 'Guardando…' : isNew ? 'Crear usuario' : 'Guardar cambios'}</button>
  ${!isNew ? `<button class="wide ghost" data-upin>Restablecer PIN</button>${sh.newpin ? `<div class="note" style="text-align:center">Nuevo PIN de ${esc(first(u.n))}: <b style="font-size:20px;letter-spacing:4px">${sh.newpin}</b></div>` : ''}
  ${isAdmin() && !isSup(u) ? `<button class="wide ghost" data-ugps>${u.sinGps ? '📍 Quitar permiso de marcar sin GPS' : '📍 Dejar marcar sin GPS'}</button><div class="rsmall" style="margin:-4px 0 8px">${u.sinGps ? '<b>Activo:</b> puede marcar aunque su celular la ponga lejos. Su marca sale como "fuera de sitio".' : 'Solo para quien tiene un celular que da mal la ubicación. Su marca sale como "fuera de sitio".'}</div>` : ''}
  ${hibSelect(u, sh.id)}
  ${sh.id !== S.me.id ? `<button class="wide ghost" data-uactive style="color:${u.active === false ? 'var(--ok)' : 'var(--warn)'}">${u.active === false ? 'Reactivar usuario' : 'Desactivar usuario'}</button>` : ''}` : ''}
  <button class="wide ghost" data-close>Cancelar</button>`);
}
const suggestHor = store => { const s = S.stores[store]; if (!s) return Object.keys(S.horarios)[0]; if (store === 'of' || store === 'ol') return S.horarios['h-oficina'] ? 'h-oficina' : Object.keys(S.horarios)[0]; return s.mall ? (S.horarios['h-centro'] ? 'h-centro' : Object.keys(S.horarios)[0]) : (S.horarios['h-mercado'] ? 'h-mercado' : Object.keys(S.horarios)[0]); };
function horSheet(sh) {
  const x = sh.h || { n: '', ini: '08:00', fin: '17:00', lunch: 0, dias: [1, 2, 3, 4, 5, 6], tol: 5 };
  return sheetWrap(`<h4>${sh.id ? 'Editar horario' : 'Nuevo horario'}</h4><div class="sub">Plantilla que se asigna a las personas</div>
  <label class="lbl">Nombre</label><input id="h_n" class="fin" value="${esc(x.n)}" placeholder="Ej.: Centro comercial">
  <label class="chk"><input type="checkbox" id="h_flex" ${x.flex ? 'checked' : ''}> Horario flexible</label>
  <div class="rsmall" style="margin:-4px 0 8px">Para quien trabaja días variados, sale a hora variable y se le paga por su avance: sin hora de salida ni horas extra.</div>
  ${x.flex ? `<label class="chk"><input type="checkbox" id="h_fi" ${x.flexIni !== false ? 'checked' : ''}> Tiene hora fija de entrada</label>
  <div ${x.flexIni !== false ? '' : 'hidden'} style="display:flex;gap:8px"><div style="flex:1"><label class="lbl">Entrada</label><input id="h_fii" class="fin" type="time" value="${x.ini}"></div><div style="flex:1"><label class="lbl">Tolerancia (min)</label><input id="h_fit" class="fin" type="number" min="0" value="${x.tol ?? 5}"></div></div>
  <div class="rsmall" style="margin:4px 0 10px">Se cuentan tardanzas a esa hora. La salida es libre y no hay horas extra.</div>` : ''}
  <div ${x.flex ? 'hidden' : ''}>
  <div style="display:flex;gap:8px"><div style="flex:1"><label class="lbl">Entrada</label><input id="h_i" class="fin" type="time" value="${x.ini}"></div><div style="flex:1"><label class="lbl">Salida</label><input id="h_f" class="fin" type="time" value="${x.fin}"></div></div>
  <label class="lbl">Días que se trabaja</label><div class="daypick">${DIAS_C.map((d, i) => `<label><input type="checkbox" value="${i}" ${x.dias.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
  <div class="rsmall" style="margin:4px 0 10px">El día de descanso de cada persona se resta de estos días.</div>
  <div style="display:flex;gap:8px"><div style="flex:1" ${LUNCH_ON ? '' : 'hidden'}><label class="lbl">Almuerzo (min)</label><input id="h_l" class="fin" type="number" min="0" step="5" value="${x.lunch}"></div><div style="flex:1"><label class="lbl">Tolerancia (min)</label><input id="h_t" class="fin" type="number" min="0" value="${x.tol ?? 5}"></div></div>
  ${LUNCH_ON ? '<div class="rsmall" style="margin:-2px 0 10px">Almuerzo en 0 = no marcan almuerzo.</div>' : ''}</div>
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-hsave ${S.busy ? 'disabled' : ''}>Guardar</button><button class="wide ghost" data-close>Cancelar</button>
  ${sh.id ? horDelBox(sh) : ''}`);
}
/* Eliminar un horario: si tiene personas, primero se mueven a otro horario (también quienes lo tenían guardado en horarioAntes). */
const horUsers = id => Object.values(S.staff).filter(p => p.horario === id || p.horarioAntes === id);
const sameHor = (a, b) => !!a && !!b && !a.flex === !b.flex && a.ini === b.ini && a.fin === b.fin && (a.dias || []).join() === (b.dias || []).join();
const sameDias = (a, b) => !!a && !!b && !a.flex && !b.flex && (a.dias || []).join() === (b.dias || []).join();
function horDelBox(sh) {
  const id = sh.id, cur = S.horarios[id], ps = horUsers(id), otros = Object.values(S.horarios).filter(x => x.id !== id).sort((a, b) => a.n.localeCompare(b.n));
  if (!otros.length) return `<div class="rsmall" style="margin-top:14px">No se puede eliminar: es el único horario.</div>`;
  if (!sh.del) return `<button class="wide ghost" data-hdel style="color:var(--warn)">Eliminar horario</button>`;
  const sug = (otros.find(x => sameHor(x, cur)) || otros.find(x => sameDias(x, cur)) || otros.find(x => x.id !== H_LIBRE) || otros[0]).id;
  const tgt = sh.delTo && S.horarios[sh.delTo] ? sh.delTo : sug;
  return `<div class="lcard" style="padding:12px;margin-top:14px"><b>Eliminar «${esc(cur.n)}»</b>
  ${ps.length ? `<div class="rsmall" style="margin:4px 0 8px">${ps.length === 1 ? 'Hay 1 persona' : `Hay ${ps.length} personas`} con este horario: ${ps.slice(0, 8).map(p => esc(first(p.n))).join(', ')}${ps.length > 8 ? '…' : ''}. Elige a qué horario pasarlas antes de borrarlo.</div>
  <label class="lbl">Pasarlas a</label><select id="h_delto" class="fin">${otros.map(x => opt(x.id, `${x.n} · ${horLbl(x)}`, tgt)).join('')}</select>` : '<div class="rsmall" style="margin:4px 0 8px">Nadie tiene este horario.</div>'}
  <button class="wide" data-hdelok style="background:var(--warn);margin-top:8px" ${S.busy ? 'disabled' : ''}>${ps.length ? `Mover ${ps.length === 1 ? 'a la persona' : `a las ${ps.length}`} y eliminar` : 'Eliminar horario'}</button>
  <button class="wide ghost" data-hdelno>No eliminar</button></div>`;
}
async function delHor() {
  const sh = S.sheet, id = sh.id, ps = horUsers(id), sel = $('#h_delto'), to = sel ? sel.value : null;
  if (ps.length && (!to || to === id || !S.horarios[to])) { sh.err = 'Elige a qué horario pasar a las personas'; return render(); }
  S.busy = true; render();
  try {
    for (let i = 0; i < ps.length; i += 400) {
      const b = writeBatch(db);
      ps.slice(i, i + 400).forEach(p => { const u = {}; if (p.horario === id) u.horario = to; if (p.horarioAntes === id) u.horarioAntes = to === H_LIBRE ? null : to; b.update(D('staff', p.id), u); });
      await b.commit();
    }
    await deleteDoc(D('horarios', id));
    ps.forEach(p => { if (p.horario === id) p.horario = to; if (p.horarioAntes === id) p.horarioAntes = to === H_LIBRE ? null : to; });
    delete S.horarios[id]; S.busy = false; S.sheet = null; render();
    toast(ps.length ? `Horario eliminado · ${ps.length} ${ps.length === 1 ? 'persona pasó' : 'personas pasaron'} a ${S.horarios[to].n}` : 'Horario eliminado');
  } catch (e) { console.error(e); S.busy = false; sh.err = e.code || e.message; render(); }
}
function storeSheet(sh) {
  const s = sh.s || { n: '', city: '', mall: false, radius: 150 };
  return sheetWrap(`<h4>${sh.id ? esc(s.n) : 'Nueva tienda'}</h4><div class="sub">${sh.id ? esc(s.city || '') : 'Agrega una tienda'}</div>
  <label class="lbl">Nombre</label><input id="s_n" class="fin" value="${esc(s.n)}"><label class="lbl">Ciudad / lugar</label><input id="s_c" class="fin" value="${esc(s.city || '')}">
  <label class="chk"><input type="checkbox" id="s_m" ${s.mall ? 'checked' : ''}> Es tienda de centro comercial</label>
  <label class="chk"><input type="checkbox" id="s_dp" ${(s.descPide ?? !!s.mall) ? 'checked' : ''}> El personal puede pedir mover su descanso</label>
  <label class="chk"><input type="checkbox" id="s_vg" ${s.visQr ? 'checked' : ''}> Visitas con QR impreso (bodega u otro lugar sin personal que dé el código)</label>
  ${sh.id && s.visQr ? `<button class="wide ghost" data-visfijo="${sh.id}" style="margin:0 0 8px">🖨️ Ver e imprimir el QR de visitas</button>` : ''}
  <label class="lbl">Ubicación</label><div class="note" style="margin-top:0">${s.lat ? `📍 ${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}` : 'Sin ubicación guardada.'}</div>
  <div style="display:flex;gap:8px"><button class="wide ghost" data-smap style="margin:0;flex:1">🗺️ Elegir en el mapa</button><button class="wide ghost" data-sgeo style="margin:0;flex:1" ${S.busy ? 'disabled' : ''}>${ico('pin')} Estoy aquí</button></div>
  <label class="lbl">O pega coordenadas / enlace de Google Maps</label><div style="display:flex;gap:8px"><input id="s_ll" class="fin" style="flex:1;margin:0" placeholder="14.8347, -91.5181"><button class="wide ghost" data-sll style="margin:0;width:auto;padding:0 14px">Usar</button></div>
  <div class="rsmall" style="margin:4px 0 8px">En Google Maps mantén presionado el punto de la tienda y copia los números que aparecen arriba.</div>
  <label class="lbl">Radio permitido para marcar (metros)</label><input id="s_r" class="fin" type="number" min="30" step="10" value="${s.radius || 150}">
  <div class="h3" style="margin:14px 0 2px;font-size:14px">🕐 Horario de atención</div><div class="rsmall" style="margin:0 0 4px">Es la guía de la tienda, no el horario de cada persona. Lo que se marque o se asigne fuera de estas horas (con 30 min de margen antes de abrir y después de cerrar) queda señalado para Gerencia. Deja vacío el día en que está cerrada.</div>
  ${SEMANA.map(wd => tPar('sa' + wd, DIAS[wd], (atenDe(s) || {})[wd])).join('')}
  ${!s.mall && sh.id !== 'of' ? `<label class="chk"><input type="checkbox" id="s_atodas"> Usar este horario de atención en todas las tiendas de Salcajá</label>` : ''}
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-ssave ${S.busy ? 'disabled' : ''}>Guardar</button><button class="wide ghost" data-close>Cancelar</button>`);
}
function cambioSheet(sh) {
  const forOther = sh.other, today = nowParts().day;
  const who = forOther ? (sh.sid ? S.staff[sh.sid] : null) : S.me;
  const days = []; for (let i = 0; i < 21; i++) days.push(addDays(today, i));
  const pool = forOther ? Object.values(S.staff).filter(p => p.active !== false && canGrant(p.id)) : [];
  let restOpts = '', workOpts = '';
  if (who) {
    const hor = horP(who);
    restOpts = days.filter(d => worksOn(who, hor, d, S.cambios)).map(d => opt(d, niceDate(d), sh.rest)).join('');
    workOpts = days.filter(d => !worksOn(who, hor, d, S.cambios)).map(d => opt(d, niceDate(d) + (who.descanso >= 0 && new Date(d + 'T12:00:00').getDay() === Number(who.descanso) ? ' · su descanso' : ''), sh.work)).join('');
  }
  return sheetWrap(`<h4>Mover día de descanso</h4><div class="sub">En vez de perder el día, se cambia por otro</div>
  ${forOther ? `<label class="lbl">Persona</label><select id="c_sid" class="fin">${opt('', 'Elige a la persona', sh.sid || '')}${pool.map(p => opt(p.id, p.n + ' · ' + storeN(p.store), sh.sid)).join('')}</select>` : ''}
  ${who ? `<label class="lbl">Día que ${forOther ? 'descansará' : 'necesitas descansar'}</label><select id="c_rest" class="fin">${restOpts}</select>
  <label class="lbl">Día que ${forOther ? 'trabajará' : 'trabajarás'} a cambio</label><select id="c_work" class="fin">${workOpts || opt('', 'No hay días de descanso próximos', '')}</select>
  <label class="lbl">Motivo</label><input id="c_mot" class="fin" value="${esc(sh.mot || '')}" placeholder="Ej.: trámite personal">` : ''}
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-csave ${S.busy || !who ? 'disabled' : ''}>${forOther ? 'Guardar y aprobar' : 'Enviar solicitud'}</button><button class="wide ghost" data-close>Cancelar</button>`);
}
// Pedir permiso: tarjetas con emojis 3D, días en tira, "así queda tu día" y motivos rápidos
const PERM_DUR = [
  ['', 'palmera', 'Día completo', 'No me presento'],
  ['am', 'amanecer', 'Mañana libre', 'Entro a mediodía'],
  ['pm', 'atardecer', 'Tarde libre', 'Me voy a mediodía'],
  ['h-entra', 'alarma', 'Llego más tarde', 'Solo unas horas'],
  ['h-sale', 'corre', 'Me voy antes', 'Solo unas horas'],
  ['h-media', 'ida', 'Salgo y regreso', 'A media jornada']
];
const PERM_MOT = [['cita', 'Cita médica'], ['tramite', 'Trámite'], ['familia', 'Familia'], ['hijos', 'Mis hijos'], ['estudios', 'Estudios']];
const e3 = (n, c = '') => `<img class="e3 ${c}" src="emoji/${n}.png" alt="" draggable="false">`;
// Guarda lo escrito antes de volver a dibujar la hoja
function permKeep(sh) {
  if ($('#p_day')) sh.day = $('#p_day').value; if ($('#p_mot')) sh.mot = $('#p_mot').value;
  if ($('#p_de')) sh.desde = $('#p_de').value; if ($('#p_a')) sh.hasta = $('#p_a').value;
}
// Barra del turno con la parte que tendrá libre
function permLinea(p, hb, dur, sh) {
  if (!hb || hb.flex) return '';
  const a = toMin(hb.ini), b = toMin(hb.fin); if (b <= a) return '';
  const cut = toMin(corte(p, hb)), cl = v => Math.min(b, Math.max(a, v));
  let x = a, y = b;
  if (dur === 'am') y = cut; else if (dur === 'pm') x = cut;
  else if (dur === 'h-entra') y = sh.hasta ? cl(toMin(sh.hasta)) : a + (b - a) * .25;
  else if (dur === 'h-sale') x = sh.desde ? cl(toMin(sh.desde)) : b - (b - a) * .25;
  else if (dur === 'h-media') { x = sh.desde ? cl(toMin(sh.desde)) : a + (b - a) * .4; y = sh.hasta ? cl(toMin(sh.hasta)) : a + (b - a) * .6; if (y < x) y = x; }
  const pc = v => ((v - a) / (b - a) * 100).toFixed(1) + '%';
  const txt = dur === '' ? 'Todo el día libre' : dur === 'am' ? `Libre hasta las ${fmtMin(cut)}` : dur === 'pm' ? `Libre desde las ${fmtMin(cut)}` : (dur === 'h-entra' && sh.hasta) ? `Libre hasta las ${sh.hasta}` : (dur === 'h-sale' && sh.desde) ? `Libre desde las ${sh.desde}` : (dur === 'h-media' && sh.desde && sh.hasta) ? `Libre de ${sh.desde} a ${sh.hasta}` : 'Escribe la hora para verlo';
  return `<div class="plinea"><div class="plh"><b>Así queda ${sh.other ? 'su' : 'tu'} día</b><span>${txt}</span></div>
  <div class="plbar"><i style="left:${pc(x)};width:calc(${pc(y)} - ${pc(x)})"></i></div><div class="plt"><span>${hb.ini}</span><span>${hb.fin}</span></div></div>`;
}
function permisoSheet(sh) {
  if (sh.ok) return sheetWrap(`<div class="pok">${e3('fiesta', 'big')}<h4>¡Listo, ${esc(first(S.me.n))}!</h4><div class="sub">Tu permiso va en camino a tu jefe. Te avisamos cuando lo apruebe.</div>
    <div class="pokres">${e3(sh.ok.ic)}<div><b>${esc(sh.ok.t)}</b><small>${esc(sh.ok.d)}</small></div></div>
    <button class="wide" data-close>¡Gracias!</button></div>`, 'perm');
  const forOther = sh.other, today = nowParts().day;
  const who = forOther ? (sh.sid ? S.staff[sh.sid] : null) : S.me;
  const pool = forOther ? Object.values(S.staff).filter(p => p.active !== false && canGrant(p.id)) : [];
  const dias = [];
  if (who) { const hor = horP(who); for (let i = 0; i < 31; i++) { const d = addDays(today, i); if (worksOn(who, hor, d, S.cambios)) dias.push([d, i]); } }
  const dur = sh.medio === 'horas' ? 'h-' + (sh.hmode || 'media') : (sh.medio || '');
  // Otro día (calendario): cualquier fecha en que trabaje, hasta 6 meses adelante; quien da el permiso también puede registrar uno de hasta 31 días atrás
  const calMin = forOther ? addDays(today, -31) : today, calMax = addDays(today, 183);
  const okDia = d => !!who && !!d && d >= calMin && d <= calMax && worksOn(who, horP(who), d, S.cambios);
  const dSel = (sh.day && (dias.some(([d]) => d === sh.day) || okDia(sh.day))) ? sh.day : (dias[0] || [])[0];
  if (dSel && !dias.some(([d]) => d === dSel)) dias.unshift([dSel, Math.round((new Date(dSel + 'T12:00:00') - new Date(today + 'T12:00:00')) / 864e5)]);
  const hb = who && dSel ? horBase(who, dSel) : null, fijo = hb && !hb.flex;
  const tIn = (id, lbl, v) => `<div class="ptin"><label>${lbl}</label><input id="${id}" class="fin" type="time" value="${esc(v || '')}"></div>`;
  const tira = dias.map(([d, i]) => { const x = new Date(d + 'T12:00:00'); return `<button data-pday="${d}" class="${d === dSel ? 'on' : ''}"><small>${i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : i === -1 ? 'Ayer' : DIAS_C[x.getDay()]}</small><b>${x.getDate()}</b><small>${MESES[x.getMonth()]}</small></button>`; }).join('');
  const otro3 = { '': ['Día completo', 'No se presenta'], am: ['Mañana libre', 'Entra a mediodía'], pm: ['Tarde libre', 'Se va a mediodía'], 'h-entra': ['Llega más tarde'], 'h-sale': ['Se va antes'], 'h-media': ['Sale y regresa'] };
  const tiles = PERM_DUR.map(([k, ic, t, s]) => { if (forOther) { t = otro3[k][0]; s = otro3[k][1] || s; } return `<button data-pdur="${k}" class="${dur === k ? 'on' : ''}">${e3(ic)}<b>${t}</b><small>${s}</small></button>`; }).join('');
  const motTx = (sh.mot || '').trim();
  return sheetWrap(`<div class="phead">${e3('calendario', 'big')}<div><h4>${forOther ? 'Dar permiso' : 'Pedir permiso'}</h4><div class="sub">${forOther ? 'Queda aprobado y registrado al instante' : 'Le llega a tu jefe para aprobarlo'}</div></div></div>
  ${forOther ? `<label class="lbl">Persona</label><select id="p_sid" class="fin">${opt('', 'Elige a la persona', sh.sid || '')}${pool.map(p => opt(p.id, p.n + ' · ' + storeN(p.store), sh.sid)).join('')}</select>` : ''}
  ${who ? `<div class="pstep"><span>1</span>¿Qué día?</div>
  <input type="hidden" id="p_day" value="${esc(dSel || '')}">
  <div class="pdias"><label class="pcal" data-pcal>${e3('calendario')}<small>Otro día</small><input type="date" id="p_cal" min="${calMin}" max="${calMax}" value="${esc(dSel || '')}" aria-label="Elegir otro día"></label>${tira}</div>
  ${!tira ? '<div class="rsmall">No hay días de trabajo próximos: elige otro día en el calendario.</div>' : ''}
  <div class="pstep"><span>2</span>¿Cuánto tiempo?</div>
  <div class="pdur">${tiles}</div>
  ${dur === 'h-entra' ? `<div class="ptimes">${tIn('p_a', forOther ? 'Llega a las' : 'Llego a las', sh.hasta)}</div>` : dur === 'h-sale' ? `<div class="ptimes">${tIn('p_de', forOther ? 'Se va a las' : 'Me voy a las', sh.desde)}</div>` : dur === 'h-media' ? `<div class="ptimes">${tIn('p_de', forOther ? 'Sale a las' : 'Salgo a las', sh.desde)}${tIn('p_a', forOther ? 'Regresa a las' : 'Regreso a las', sh.hasta)}</div>` : ''}
  ${fijo ? permLinea(who, hb, dur, sh) : ''}
  <div class="pnota">${dur === 'am' ? 'Falta en la mañana y entra a trabajar a mediodía.' : dur === 'pm' ? 'Trabaja la mañana y se retira a mediodía.' : dur === 'h-entra' ? 'Solo marca su entrada al llegar. No cuenta como tardanza ni rompe la racha 🔥' : dur === 'h-sale' ? 'Marca su salida a esa hora, como un día normal.' : dur === 'h-media' ? 'Marca en la app cuando sale y cuando regresa.' : 'No se presenta ese día.'}</div>
  <div class="pstep"><span>3</span>¿Por qué?</div>
  <div class="pmots">${PERM_MOT.map(([ic, t]) => `<button data-pmot="${t}" class="${motTx === t ? 'on' : ''}">${e3(ic)}${t}</button>`).join('')}</div>
  <input id="p_mot" class="fin pmot" value="${esc(sh.mot || '')}" placeholder="O escríbelo tú: cita, trámite, familia…">` : ''}
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide pgo" data-psave ${S.busy || !who ? 'disabled' : ''}>${S.busy ? 'Enviando…' : forOther ? 'Guardar y aprobar' : `Enviar a mi jefe ${e3('avion')}`}</button><button class="wide ghost" data-close>Cancelar</button>`, 'perm');
}
function permConfeti() {
  const box = $('.sheet.perm'); if (!box) return;
  for (let k = 0; k < 18; k++) { const i = document.createElement('i'); i.className = 'bvconf'; i.textContent = ['🎉', '✨', '🌷', '💖'][k % 4]; i.style.left = Math.random() * 90 + '%'; i.style.animationDelay = Math.random() * .3 + 's'; box.appendChild(i); setTimeout(() => i.remove(), 1600); }
}
async function savePermiso() {
  const sh = S.sheet, sid = sh.other ? $('#p_sid').value : S.me.id, day = $('#p_day') && $('#p_day').value, mot = (($('#p_mot') || {}).value || '').trim();
  let desde = ($('#p_de') || {}).value || '', hasta = ($('#p_a') || {}).value || '';
  Object.assign(sh, { sid, day, mot, desde, hasta });
  if (!sid || !day) { sh.err = 'Elige el día del permiso'; return render(); }
  if (sh.medio === 'horas') {
    const hm = sh.hmode || 'media', hb0 = horBase(S.staff[sid], day);
    if (hm !== 'media' && (!hb0 || hb0.flex)) { sh.err = 'Esta persona no tiene horario fijo ese día: usa "Salir y regresar"'; return render(); }
    if (hm === 'entra') { if (!hasta) { sh.err = 'Escribe a qué hora llega'; return render(); } desde = hb0.ini; }
    if (hm === 'sale') { if (!desde) { sh.err = 'Escribe a qué hora se va'; return render(); } hasta = hb0.fin; }
    if (!desde || !hasta) { sh.err = 'Escribe a qué hora sale y a qué hora regresa'; return render(); }
    if (toMin(hasta) - toMin(desde) < 15) { sh.err = hm === 'entra' ? `Debe llegar después de su entrada (${desde})` : hm === 'sale' ? `Debe irse antes de su salida (${hasta})` : 'La hora de regreso debe ser después de la salida'; return render(); }
    const hb = horBase(S.staff[sid], day);
    if (hb && !hb.flex) {
      if (toMin(hasta) <= toMin(hb.ini) || toMin(desde) >= toMin(hb.fin)) { sh.err = `Ese horario queda fuera del turno (${hb.ini}–${hb.fin})`; return render(); }
      if (toMin(desde) <= toMin(hb.ini) && toMin(hasta) >= toMin(hb.fin)) { sh.err = 'Eso cubre todo el turno: elige "Día completo"'; return render(); }
    }
  }
  if (mot.length < 3) { sh.err = 'Escribe el motivo'; return render(); }
  const p = S.staff[sid]; S.busy = true; render();
  try {
    if (sh.other && !canGrant(sid)) { S.busy = false; sh.err = 'No puedes dar este permiso. Pídelo desde "Pedir permiso" para que lo apruebe tu jefe.'; return render(); }
    const auto = sh.other && canGrant(sid);
    const b = writeBatch(db), ref = doc(C('cambios'));
    b.set(ref, { tipo: 'permiso', sid, dept: p.dept, store: p.store, rest: day, work: null, medio: sh.medio || null, ...(sh.medio === 'horas' ? { desde, hasta } : {}), mot: '', estado: auto ? 'aprobado' : 'pendiente', by: S.me.id, at: serverTimestamp(), ...(auto ? { decidedBy: S.me.id } : {}) });
    motSet(b, ref, { sid, dept: p.dept, rest: day, mot });
    await b.commit();
    S.busy = false;
    if (auto) { S.sheet = null; render(); toast('Permiso registrado'); return; }
    const dk = sh.medio === 'horas' ? 'h-' + (sh.hmode || 'media') : (sh.medio || ''), pd = PERM_DUR.find(x => x[0] === dk) || PERM_DUR[0];
    const hrs = dk === 'h-entra' ? ` · llego a las ${hasta}` : dk === 'h-sale' ? ` · me voy a las ${desde}` : dk === 'h-media' ? ` · ${desde}–${hasta}` : '';
    S.sheet = { kind: 'permiso', ok: { ic: pd[1], t: pd[2], d: niceDate(day) + hrs } }; render(); permConfeti();
  } catch (e) { console.error(e); S.busy = false; sh.err = e.code || e.message; render(); }
}

/* ================== RENDER ================== */
function render() { guardarBorrador(); return conLentePrueba(renderApp); }
// Cambios de horario sin enviar: se guardan en el celular para no perderlos si la app se cierra o se recarga sola
// (13 dic 2026, Alan). Duran 14 días; en modo prueba no se tocan.
const bKey = () => S.me && !S.prueba ? 'rp_asig_v1_' + S.me.id : null;
function cargarBorrador() {
  try {
    const k = bKey(), x = k && JSON.parse(localStorage.getItem(k) || 'null');
    if (x && x.d && Date.now() - (x.t || 0) < 14 * 864e5) { S.asigDraft = x.d; S._asigLs = JSON.stringify(x.d); }
    else { S.asigDraft = {}; S._asigLs = '{}'; if (k) localStorage.removeItem(k); }
  } catch (e) { }
}
function guardarBorrador() {
  try {
    const k = bKey(); if (!k) return;
    const d = Object.fromEntries(Object.entries(S.asigDraft || {}).filter(([, v]) => v && Object.keys(v).length)), v = JSON.stringify(d);
    if (v === S._asigLs) return; S._asigLs = v;
    if (v === '{}') localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify({ t: Date.now(), d }));
  } catch (e) { }
}
function renderApp() {
  const root = $('#app');
  // La hoja de permiso se redibuja al tocar: conserva dónde estaba (tira de días y desplazamiento)
  const pk = $('.sheet.perm') ? [$('.sheet.perm').scrollTop, ($('.pdias') || {}).scrollLeft || 0] : null;
  if (pk) requestAnimationFrame(() => { const sp = $('.sheet.perm'); if (sp) { sp.scrollTop = pk[0]; if ($('.pdias')) $('.pdias').scrollLeft = S.sheet && S.sheet._pcalVer ? 0 : pk[1]; if (S.sheet) S.sheet._pcalVer = false; } });
  if (!(S.sheet && ['nota', 'vernota'].includes(S.sheet.kind))) pararMusica();
  else requestAnimationFrame(() => notaAlto($('#n_tx')));
  if (S.phase === 'boot' || S.phase === 'loading') { root.innerHTML = loadView(); return; }
  if (S.phase === 'error') { root.innerHTML = `<div class="body" style="padding:40px 20px;text-align:center"><img src="rosita.svg" style="width:80px"><p>${esc(S.err)}</p><button class="wide" onclick="location.reload()">Reintentar</button></div>`; return; }
  if (S.phase === 'setup') { root.innerHTML = viewSetup() + sheetHtml(); return; }
  // Primer ingreso: completar el perfil antes de todo lo demás
  if (S.phase === 'app' && S.me && needsOnb() && !(S.sheet && S.sheet.kind === 'onb')) S.sheet = { kind: 'onb', i: 0 };
  // El aviso de salida marcada por otra persona aparece en cuanto no haya otra ventana abierta
  // Bienvenida (una sola vez, después de completar el perfil)
  if (S.phase === 'app' && !S.sheet && S.me && !needsOnb() && needsBienv()) S.sheet = { kind: 'bienv', i: 0 };
  if (S.phase === 'app' && !S.sheet && S.me && salPend().length) S.sheet = { kind: 'salger' };
  if (S.phase === 'app' && !S.sheet && S.me && novPend()) S.sheet = { kind: 'novedad', id: novPend().id };
  if (S.phase === 'login') { root.innerHTML = viewLogin() + sheetHtml(); if (S.q) filterWho(); return; }
  if (comUnsub && !(S.sheet && S.sheet.kind === 'coms')) { comUnsub(); comUnsub = null; }
  const t = S.tab, gt = gestionTabs().length, bc = bellCount();
  const title = { inicio: '', marcar: 'Marcar', equipo: gt ? 'Gestión' : 'Mi tienda', perfil: 'Perfil' }[t];
  const pend = S.cambios.filter(c => c.estado === 'pendiente' && canDecide(c)).length + xPendCount();
  if (t === 'equipo') liveOn();
  const body = { inicio: viewInicio, marcar: viewMarcar, equipo: viewGestion, perfil: viewPerfil }[t]();
  // Conserva la posición de la pantalla en cada actualización (reacciones, datos en vivo, reloj); solo vuelve arriba al cambiar de pestaña
  const sc = $('.sbody') ? $('.sbody').scrollTop : 0, keep = S._keepScroll || S._lastTab === t; S._keepScroll = false; S._lastTab = t;
  root.innerHTML = pruebaBarra() + `<div class="topbar">${t === 'inicio' ? `<div class="wordmark"><span class="rlmark"></span><span>rosita</span></div>` : `<div class="ttl">${title}</div>`}<div class="sp"></div>${pend ? `<button class="tbi" data-tab="equipo">${ico('cal')}<i>${pend}</i></button>` : ''}<button class="tbi" data-bell title="Notificaciones">${ico('bell')}${bc ? `<i>${bc > 9 ? '9+' : bc}</i>` : ''}</button></div>
  <div class="body sbody${t === 'equipo' ? ' gest' : ''}">${body}</div>
  <nav class="bnav"><button data-tab="inicio" class="${t === 'inicio' ? 'on' : ''}">${ico('home')}</button><button data-tab="equipo" class="${t === 'equipo' ? 'on' : ''}">${ico('users')}${pend ? `<i>${pend}</i>` : ''}</button>
  ${isSup() ? `<button data-crear class="mark">${ico('plus')}</button>` : `<button data-tab="marcar" class="mark ${['trabajando', 'extra'].includes(myState()) ? 'working' : ''}">${ico(myState() === 'fuera' ? 'in' : myState() === 'salio' ? 'check' : 'clock')}</button>`}
  <button data-tab="perfil" class="pfnav ${t === 'perfil' ? 'on' : ''}">${av(S.me)}</button></nav>` + sheetHtml();
  root.classList.toggle('prueba', !!S.prueba);
  root.classList.toggle('gwide', t === 'equipo' && gt > 0); root.classList.toggle('wplan', t === 'equipo' && S.sub === 'planilla');
  if (keep && $('.sbody')) $('.sbody').scrollTop = sc;
  if (!S.sheet) observeSeen();
  vidWatch(); vidAuto();
  appBadge();
}

/* ================== VISITAS DE GERENCIA (tiendas de centro comercial) ==================
   Los jefes de área (Ventas, Mercadeo, Operaciones, Contabilidad), Sistemas y el auxiliar contable registran su llegada a una tienda con el código de visita
   que muestra el personal de esa tienda: un QR y 6 números que cambian cada minuto.
   visitaCod/{tienda} = { c, at, por, p?, pat? }  (código actual y el anterior; solo lo leen las de la tienda)
   visitas/{id} = { sid, store, day, hmIn, in, cod, via: 'qr'|'codigo', gps, hmOut?, out?, outVia? } */
const VIS_SEG = 60;
// Quién visita: jefes de área, Sistemas y la gente de Contabilidad (auxiliar contable). Gerencia y fundadores solo ven dónde están
const visPorPuesto = p => ['jefe', 'sistemas'].includes(p.role) || (p.role === 'apoyo' && p.dept === 'contabilidad');
// ...y quien Gerencia autoriza a mano en Gestión → Visitas → Quién registra (meta/visitantes)
const visAutorizado = p => ((S.visAcc || {}).sids || []).includes(p.id);
const esVisitante = (p = S.me) => !!p && (visPorPuesto(p) || visAutorizado(p));
const canVisitar = () => esVisitante();
const canVerVisitas = () => canVisitar() || ['admin', 'fundador'].includes(role()); // igual que la regla de visitas (la administradora de planilla no las ve)
const tiendasVis = () => Object.values(S.stores).filter(s => s.mall).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
// Lugares sin nadie que dé el código (p. ej. bodega central): la visita se registra solo con la ubicación del celular
const lugaresQr = () => Object.values(S.stores).filter(s => s.visQr).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
const lugaresVis = () => [...tiendasVis(), ...lugaresQr().filter(s => !s.mall)];
// Nombre del lugar de una visita: la tienda, o lo que escribió quien visita si fue en otro lugar (evento, capacitación…)
const visLugar = v => v.via === 'otro' ? (v.lugar || 'Otro lugar') : storeN(v.store);
const mapaUrl = g => g && g.ok ? `https://maps.google.com/?q=${g.lat},${g.lng}` : '';
const muestraCodigo = () => !!S.me && ['asesora', 'encargada', 'apoyo'].includes(role()) && !esVisitante() && !!(S.stores[S.me.store] || {}).mall;
const visAbierta = () => (S.visitas || []).find(v => v.sid === S.me.id && !v.out && v.day === nowParts().day);
const visMin = v => Math.max(0, Math.round(((v.out ? tsMs(v.out) : Date.now()) - tsMs(v.in)) / 60000));
const nuevoCod = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 1e6).padStart(6, '0'); };
// El primer número del código dice de qué tienda es: así quien visita no tiene que elegirla
const visDig = st => String((tiendasVis().findIndex(s => s.id === st) + 1) % 10);
const codTx = c => `${c.slice(0, 3)} ${c.slice(3)}`;
const visUrl = (st, c) => `${location.origin}${location.pathname}?${EMU ? 'emu=1&' : ''}v=${st}.${c}`;

// Inicio de quien visita: dónde está ahora o el botón para registrar su llegada
function visitaCard() {
  if (!canVisitar() || !lugaresVis().length) return '';
  const a = visAbierta(), hoy = (S.visitas || []).filter(v => v.sid === S.me.id && v.day === nowParts().day && v.out);
  const hist = hoy.length ? `<small>Hoy: ${hoy.map(v => `${esc(visLugar(v))} ${v.hmIn}–${v.hmOut}`).join(' · ')}</small>` : '';
  if (a) return `<div class="vcard on"><span>📍</span><div><b>${a.via === 'otro' ? '' : 'De visita en '}${esc(visLugar(a))}</b><small>Llegaste a las ${a.hmIn} · llevas ${hmin(visMin(a))}${a.via === 'otro' ? '' : '<br>Al irte, escanea el QR o escribe el código otra vez.'}</small>${hist}
    <div class="vbtns"><button class="pbtn" data-visout ${S.busy ? 'disabled' : ''}>Marcar salida</button><button class="pbtn g" data-visnew>Pasar a otro lugar</button></div></div></div>`;
  return `<div class="vline"><span>🏬</span><div><b>¿Visitas una tienda?</b>${hist || '<small>Escanea el QR al llegar</small>'}</div><button class="pbtn" data-visnew>Registrar llegada</button></div>`;
}
// Inicio del personal de una tienda de centro comercial: mostrar el código
function codigoCard() {
  if (!muestraCodigo()) return '';
  return `<div class="vline cod"><span>🔐</span><div><b>Código de visita</b><small>Para jefes que llegan a la tienda</small></div><button class="pbtn" data-viscod>Mostrar</button></div>`;
}

/* ----- Personal de la tienda: muestra el QR y el código, que cambian cada minuto ----- */
let VC = { t: null, un: null };
function visCodStop() { clearInterval(VC.t); VC.t = null; if (VC.un) { VC.un(); VC.un = null; } }
async function visCodNuevo() {
  const sh = S.sheet; if (!sh || sh.kind !== 'viscod') return;
  const c = visDig(S.me.store) + nuevoCod().slice(1), prev = sh.c;
  sh.c = c; sh.exp = Date.now() + VIS_SEG * 1000; sh.err = null; render();
  try { await setDoc(D('visitaCod', S.me.store), { c, at: serverTimestamp(), por: S.me.id, ...(prev ? { p: prev, pat: serverTimestamp() } : {}) }); }
  catch (e) { console.error(e); if (S.sheet === sh) { sh.err = 'No se pudo activar el código. Revisa tu internet.'; render(); } }
}
function visCodAbrir() {
  visCodStop();
  S.sheet = { kind: 'viscod', store: S.me.store }; visCodNuevo();
  VC.un = onSnapshot(D('visitaCod', S.me.store), s => {
    const sh = S.sheet, d = s.exists() ? s.data() : null;
    if (!sh || sh.kind !== 'viscod' || !d || !d.ok) return;
    if (!sh.ok || sh.ok.at !== tsMs(d.ok.at)) { sh.ok = { sid: d.ok.sid, at: tsMs(d.ok.at), hm: d.ok.hm, sal: !!d.ok.sal }; render(); if (navigator.vibrate) try { navigator.vibrate([30, 60, 30]); } catch (e) { } }
  }, () => { });
  VC.t = setInterval(() => {
    const sh = S.sheet; if (!sh || sh.kind !== 'viscod') return visCodStop();
    const left = Math.max(0, Math.ceil((sh.exp - Date.now()) / 1000));
    const n = $('#vc_left'), b = $('#vc_bar'); if (n) n.textContent = left; if (b) b.style.width = (left / VIS_SEG * 100) + '%';
    if (left <= 0) visCodNuevo();
  }, 1000);
}
function visCodSheet(sh) {
  let qr = '';
  if (sh.c) { const q = qrcode(0, 'M'); q.addData(visUrl(sh.store, sh.c)); q.make(); qr = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); }
  const left = sh.exp ? Math.max(0, Math.ceil((sh.exp - Date.now()) / 1000)) : VIS_SEG, ok = sh.ok && dirP(sh.ok.sid);
  return sheetWrap(`<div class="chead"><b>🔐 Código de visita</b><button class="cx" data-close>✕</button></div>
    <div class="vcod">
      <div class="vst">${esc(storeN(sh.store))}</div>
      ${ok ? `<div class="vok">✅ <b>${esc(first(ok.n || ''))}</b> registró su ${sh.ok.sal ? 'salida' : 'llegada'}${sh.ok.hm ? ` a las ${sh.ok.hm}` : ''}</div>` : ''}
      <div class="vqr">${qr || '<div class="vqr0">…</div>'}</div>
      <div class="vnum">${sh.c ? codTx(sh.c) : '··· ···'}</div>
      <div class="vleft"><div class="vbar"><i id="vc_bar" style="width:${left / VIS_SEG * 100}%"></i></div><small>Cambia en <b id="vc_left">${left}</b> s</small></div>
      ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}
      <p class="rsmall">Quien te visita escanea el QR con su app de Rosita o escribe los 6 números. Una foto del código no sirve: cambia cada minuto.</p>
    </div>`, 'vsheet');
}

/* ----- Quien visita: escanear el QR o escribir el código ----- */
function visNuevaSheet(sh) {
  const a = visAbierta();
  if (sh.otro) return sheetWrap(`<div class="chead"><b>📍 Evento u otro lugar</b><button class="cx" data-close>✕</button></div>
    <p class="rsmall" style="margin:0 0 10px">Escribe dónde estás. Se guarda tu ubicación y la hora para que Gerencia sepa dónde estás.</p>
    <input id="vis_lugar" class="fin" maxlength="60" placeholder="Ej.: Capacitación en Xela" value="${esc(sh.lugar || '')}">
    ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}
    <button class="wide" data-visotrook ${S.busy ? 'disabled' : ''}>${S.busy ? 'Registrando…' : '📍 Registrar con mi ubicación'}</button>
    <button class="vlink" data-visotrox>← Volver al código</button>`, 'vsheet');
  return sheetWrap(`<div class="chead"><b>Registrar mi llegada</b><button class="cx" data-close>✕</button></div>
    ${a ? `<div class="vaviso">Al registrar otro lugar se marca tu salida de <b>${esc(visLugar(a))}</b>.</div>` : ''}
    <button class="vscanbig" data-visscan ${S.busy ? 'disabled' : ''}><span>📷</span><b>Escanear el QR</b><small>Del celular de la tienda o el que está pegado en la pared</small></button>
    <div class="vor"><span>o escribe el código</span></div>
    <input id="vis_cod" class="fin vin" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="000 000" value="${esc(sh.cod ? codTx(sh.cod.padEnd(6, ' ')).trim() : '')}" ${S.busy ? 'disabled' : ''}>
    <div class="vestado ${sh.err ? 'err' : ''}">${S.busy ? '⏳ Registrando tu llegada…' : sh.err ? esc(sh.err) : 'Se registra solo al escribir los 6 números'}</div>
    <button class="vlink" data-visotro>📍 ¿Estás en un evento o capacitación?</button>`, 'vsheet');
}
function visScanSheet(sh) {
  return `<div class="sheet-bg"><div class="sheet vscan"><div class="chead"><b>📷 Escanea el QR</b><button class="cx" data-visscanx>✕</button></div>
    <div class="vcam"><video id="vis_video" playsinline muted autoplay></video><div class="vframe"></div></div>
    <p class="rsmall" style="text-align:center">${esc(sh.msg || 'Apunta la cámara al QR que muestra el celular de la tienda.')}</p>
    <button class="wide ghost" data-visscanx>Escribir el código</button></div></div>`;
}
let VS = { stream: null, t: null, det: null };
function visScanStop() { clearInterval(VS.t); VS.t = null; if (VS.stream) { VS.stream.getTracks().forEach(t => t.stop()); VS.stream = null; } }
let jsqrP = null;
const loadJsQR = () => window.jsQR ? Promise.resolve(window.jsQR) : (jsqrP = jsqrP || new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'jsqr/jsQR.js'; sc.onload = () => res(window.jsQR); sc.onerror = rej; document.head.appendChild(sc); }));
async function visScan() {
  visScanStop();
  S.sheet = { kind: 'visscan', back: S.sheet }; render();
  try { VS.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch (e) { console.error(e); const b = (S.sheet || {}).back || { kind: 'visnueva' }; S.sheet = { ...b, err: 'No se pudo abrir la cámara. Escribe el código.' }; render(); return; }
  VS.det = null;
  try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) VS.det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { }
  const jsQR = VS.det ? null : await loadJsQR().catch(() => null);
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  let ocupado = false;
  VS.t = setInterval(async () => {
    if (!S.sheet || S.sheet.kind !== 'visscan') return visScanStop();
    const v = $('#vis_video'); if (!v) return;
    if (v.srcObject !== VS.stream) { v.srcObject = VS.stream; v.play().catch(() => { }); }
    if (ocupado || v.readyState < 2 || !v.videoWidth) return;
    ocupado = true;
    try {
      let txt = null;
      if (VS.det) { const r = await VS.det.detect(v); txt = r[0] && r[0].rawValue; }
      else if (jsQR) { const w = Math.min(640, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth); cv.width = w; cv.height = h; cx.drawImage(v, 0, 0, w, h); const r = jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); txt = r && r.data; }
      const m = txt && /[?&]v=([a-z0-9_-]+)\.(\d{6}|f[a-z0-9]{10})/.exec(txt);
      if (txt && !m) { S.sheet.msg = 'Ese QR no es un código de visita de Rosita.'; const p = document.querySelector('.vscan .rsmall'); if (p) p.textContent = S.sheet.msg; }
      if (m) { visScanStop(); if (navigator.vibrate) try { navigator.vibrate(40); } catch (e) { } const deSal = S.sheet.back && S.sheet.back.kind === 'vissal'; S.sheet = deSal ? S.sheet.back : { kind: 'visnueva', store: m[1], cod: m[2] }; render(); await (deSal ? visSalidaCod(m[1], m[2], 'qr') : visRegistrar(m[1], m[2], 'qr')); }
    } catch (e) { console.error(e); }
    ocupado = false;
  }, 250);
}
async function visRegistrar(store, cod, via, op = {}) {
  if (S.busy) return;
  // Si ya está de visita en esa tienda, el código que escanea o escribe es el de su salida
  if (visAbierta() && visAbierta().store === store) return visSalidaCod(store, cod, via);
  const sh = S.sheet && S.sheet.kind === 'visnueva' ? S.sheet : (S.sheet = { kind: 'visnueva', store, cod });
  const fijo = /^f[a-z0-9]{10}$/.test(cod || '');
  if (!S.stores[store] || !(fijo ? S.stores[store].visQr : S.stores[store].mall)) { sh.err = 'Elige la tienda'; render(); return; }
  if (!fijo && !/^\d{6}$/.test(cod || '')) { sh.err = 'El código tiene 6 números'; render(); return; }
  if (fijo) via = 'qrfijo';
  S.busy = true; sh.err = null; render();
  const np = nowParts(), st = S.stores[store], a = visAbierta();
  const g = op.g || await geo(); let gps = { ok: g.ok };
  if (g.ok) { gps = { ok: true, lat: g.lat, lng: g.lng, acc: g.acc }; if (st.lat) { gps.dist = dist(g, st); gps.inside = gps.dist <= (st.radius || 150) + Math.min(g.acc || 0, 100); } }
  try {
    const b = writeBatch(db), ref = doc(C('visitas'));
    if (a && a.store !== store) b.update(D('visitas', a.id), { out: serverTimestamp(), hmOut: np.hm, outVia: 'otra' });
    b.set(ref, { sid: S.me.id, store, day: np.day, hmIn: np.hm, in: serverTimestamp(), cod, via, gps });
    if (!fijo) b.update(D('visitaCod', store), { ok: { sid: S.me.id, c: cod, at: serverTimestamp(), hm: np.hm } });
    await b.commit();
    S.busy = false; S.sheet = null; S.tab = 'inicio'; render();
    toast(`📍 Llegada a ${st.n} registrada ${np.hm}${gps.inside === false ? ' · fuera de la tienda según el GPS' : ''}`);
    return 'ok';
  } catch (e) {
    console.error(e); S.busy = false;
    if (op.quieto && e && e.code === 'permission-denied') return 'codigo';
    sh.err = e && e.code === 'permission-denied' ? 'Código vencido o incorrecto. Pide que te muestren el código de ahora.' : 'No se pudo registrar. Revisa tu internet.';
    render();
    // Firestore deshace la visita que mostró por adelantado: se vuelve a dibujar ya sin ella
    setTimeout(() => { if (S.sheet === sh) render(); }, 800);
  }
}
// Solo el código: la tienda sale del primer número; si no cuadra (p. ej. cambió la lista de tiendas), prueba la más cercana y luego las demás
async function visCodigoSolo(cod) {
  if (S.busy) return;
  const sh = S.sheet && S.sheet.kind === 'visnueva' ? S.sheet : (S.sheet = { kind: 'visnueva' });
  sh.cod = cod; if (!/^\d{6}$/.test(cod)) return;
  const a = visAbierta();
  if (a && a.via !== 'otro' && visDig(a.store) === cod[0] && (S.stores[a.store] || {}).mall) { S.sheet = { kind: 'vissal', cod }; return visSalidaCod(a.store, cod, 'codigo'); }
  S.busy = true; sh.err = null; render();
  const g = await geo(), ts = tiendasVis(), cerca = s => g.ok && s.lat ? dist(g, s) : 1e9;
  const orden = [...ts].sort((x, y) => ((visDig(y.id) === cod[0]) - (visDig(x.id) === cod[0])) || (cerca(x) - cerca(y)));
  S.busy = false;
  for (const st of orden) { const r = await visRegistrar(st.id, cod, 'codigo', { g, quieto: true }); if (r !== 'codigo') return; }
  sh.err = 'Código vencido o incorrecto. Pide que te muestren el código de ahora.'; S.busy = false; render();
  setTimeout(() => { if (S.sheet === sh) render(); }, 800);
}
async function visOtro() {
  if (S.busy) return;
  const sh = S.sheet, lugar = (($('#vis_lugar') || {}).value || '').trim().slice(0, 60); sh.lugar = lugar;
  if (lugar.length < 3) { sh.err = 'Escribe dónde estás (por ejemplo: Capacitación en Xela)'; render(); return; }
  S.busy = true; sh.err = null; render();
  const np = nowParts(), a = visAbierta(), g = await geo();
  const gps = g.ok ? { ok: true, lat: g.lat, lng: g.lng, acc: g.acc } : { ok: false };
  try {
    const b = writeBatch(db);
    if (a) b.update(D('visitas', a.id), { out: serverTimestamp(), hmOut: np.hm, outVia: 'otra' });
    b.set(doc(C('visitas')), { sid: S.me.id, store: 'otro', lugar, day: np.day, hmIn: np.hm, in: serverTimestamp(), via: 'otro', gps });
    await b.commit();
    S.busy = false; S.sheet = null; S.tab = 'inicio'; render(); toast(`📍 ${lugar} · llegada ${np.hm}${g.ok ? '' : ' · sin ubicación'}`);
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo registrar. Revisa tu internet.'; render(); setTimeout(() => { if (S.sheet === sh) render(); }, 800); }
}
/* ----- QR fijo impreso (bodega…): la llave vive en visitaFija/{lugar} y solo la lee Gerencia ----- */
const nuevaLlave = () => { const a = new Uint32Array(3); crypto.getRandomValues(a); return 'f' + [...a].map(x => x.toString(36).padStart(7, '0')).join('').slice(0, 10); };
async function visFijoAbrir(id, cambiar) {
  const back = S.sheet; S.sheet = { kind: 'visfijo', id, back }; render();
  try {
    let k = null; if (!cambiar) { const d = await getDoc(D('visitaFija', id)); k = d.exists() ? d.data().k : null; }
    if (!k) { k = nuevaLlave(); await setDoc(D('visitaFija', id), { k, por: S.me.id, en: serverTimestamp() }); }
    if (S.sheet && S.sheet.kind === 'visfijo') { S.sheet.k = k; render(); }
  } catch (e) { console.error(e); if (S.sheet && S.sheet.kind === 'visfijo') { S.sheet.err = 'No se pudo preparar el QR. Revisa tu internet.'; render(); } }
}
function visFijoSheet(sh) {
  let qr = ''; if (sh.k) { const q = qrcode(0, 'M'); q.addData(visUrl(sh.id, sh.k)); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); }
  return sheetWrap(`<div class="chead"><b>🖨️ QR de visitas</b><button class="cx" data-visfijox>✕</button></div>
    <div class="vcod" id="vis_print"><div class="vst">${esc(storeN(sh.id))}</div><div class="vqr">${qr || '<div class="vqr0">…</div>'}</div>
    <p style="font-weight:700;margin:4px 0">Registro de visitas · Rosita Talento</p><p class="rsmall">Escanéalo desde la app de Rosita: Inicio → Registrar mi llegada → Escanear el QR.</p></div>
    ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}
    <button class="wide" data-visprint ${sh.k ? '' : 'disabled'}>🖨️ Imprimir</button>
    <button class="wide ghost" data-visfijonuevo>Cambiar el QR (el impreso deja de servir)</button>`, 'vsheet');
}
function visPrint() {
  const el = $('#vis_print'); if (!el) return;
  const w = window.open('', '_blank'); if (!w) { toast('Permite las ventanas emergentes para imprimir'); return; }
  w.document.write(`<!doctype html><meta charset="utf-8"><title>QR de visitas</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:40px}.vqr svg{width:340px;height:340px}.vst{font-size:28px;font-weight:800;letter-spacing:1px}</style>${el.innerHTML}<script>setTimeout(()=>print(),300)<\/script>`);
  w.document.close();
}
function visSalSheet(sh) {
  const a = visAbierta(); if (!a) return sheetWrap(`<div class="chead"><b>Salida</b><button class="cx" data-close>✕</button></div><div class="note">Ya no tienes una visita abierta.</div>`);
  const st = S.stores[a.store] || {}, fijo = a.via === 'qrfijo' || (st.visQr && !st.mall);
  return sheetWrap(`<div class="chead"><b>🚪 Salida de ${esc(visLugar(a))}</b><button class="cx" data-close>✕</button></div>
    <div class="note" style="margin:0 0 10px">Llegaste a las <b>${a.hmIn}</b> · llevas ${hmin(visMin(a))}.</div>
    ${a.via === 'otro' ? `<button class="wide" data-visalgps ${S.busy ? 'disabled' : ''}>📍 Registrar mi salida con mi ubicación</button>`
    : `<button class="vscanbig" data-visscan><span>📷</span><b>Escanear el QR</b><small>${fijo ? 'El que está pegado en la pared' : 'Del celular de la tienda'}</small></button>
    ${fijo ? '<p class="rsmall" style="text-align:center;margin-top:10px">Escanea el QR pegado en la pared.</p>' : `<div class="vor"><span>o escribe el código</span></div>
    <input id="vis_cod" class="fin vin" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="000 000" value="${esc(sh.cod || '')}">
    <div class="vestado">Se registra solo al escribir los 6 números</div>`}`}
    ${S.busy ? '<p class="rsmall" style="text-align:center;font-weight:700">Registrando tu salida…</p>' : ''}
    ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}`, 'vsheet');
}
async function visSalidaCod(store, cod, via) {
  const a = visAbierta(); if (!a || S.busy) return;
  const sh = S.sheet && S.sheet.kind === 'vissal' ? S.sheet : (S.sheet = { kind: 'vissal' });
  if (a.via === 'otro') return visSalidaGps();
  if (store !== a.store) { sh.err = `Ese código es de ${storeN(store)}. Escanea el de ${visLugar(a)}.`; render(); return; }
  const fijo = /^f[a-z0-9]{10}$/.test(cod || '');
  if (!fijo && !/^\d{6}$/.test(cod || '')) { sh.err = 'El código tiene 6 números'; render(); return; }
  S.busy = true; sh.err = null; render();
  const np = nowParts(), st = S.stores[store] || {}, g = await geo();
  const gps = g.ok ? { ok: true, lat: g.lat, lng: g.lng, acc: g.acc, ...(st.lat ? { dist: dist(g, st) } : {}) } : { ok: false };
  try {
    const b = writeBatch(db);
    b.update(D('visitas', a.id), { out: serverTimestamp(), hmOut: np.hm, outVia: fijo ? 'qrfijo' : via, codOut: cod, gpsOut: gps });
    if (!fijo) b.update(D('visitaCod', store), { ok: { sid: S.me.id, c: cod, at: serverTimestamp(), hm: np.hm, sal: true } });
    await b.commit();
    S.busy = false; S.sheet = null; S.tab = 'inicio'; render();
    toast(`🚪 Salida de ${visLugar(a)} ${np.hm} · ${hmin(visMin({ ...a, out: Date.now() }))} de visita`);
  } catch (e) {
    console.error(e); S.busy = false;
    sh.err = e && e.code === 'permission-denied' ? 'Código vencido o incorrecto. Pide que te muestren el código de ahora.' : 'No se pudo registrar. Revisa tu internet.';
    render(); setTimeout(() => { if (S.sheet === sh) render(); }, 800);
  }
}
async function visSalidaGps() {
  const a = visAbierta(); if (!a || S.busy) return;
  const sh = S.sheet && S.sheet.kind === 'vissal' ? S.sheet : (S.sheet = { kind: 'vissal' });
  S.busy = true; sh.err = null; render();
  const np = nowParts(), g = await geo(), gps = g.ok ? { ok: true, lat: g.lat, lng: g.lng, acc: g.acc } : { ok: false };
  try { await updateDoc(D('visitas', a.id), { out: serverTimestamp(), hmOut: np.hm, outVia: 'gps', gpsOut: gps }); S.busy = false; S.sheet = null; render(); toast(`🚪 Salida de ${visLugar(a)} ${np.hm}${g.ok ? '' : ' · sin ubicación'}`); }
  catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo registrar. Revisa tu internet.'; render(); }
}
async function visSalida(via = 'jornada') {
  const a = visAbierta(); if (!a || S.busy) return;
  S.busy = true; render();
  const np = nowParts();
  try { await updateDoc(D('visitas', a.id), { out: serverTimestamp(), hmOut: np.hm, outVia: via }); if (via === 'manual') toast(`Salida de ${visLugar(a)} ${np.hm} · ${hmin(visMin({ ...a, out: Date.now() }))} de visita`); }
  catch (e) { console.error(e); if (via === 'manual') toast('No se pudo marcar la salida. Revisa tu internet.'); }
  S.busy = false; render();
}
// QR leído con la cámara normal del celular: abre la app con ?v=tienda.código
function visDeep(v, n = 0) {
  // Espera a tener sus visitas de hoy: si ya está en esa tienda, el QR es el de su salida
  if (canVisitar() && !S.visOk && n < 20) { setTimeout(() => visDeep(v, n + 1), 300); return; }
  const m = /^([a-z0-9_-]+)\.(\d{6}|f[a-z0-9]{10})$/.exec(v || ''); if (!m) return;
  if (!canVisitar()) { toast('Ese código es para los jefes de área, Sistemas y Contabilidad'); return; }
  S.sheet = { kind: 'visnueva', store: m[1], cod: m[2] }; render(); visRegistrar(m[1], m[2], 'qr');
}

/* ----- Gestión → Visitas ----- */
// Cómo entró y cómo salió: lo que Gerencia necesita ver de un vistazo
const visEnt = v => v.via === 'qr' ? 'QR' : v.via === 'qrfijo' ? 'QR impreso' : v.via === 'otro' ? 'ubicación' : 'código';
const visSalTx = v => !v.out ? '' : ['otra', 'jornada', 'manual'].includes(v.outVia) ? '' : ({ qr: 'QR', qrfijo: 'QR impreso', codigo: 'código', gps: 'ubicación' }[v.outVia] || 'código');
const visSinCod = v => !!v.out && ['otra', 'jornada', 'manual'].includes(v.outVia);
const nomCorto = n => (n || '?').split(' ').filter(Boolean).slice(0, 2).join(' ');
function visRow(v, day) {
  const p = dirP(v.sid) || {}, vivo = !v.out && v.day === day, mapa = v.via === 'otro' && mapaUrl(v.gps);
  const tags = [`<i>Entró con ${visEnt(v)}</i>`];
  if (v.out) tags.push(visSinCod(v) ? `<i class="w">Salió sin código${v.outVia === 'jornada' ? ' · fin de jornada' : v.outVia === 'otra' ? ' · pasó a otro lugar' : ''}</i>` : `<i>Salió con ${visSalTx(v)}</i>`);
  else if (!vivo) tags.push('<i class="w">No marcó salida</i>');
  if (v.gps && v.gps.inside === false) tags.push('<i class="a">GPS fuera de la tienda</i>');
  if (mapa) tags.push(`<a href="${mapa}" target="_blank" rel="noopener">📍 Ver en el mapa</a>`);
  return `<div class="vzrow">${av(p)}<div class="vzm"><b>${esc(nomCorto(p.n))}${v.via === 'otro' ? ` <span class="vzl">· ${esc(visLugar(v))}</span>` : ''}</b>
    <div class="vzt">${v.hmIn} → ${v.hmOut || (vivo ? 'ahora' : '—')}<span class="vzd ${vivo ? 'on' : ''}">${v.out || vivo ? hmin(visMin(v)) : '—'}</span></div><div class="vztags">${tags.join('')}</div></div></div>`;
}
function viewVisitas() {
  const hoy = nowParts().day, all = (S.visitas || []).slice().sort((a, b) => tsMs(a.in) - tsMs(b.in));
  const dias = [...new Set([hoy, ...all.map(v => v.day)])].sort().reverse().slice(0, 8);
  const day = dias.includes(S.visDia) ? S.visDia : hoy, vs = all.filter(v => v.day === day);
  const ahora = day === hoy ? vs.filter(v => !v.out) : [];
  const tiendas = lugaresVis(), conVis = tiendas.filter(s => vs.some(v => v.store === s.id)), sinVis = tiendas.filter(s => !conVis.includes(s));
  const otros = vs.filter(v => v.via === 'otro'), sinCod = vs.filter(visSinCod).length;
  const diaTx = d => d === hoy ? 'Hoy' : d === addDays(hoy, -1) ? 'Ayer' : niceDate(d);
  let h = `<div class="vzdias">${dias.map(d => `<button data-visdia="${d}" class="${d === day ? 'on' : ''}">${diaTx(d)}</button>`).join('')}</div>`;
  h += `<div class="kpis2">${day === hoy ? `<div class="${ahora.length ? 'g' : ''}"><b>${ahora.length}</b><span>de visita ahora</span></div>` : ''}<div><b>${vs.length}</b><span>${vs.length === 1 ? 'visita' : 'visitas'}</span></div><div><b>${conVis.length}/${tiendas.length}</b><span>lugares visitados</span></div>${sinCod ? `<div class="w"><b>${sinCod}</b><span>salida sin código</span></div>` : ''}</div>`;
  if (ahora.length) h += `<div class="h3">De visita ahora</div>${ahora.map(v => { const p = dirP(v.sid) || {}; return `<div class="vzlive">${av(p)}<div class="vzm"><b>${esc(nomCorto(p.n))}</b><small>📍 ${esc(visLugar(v))} · desde ${v.hmIn}</small></div><span class="vzd on">${hmin(visMin(v))}</span></div>`; }).join('')}`;
  for (const s of conVis) {
    const x = vs.filter(v => v.store === s.id);
    h += `<div class="vzcard"><div class="vzh"><div class="hic">${ico('store')}</div><b>${esc(s.n)}</b><span class="st g">${x.length} ${x.length === 1 ? 'visita' : 'visitas'}</span></div>${x.map(v => visRow(v, hoy)).join('')}</div>`;
  }
  if (otros.length) h += `<div class="vzcard"><div class="vzh"><div class="hic">📍</div><b>Eventos y otros lugares</b><span class="st b">${otros.length}</span></div>${otros.map(v => visRow(v, hoy)).join('')}</div>`;
  if (!vs.length) h += `<div class="vzempty"><div>🏬</div><b>${day === hoy ? 'Todavía no hay visitas hoy' : 'No hubo visitas ese día'}</b><small>Cuando alguien registre su llegada a una tienda, aparece aquí.</small></div>`;
  if (sinVis.length && vs.length) h += `<div class="vzsin"><b>Sin visitas${day === hoy ? ' hoy' : ''}:</b> ${sinVis.map(s => esc(s.n)).join(' · ')}</div>`;
  h += `<p class="rsmall vzpie">Registran visitas los jefes de área, Sistemas, Contabilidad y quien Gerencia autorice, con el QR o el código que muestra el personal de la tienda (cambia cada minuto). En la bodega usan el QR impreso.</p>`;
  if (isAdmin()) h += `<button class="wide ghost" data-visacc>👥 Quién registra visitas</button>`;
  return h;
}

// Gerencia elige a mano quién más registra visitas (además de jefes, Sistemas y Contabilidad)
const visCandidatos = () => Object.values(S.staff).filter(p => p.active !== false && !['admin', 'fundador'].includes(p.role) && !(PUESTOS[p.pto] || {}).noMarca && !['asesora', 'encargada'].includes(p.role)).sort((a, b) => a.n.localeCompare(b.n));
function visAccSheet(sh) {
  const sel = new Set(sh.sids), gente = visCandidatos(), fijos = gente.filter(visPorPuesto), otros = gente.filter(p => !visPorPuesto(p));
  const fila = (p, on, fijo) => `<label class="urow vaccr">${av(dirP(p.id))}<div style="flex:1;min-width:0"><b>${esc(p.n)}</b><small>${esc(p.puesto || (ROLES[p.role] || {}).l || '')}${fijo ? ' · por su puesto' : ''}</small></div><input type="checkbox" data-visaccp="${p.id}" ${on ? 'checked' : ''} ${fijo ? 'disabled' : ''}></label>`;
  return sheetWrap(`<h4>👥 Quién registra visitas</h4><div class="sub">Los jefes de área, Sistemas y Contabilidad ya registran por su puesto. Activa aquí a alguien más de oficina que también visite tiendas.</div>
  <div class="placc">${otros.map(p => fila(p, sel.has(p.id), false)).join('') || '<div class="note">No hay más personal de oficina.</div>'}</div>
  ${fijos.length ? `<div class="h3">Ya registran por su puesto</div><div class="placc">${fijos.map(p => fila(p, true, true)).join('')}</div>` : ''}
  ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-visaccsave ${S.busy ? 'disabled' : ''}>Guardar</button><button class="wide ghost" data-close>Cancelar</button>`);
}
async function visAccGuardar() {
  const sh = S.sheet, sids = [...document.querySelectorAll('[data-visaccp]:not([disabled])')].filter(x => x.checked).map(x => x.dataset.visaccp).slice(0, 20);
  S.busy = true; render();
  try { await setDoc(D('meta', 'visitantes'), { sids, por: S.me.id, en: serverTimestamp() }); S.busy = false; S.sheet = null; render(); toast('Listo: quién registra visitas'); }
  catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || !S.me) return;
  const d = t.dataset;
  if (d.viscod !== undefined) return visCodAbrir();
  if (d.visnew !== undefined) { S.sheet = { kind: 'visnueva' }; render(); return; }
  if (d.visst) { S.sheet.store = d.visst; S.sheet.cod = ($('#vis_cod') || {}).value || ''; S.sheet.err = null; render(); return; }
  if (d.visscan !== undefined) return visScan();
  if (d.visscanx !== undefined) { visScanStop(); S.sheet = (S.sheet && S.sheet.back) || { kind: 'visnueva' }; render(); return; }
  if (d.viscodok !== undefined) { const c = (($('#vis_cod') || {}).value || '').replace(/\D/g, ''); S.sheet.cod = c; return visRegistrar(S.sheet.store, c, 'codigo'); }
  if (d.visdia) { S.visDia = d.visdia; render(); return; }
  if (d.visacc !== undefined) { S.sheet = { kind: 'visacc', sids: [...((S.visAcc || {}).sids || [])] }; render(); return; }
  if (d.visaccsave !== undefined) return visAccGuardar();
  if (d.visotrox !== undefined) { S.sheet.otro = false; S.sheet.err = null; render(); return; }
  if (d.visout !== undefined) { S.sheet = { kind: 'vissal' }; render(); return; }
  if (d.visalok !== undefined) { const c = (($('#vis_cod') || {}).value || '').replace(/\D/g, ''); S.sheet.cod = c; return visSalidaCod((visAbierta() || {}).store, c, 'codigo'); }
  if (d.visalgps !== undefined) return visSalidaGps();
  if (d.visotro !== undefined) { S.sheet.otro = true; S.sheet.err = null; render(); setTimeout(() => { const i = $('#vis_lugar'); i && i.focus(); }, 50); return; }
  if (d.visotrook !== undefined) return visOtro();
  if (d.visfijo) return visFijoAbrir(d.visfijo, false);
  if (d.visfijonuevo !== undefined) return visFijoAbrir(S.sheet.id, true);
  if (d.visfijox !== undefined) { S.sheet = S.sheet.back || null; render(); return; }
  if (d.visprint !== undefined) return visPrint();
});
document.addEventListener('input', e => {
  if (e.target.id !== 'vis_cod') return;
  const v = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.value = v.length > 3 ? `${v.slice(0, 3)} ${v.slice(3)}` : v;
  if (v.length < 6 || !S.sheet) return;
  e.target.blur();
  if (S.sheet.kind === 'visnueva') visCodigoSolo(v);
  else if (S.sheet.kind === 'vissal') { S.sheet.cod = v; visSalidaCod((visAbierta() || {}).store, v, 'codigo'); }
});
// Si se cierra la ventana del código o del escáner, se apaga el reloj y la cámara
setInterval(() => { if (VC.t && !(S.sheet && S.sheet.kind === 'viscod')) visCodStop(); if (VS.stream && !(S.sheet && S.sheet.kind === 'visscan')) visScanStop(); }, 500);

/* ================== ACCIONES ================== */
async function doSetup() {
  const n = $('#su_n').value.trim(), c = $('#su_c').value.trim(), p = $('#su_p').value.trim(), pin = $('#su_pin').value, pin2 = $('#su_pin2').value;
  S.form = { n, c, p };
  if (!n || !c) { S.err = 'Escribe tu nombre'; return render(); }
  if (!/^\d{4}$/.test(pin)) { S.err = 'El PIN debe tener 4 números'; return render(); }
  if (pin !== pin2) { S.err = 'Los PIN no coinciden'; return render(); }
  S.err = null; S.busy = true; render();
  try {
    const sid = 'gerencia-' + slug(c), email = `${sid}-1@${LOGIN_DOMAIN}`;
    const cred = await createUserWithEmailAndPassword(auth, email, pw(pin));
    const uid = cred.user.uid, b = writeBatch(db);
    b.set(D('uids', uid), { sid, role: 'admin', dept: 'gerencia', store: 'of' });
    b.set(D('staff', sid), { n, short: c, puesto: p, role: 'admin', dept: 'gerencia', store: 'of', horario: 'h-oficina', descanso: 0, active: true, authUid: uid, loginEmail: email, loginN: 1, createdAt: serverTimestamp() });
    b.set(D('directory', sid), { n: c, puesto: p, role: 'admin', store: 'of', active: true, loginEmail: email });
    STORES_SEED.forEach(({ id, ...s }) => b.set(D('stores', id), { ...s, radius: 150 }));
    HORARIOS_SEED.forEach(({ id, ...h }) => b.set(D('horarios', id), h));
    b.set(D('meta', 'setup'), { at: serverTimestamp(), by: sid });
    await b.commit();
    S.setup = { by: sid }; await loadPublic(); S.busy = false;
    S.uid = uid; await enter(sid);
    toast('¡Listo! Ahora crea al personal en Gestión → Personal');
  } catch (e) { console.error(e); S.busy = false; S.err = 'No se pudo crear: ' + (e.code || e.message); render(); }
}
/* ===== OLVIDÉ MI PIN =====
   1) En la pantalla del PIN la persona toca "¿Olvidaste tu PIN?" → "Solicitar nuevo PIN".
      Este celular guarda una llave secreta (solo él la conoce) y la manda junto con la solicitud:
      pinReq/{sid} = { estado, at, dev } (público, sin secretos) y pinReqK/{sid} = { k } (solo Gerencia/Sistemas).
   2) Gerencia la autoriza en Gestión → Personas: se crea su nuevo acceso con esa llave (pinTemp: true).
   3) Al volver a tocar su foto en ESE celular, entra sola con la llave y la app le pide crear su PIN nuevo.
   Si alguien más pide un PIN a nombre de otra persona, no le sirve: la llave queda solo en el celular que la pidió. */
const PREQ_KEY = 'rp_pinreq';
const preqAll = () => { try { return JSON.parse(localStorage.getItem(PREQ_KEY) || '{}'); } catch (e) { return {}; } };
const preqGet = sid => preqAll()[sid] || null;
const preqSet = (sid, v) => { try { const a = preqAll(); if (v) a[sid] = v; else delete a[sid]; localStorage.setItem(PREQ_KEY, JSON.stringify(a)); } catch (e) { } };
const devName = () => { const u = navigator.userAgent || ''; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Celular Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC Windows' : 'Otro equipo'; };
function pinReqView(sel) {
  const r = S.preq, top = `<div class="pinbox">${av(sel, 'big')}<div style="font-weight:700;font-size:17px;margin-top:8px">${esc(sel.n)}</div><div style="font-size:12.5px;color:#65676b;margin-bottom:14px">${esc(sel.puesto || '')} · ${esc(storeN(sel.store))}</div>`;
  const err = S.err ? `<div class="err" style="text-align:center">${esc(S.err)}</div>` : '';
  const volver = `<button class="peek" data-preqback style="margin-top:10px">${r.view === 'pedir' ? 'Volver' : 'Ya me acordé de mi PIN'}</button>`;
  if (r.view === 'pedir') return top + `<div style="font-size:38px">🔑</div><h4 style="margin:6px 0">¿Olvidaste tu PIN?</h4>
    <div class="note" style="text-align:left;margin:8px 0 12px">Pide uno nuevo. Gerencia recibe tu solicitud y, cuando la autorice, <b>entra otra vez desde este mismo celular</b> y crea tu PIN nuevo.</div>
    ${err}<button class="wide" data-preqsend ${S.busy ? 'disabled' : ''}>${S.busy ? 'Enviando…' : 'Solicitar nuevo PIN'}</button>${volver}</div>`;
  if (r.view === 'cargando') return top + `<div class="spin" style="margin:20px auto"></div></div>`;
  if (r.view === 'pendiente') return top + `<div style="font-size:38px">⏳</div><h4 style="margin:6px 0">Tu solicitud está enviada</h4>
    <div class="note" style="text-align:left;margin:8px 0 12px">Gerencia o Sistemas la tienen que autorizar. Cuando lo hagan, toca tu foto otra vez en este celular y vas a poder crear tu PIN nuevo.</div>
    ${err}<button class="wide ghost" data-preqcheck>Revisar otra vez</button>${volver}</div>`;
  if (r.view === 'rechazada') return top + `<div style="font-size:38px">✕</div><h4 style="margin:6px 0">No se autorizó tu PIN nuevo</h4>
    <div class="note" style="text-align:left;margin:8px 0 12px">Habla con Gerencia. Si hace falta, puedes volver a pedirlo.</div>
    <button class="wide" data-forgot>Pedirlo otra vez</button>${volver}</div>`;
  return top + `${err}${volver}</div>`;
}
// Al tocar la foto: si este celular pidió un PIN nuevo para esa persona, revisa cómo va
async function preqCheck(sid) {
  const loc = preqGet(sid); if (!loc) { S.preq = null; return; }
  S.preq = { sid, view: 'cargando' }; S.err = null; render();
  try {
    const [r, dd] = await Promise.all([getDoc(D('pinReq', sid)), getDoc(D('directory', sid))]);
    if (S.pick !== sid) return;
    const est = r.exists() ? r.data().estado : null, email = dd.exists() ? dd.data().loginEmail : null;
    if (est === 'aprobada' && email && email !== loc.old) {
      // La llave se guarda en este celular hasta que la persona cree su PIN nuevo (por si cierra la app antes)
      try { S._pin = null; S._reset = true; await signInWithEmailAndPassword(auth, email, pw(loc.k)); preqSet(sid, { ...loc, used: email }); S.preq = null; S.pick = null; S.pinbuf = ''; return; }
      catch (e) { S._reset = false; preqSet(sid, null); S.preq = { sid, view: 'rechazada' }; S.err = null; render(); return; }
    }
    if (est === 'pendiente') { S.preq = { sid, view: 'pendiente' }; render(); return; }
    if (est === 'rechazada') { preqSet(sid, null); S.preq = { sid, view: 'rechazada' }; render(); return; }
    // Aprobada pero todavía sin cambio de acceso, o ya no existe: deja entrar con el PIN de siempre
    if (est !== 'aprobada') preqSet(sid, null);
    S.preq = null; render();
  } catch (e) { console.error(e); S.preq = { sid, view: 'pendiente' }; S.err = 'No se pudo revisar. Revisa tu internet.'; render(); }
}
async function preqSend() {
  const sid = S.pick, sel = S.dir.find(x => x.id === sid); if (!sel) return;
  S.busy = true; S.err = null; render();
  try {
    const k = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
    const b = writeBatch(db);
    b.set(D('pinReq', sid), { estado: 'pendiente', at: serverTimestamp(), dev: devName() });
    b.set(D('pinReqK', sid), { k });
    await b.commit();
    preqSet(sid, { k, old: sel.loginEmail, at: Date.now() });
    S.busy = false; S.preq = { sid, view: 'pendiente' }; render(); toast('Solicitud enviada a Gerencia');
  } catch (e) { console.error(e); S.busy = false; S.err = 'No se pudo enviar. Revisa tu internet e intenta otra vez.'; render(); }
}
// Si la persona se acordó de su PIN y entró, se cancela la solicitud para que no le cambien el acceso
async function preqCancelSiHay(sid) {
  const loc = preqGet(sid); if (!loc) return;
  preqSet(sid, null); if (loc.used) return;
  try { const b = writeBatch(db); b.update(D('pinReq', sid), { estado: 'cancelada' }); b.delete(D('pinReqK', sid)); await b.commit(); } catch (e) { console.error('cancelar pinReq', e); }
}
// Gerencia / Sistemas: solicitudes pendientes (Gestión → Personas)
// Sistemas no autoriza PIN de Gerencia ni de fundadores (solo Gerencia)
const preqPend = () => canUsers() ? (S.pinReqs || []).filter(r => isAdmin() || !isSup(S.staff[r.id])) : [];
function pinReqsCard() {
  const xs = preqPend(); if (!xs.length) return '';
  return `<div class="h3" style="margin-top:0">🔑 Piden un PIN nuevo <span>${xs.length}</span></div><div class="lcard" style="margin-bottom:12px">${xs.map(x => { const p = dirP(x.id); return `<div class="lrow">${av(p)}<div style="flex:1;min-width:0"><b>${esc(p.n || x.id)}</b><small>${esc(storeN(p.store))} · desde ${esc(x.dev || 'un celular')} · ${ago(tsMs(x.at))}</small></div><button class="st g" style="border:0;cursor:pointer" data-preqok="${x.id}" ${S.busy ? 'disabled' : ''}>Autorizar</button><button class="st" style="border:0;cursor:pointer;background:var(--warn-bg);color:var(--warn);margin-left:4px" data-preqno="${x.id}" ${S.busy ? 'disabled' : ''}>No</button></div>`; }).join('')}</div>
  <div class="rsmall" style="margin:-6px 2px 12px">Autoriza solo si sabes que la persona lo pidió. Al autorizar, su PIN anterior deja de servir y crea uno nuevo al entrar desde el celular donde lo pidió.</div>`;
}
async function preqDecidir(sid, ok) {
  const cur = S.staff[sid]; if (!cur) return;
  S.busy = true; render();
  try {
    if (!ok) {
      const b = writeBatch(db);
      b.update(D('pinReq', sid), { estado: 'rechazada', decidedBy: S.me.id, decidedAt: serverTimestamp() }); b.delete(D('pinReqK', sid));
      await b.commit(); S.busy = false; render(); toast('Solicitud rechazada'); return;
    }
    const kd = await getDoc(D('pinReqK', sid)), k = kd.exists() ? kd.data().k : null;
    if (!k) { S.busy = false; render(); return toast('A esta solicitud le falta su clave. Pídele que la envíe otra vez.'); }
    const { n, email, uid, antes } = await nuevaCuenta(sid, k), b = writeBatch(db);
    b.update(D('staff', sid), { authUid: uid, loginEmail: email, loginN: n, pinTemp: true });
    b.set(D('directory', sid), { loginEmail: email }, { merge: true });
    b.set(D('uids', uid), { sid, role: cur.role, dept: cur.dept, store: cur.store });
    if (antes && antes !== uid) b.delete(D('uids', antes));
    b.update(D('pinReq', sid), { estado: 'aprobada', decidedBy: S.me.id, decidedAt: serverTimestamp() }); b.delete(D('pinReqK', sid));
    await b.commit();
    Object.assign(cur, { authUid: uid, loginEmail: email, loginN: n, pinTemp: true }); const d = S.dir.find(x => x.id === sid); if (d) d.loginEmail = email;
    S.busy = false; render(); toast(`Autorizado · ${first(cur.n)} ya puede crear su PIN nuevo desde su celular`);
  } catch (e) { console.error(e); S.busy = false; render(); toast('No se pudo autorizar: ' + (e.code || e.message)); }
}
async function tryPin() {
  const sel = S.dir.find(x => x.id === S.pick);
  try { S._pin = S.pinbuf; S._reset = false; await signInWithEmailAndPassword(auth, sel.loginEmail, pw(S.pinbuf)); preqCancelSiHay(sel.id); S.pinbuf = ''; S.pick = null; S.err = null; S.preq = null; }
  catch (e) { S.err = e.code === 'auth/too-many-requests' ? 'Demasiados intentos. Espera unos minutos.' : 'PIN incorrecto'; S.pinbuf = ''; render(); const d = $('#dots'); d && d.classList.add('shake'); }
}
/* ---- Marcaje a prueba de hora pico y de mala señal ---- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
// true si el servidor confirmó; false si sigue en cola (sin señal): la escritura ya quedó guardada en el celular y se envía sola
function commitOrQueue(p, ms = 10000) {
  p.catch(e => console.error('marca', e)); // si falla después de los 10 s, que no quede un error suelto
  return Promise.race([p.then(() => true), sleep(ms).then(() => false)]);
}
// Escribe en el resumen del día con reintentos (cuando todo el personal marca a la vez ese documento recibe muchas escrituras)
async function syncDay(day, upd, tries = 5) {
  for (let i = 0; ; i++) {
    try { await setDoc(D('days', day), upd, { merge: true }); return true; }
    catch (e) { if (i >= tries) { console.error('days', e); return false; } await sleep(700 * 2 ** i + Math.random() * 900); }
  }
}
// Si la marca de hoy quedó guardada pero el resumen del día no (p. ej. falló la red justo después), lo completa
let healed = '';
function healDay() {
  if (!S.me || !S.today || !S.myMarksOk) return;
  const day = nowParts().day, arr = S.today.arr || {}, out = S.today.out || {}, upd = {};
  const mine = S.myMarks.filter(x => x.sid === S.me.id && x.day === day), ent = mine.find(x => x.type === 'entrada'), sal = mine.filter(x => x.type === 'salida' && !x.por).pop();
  if (ent && !arr[S.me.id]) upd.arr = { [S.me.id]: arrPub(S.me.id, day, ent.hm, ent.late || 0, ent.store || S.me.store, ent.gps && ent.gps.inside === false) };
  if (sal && !out[S.me.id]) upd.out = { [S.me.id]: sal.hm };
  // Salida de madrugada que quedó en el resumen de hoy: se pasa al día de ayer y hoy queda libre para marcar entrada
  const movida = (S.myMarksY || []).filter(x => x.day === day && x.type === 'salida').pop();
  let mover = false;
  if (movida && !sal && out[S.me.id] === movida.hm) { upd.out = { [S.me.id]: deleteField() }; mover = true; }
  const k = day + (mover ? 'mover' : JSON.stringify(upd));
  if (!Object.keys(upd).length || healed === k) return;
  const yd = addDays(day, -1);
  if (mover && !(S.myMarksY || []).some(x => x.day === yd && x.type === 'salida')) syncDay(yd, { out: { [S.me.id]: movida.hm } });
  // Si el resumen no se pudo escribir, se vuelve a intentar en la siguiente vuelta (antes se quedaba sin reintentar)
  healed = k; syncDay(day, upd).then(ok => { if (!ok && healed === k) healed = ''; });
}
/* Lo que todos leen del día (days/{fecha}.arr) no lleva la hora ni los minutos de tardanza (Alan, 11 dic 2026):
   late = 0 a tiempo, 1 tarde dentro del comodín, COMODIN_MAX + 1 tarde de más; e = 1 si llegó 10 min antes o más.
   La hora y los minutos exactos quedan en /marks, que solo leen la persona, sus jefes, Gerencia, Sistemas y planilla. */
const lateCat = l => !(l > 0) ? 0 : l <= COMODIN_MAX ? 1 : COMODIN_MAX + 1;
function arrPub(sid, day, hm, late, st, far) {
  const p = S.staff[sid], h = p ? horDe(p, day) : null, e = !!(h && h.ini && hm && toMin(h.ini) - toMin(hm) >= 10);
  return { st, late: lateCat(late), far: !!far, ...(e ? { e: 1 } : {}) };
}
// Hora real de entrada (de /marks) para quien puede verla; si no está a la mano, la del día (registros viejos)
// Marcas de todo el equipo: se empiezan a escuchar al abrir la pestaña de equipo y siguen hasta cerrar sesión
function liveOn() {
  const adm = (yoReal() || {}).role === 'admin';
  if (S.liveOn || !(S.liveQ || adm)) return; S.liveOn = true;
  if (adm) S.unsub.push(onSnapshot(C('visto'), s => { S.visto = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); rerender(); }, () => { S.visto = null; }));
  if (!S.liveQ) return;
  S.unsub.push(onSnapshot(S.liveQ, s => { S.liveMarks = s.docs.map(d => d.data()).sort((a, b) => tsMs(a.at) - tsMs(b.at)); rerender(); }, e => { console.error('marcas', e); S.liveOn = false; }));
}
const entDe = (sid, day) => { const m = (S.liveMarks || []).find(x => x.sid === sid && x.day === day && x.type === 'entrada') || (sid === (S.me || {}).id ? (S.myMarks || []).concat(S.myMarksY || []).find(x => x.day === day && x.type === 'entrada') : null); return m ? m.hm : ((((day === nowParts().day ? S.today : (S.pendDays || {})[day]) || {}).arr || {})[sid] || {}).t || ''; };
const lateDe = (sid, day) => { const m = (S.liveMarks || []).find(x => x.sid === sid && x.day === day && x.type === 'entrada'); return m ? (m.late || 0) : null; };
async function doMark(type, ok) {
  if (S.busy) return; // evita doble marcaje si tocan dos veces el botón
  // Gerencia, fundadores y la administradora de planilla no marcan horario
  if (isSup(S.me)) { toast('Tu puesto no marca entrada ni salida'); return; }
  const u = S.me, np = nowParts(), hor = horDe(u, np.day), st = S.stores[u.store] || {};
  const free = ['jefe', 'admin', 'fundador', 'apoyo', 'sistemas'].includes(u.role) || XT.includes(type) || type === 'permsal';
  if (type === 'extra' && !needsExtraAut(u)) { toast('Las horas extra solo aplican para el personal de oficina'); return; }
  if (type === 'extra' && needsExtraAut(u) && !xAut()) { toast(xDeHoy('pendiente') ? 'Tu solicitud de horas extra aún no está autorizada' : 'Primero solicita tus horas extra y espera la autorización'); if (!xDeHoy('pendiente')) { S.sheet = { kind: 'xpedir' }; render(); } return; }
  if (type === 'salida' && salBloq() > 0) { toast(`Acabas de marcar tu entrada. Podrás marcar tu salida en ${salBloq()} min 🔒`); return; }
  if (type === 'salida' && !ok && salTemprana(hor)) { S.sheet = { kind: 'salconf', tx: salTemprana(hor), at: Date.now() }; render(); return; }
  if (type === 'salida' && hor && hor.flex && !hor.temporal && !ok) { S.sheet = { kind: 'avance' }; render(); setTimeout(() => { const i = $('#av_tx'); i && i.focus(); }, 50); return; }
  if (type === 'entrada' && !ok && needsExtraAut(u) && hor && !hor.flex && (np.min >= toMin(hor.fin) || np.min < toMin(hor.ini) - 60)) { S.sheet = { kind: 'xtra', hor }; render(); return; }
  S.busy = true; render();
  const g = await geo();
  let gps = { ok: g.ok };
  if (g.ok) { gps = { ok: true, lat: g.lat, lng: g.lng, acc: g.acc }; if (st.lat) { gps.dist = dist(g, st); gps.inside = gps.dist <= (st.radius || 150) + Math.min(g.acc || 0, 100); } }
  // En la semana de práctica no se bloquea por distancia fuera de oficina: se marca igual y la distancia queda registrada
  // Permiso por persona (Gerencia, 16 dic 2026): si su celular da mal el GPS marca igual; la distancia queda guardada y sale "fuera de sitio"
  if (!free && gps.inside === false && !u.sinGps && !(practica(np.day) && !esOficina(u))) { S.busy = false; render(); toast(`Estás a ${gps.dist >= 1000 ? (gps.dist / 1000).toFixed(1) + ' km' : gps.dist + ' m'} de ${st.n}. Acércate para marcar.`); return; }
  const late = type === 'entrada' && fixedIn(hor) ? Math.max(0, np.min - toMin(hor.ini) - (hor.tol || 5)) : 0;
  // Fuera del horario de la tienda: ya no se señala (Alan, 13 dic 2026). Se deja fh=false para no tocar el resto
  const fh = false && !free && S.stores[u.store] && !(diaCambio(u, np.day, S.cambios) || {}).ini && fueraHora(S.stores[u.store], new Date(np.day + 'T12:00:00').getDay(), np.min);
  // Salida de madrugada de una jornada que empezó ayer: se guarda en el día de ayer
  const mDay = type === 'salida' && ayerAbierta() ? addDays(np.day, -1) : np.day;
  const lateReal = late > 0 ? np.min - toMin(hor.ini) : 0, avance = type === 'salida' && typeof ok === 'string' ? ok.trim().slice(0, 300) : '';
  try {
    const b = writeBatch(db);
    const xo = type === 'extrafin' ? openExtra([...(S.myMarksY || []), ...S.myMarks]) : null, xmin = xo ? (xo.day === np.day ? 0 : 1440) + np.min - xo.min : 0;
    b.set(doc(C('marks')), { sid: u.id, type, day: mDay, hm: np.hm, min: np.min, ...(mDay !== np.day ? { sigDia: 1 } : {}), at: serverTimestamp(), store: u.store, gps, late: lateReal, ...(fh ? { fh: 1 } : {}), ...(avance ? { avance } : {}), ...(xo ? { desde: xo.day + ' ' + xo.hm, extraMin: xmin } : {}), ...(type === 'extra' && needsExtraAut(u) && xAut() ? { aut: xAut().id } : {}), ...(type === 'permsal' && hor.perm ? { permId: hor.perm.id, hasta: hor.perm.hasta } : {}), ...(type === 'permreg' && hor.perm ? { permId: hor.perm.id, tarde: Math.max(0, np.min - toMin(hor.perm.hasta)) } : {}) });
    const upd = {};
    // La hora de llegada del día es la PRIMERA entrada: una segunda entrada no la reemplaza (no vuelve tarde a nadie)
    if (type === 'entrada' && !(((S.today || {}).arr || {})[u.id]) && !S.myMarks.some(x => x.type === 'entrada')) upd.arr = { [u.id]: { ...arrPub(u.id, np.day, np.hm, lateReal, u.store, gps.inside === false), ...(fh ? { fh: 1 } : {}) } };
    if (type === 'salida') upd.out = { [u.id]: np.hm };
    if (type === 'almuerzo') upd.lunch = { [u.id]: { o: np.hm } };
    if (type === 'regreso') upd.lunch = { [u.id]: { o: (S.myMarks.filter(x => x.type === 'almuerzo').pop() || {}).hm || '', r: np.hm } };
    // 1) La marca va sola: es un documento nuevo por persona, así que no choca con las de los demás aunque marquen al mismo tiempo.
    //    Sin señal no se queda colgada: queda guardada en el celular y se envía sola al volver el internet.
    const enviada = await commitOrQueue(b.commit());
    // 2) El resumen del día (days/{fecha}) lo tocan todas a la vez: va aparte y con reintentos. Si aun así falla, se repara al abrir la app.
    if (Object.keys(upd).length) syncDay(mDay, upd);
    S.busy = false; if (type === 'entrada' || type === 'salida') S.tab = 'inicio'; render();
    // Si estaba de visita en una tienda, al terminar su jornada también sale de la visita
    if (type === 'salida' && canVisitar() && visAbierta()) visSalida('jornada');
    if (type === 'entrada') setTimeout(() => { RK = null; const m = myRacha(); if (m && m.cur > 0 && !lateReal) toast(`🔥 ¡${m.cur} ${m.cur === 1 ? 'día' : 'días'} de racha!`); checkBadges(); }, 2600);
    if (!enviada) { toast(`Marcaje guardado en tu celular (${np.hm}) · se enviará solo cuando tengas internet 📶`); return; }
    toast({ extra: `Horas extra desde las ${np.hm} 🌙`, extrafin: `Horas extra terminadas · ${hmin(xmin)}`, entrada: `Entrada registrada ${np.hm}${!g.ok ? ' · sin ubicación' : ''}`, almuerzo: 'Buen provecho 🍽️', regreso: 'Regreso registrado', permsal: `Salida con permiso ${np.hm} · ¡te esperamos!`, permreg: `Regreso registrado ${np.hm}`, salida: `Salida registrada ${np.hm} · ¡gracias!` }[type]);
  } catch (e) { console.error(e); S.busy = false; render(); toast('No se pudo registrar. Revisa tu internet.'); }
}
function readUserForm() {
  const v = id => $('#' + id) ? $('#' + id).value : '';
  const b = v('u_b');
  const medios = [...document.querySelectorAll('#u_md input:checked')].map(x => +x.value).sort();
  const pto = PUESTOS[v('u_pt')] ? v('u_pt') : null;
  return { pto, n: v('u_n').trim(), puesto: pto ? ptoTxt(pto, v('u_p')) : v('u_p').trim(), role: pto ? PUESTOS[pto].role : v('u_r'), dept: (pto && PUESTOS[pto].dept) || v('u_d'), store: v('u_s'), horario: v('u_h'), descanso: Number(v('u_ds')), cumple: b ? b.slice(5) : null, pin: v('u_pin'), medios, medioT: v('u_mt') || 'am', medioH: v('u_mh') || null, cod: v('u_cod').trim().toUpperCase().replace(/\s+/g, ''), nc: v('u_nc').trim().replace(/\s+/g, ' ') };
}
/* Cuenta nueva de acceso para alguien que cambia de PIN: lee su ficha al momento (no la copia que se cargó al abrir la app)
   y, si ese número de cuenta ya existe (otro intento a medias, u otra persona la autorizó antes), prueba el siguiente. */
async function nuevaCuenta(sid, pin) {
  const fr = await getDoc(D('staff', sid)), f = fr.exists() ? fr.data() : (S.staff[sid] || {});
  let n = (f.loginN || 1) + 1;
  for (let k = 0; k < 15; k++, n++) {
    const email = `${sid}-${n}@${LOGIN_DOMAIN}`;
    try { return { n, email, uid: await createAuthUser(email, pin), antes: f.authUid || null }; }
    catch (e) { if (e.code !== 'auth/email-already-in-use') throw e; }
  }
  throw new Error('no se encontró un número de cuenta libre');
}
async function createAuthUser(email, pin) {
  const sec = initializeApp(firebaseConfig, 'creator-' + Date.now()), a2 = getAuth(sec);
  if (EMU) connectAuthEmulator(a2, 'http://127.0.0.1:9099', { disableWarnings: true });
  try { const c = await createUserWithEmailAndPassword(a2, email, pw(pin)); const uid = c.user.uid; await signOut(a2); return uid; }
  finally { await deleteApp(sec); }
}
async function saveUser() {
  const sh = S.sheet, f = readUserForm();
  sh.u = { ...(sh.u || {}), ...f };
  if (f.n.length < 3) { sh.err = 'Escribe el nombre completo'; return render(); }
  if (!sh.id && !/^\d{4}$/.test(f.pin)) { sh.err = 'El PIN debe tener 4 números'; return render(); }
  if (!S.stores[f.store]) { sh.err = 'Elige dónde trabaja'; return render(); }
  if (f.pto && ptoDeTienda(f.pto) && f.store === 'of') { sh.err = `Como ${PUESTOS[f.pto].l.toLowerCase()} trabaja en una tienda: elige en cuál`; return render(); }
  if (!f.dept) { sh.err = 'Elige el departamento: de él depende a quién le aprueba permisos un jefe'; return render(); }
  S.busy = true; sh.err = null; render();
  try {
    if (!f.cod) f.cod = (sh.id && S.staff[sh.id] && S.staff[sh.id].cod) || codSugerido(f.store, f.role);
    const data = { n: f.n, puesto: f.puesto || ROLES[f.role].l, role: f.role, ...(f.pto ? { pto: f.pto } : {}), dept: f.dept, store: f.store, horario: f.horario, descanso: f.descanso, cumple: f.cumple, medios: f.medios, medioT: f.medioT, medioH: f.medioH, cod: f.cod, nc: f.nc || null };
    const dupe = f.cod && Object.values(S.staff).find(x => x.cod === f.cod && x.id !== sh.id);
    if (dupe) { S.busy = false; sh.err = `El código ${f.cod} ya es de ${dupe.n}`; return render(); }
    const hh = S.horarios[f.horario];
    if (f.medioH && hh && (toMin(f.medioH) <= toMin(hh.ini) || toMin(f.medioH) >= toMin(hh.fin))) { S.busy = false; sh.err = `La hora de corte debe estar entre ${hh.ini} y ${hh.fin}`; return render(); }
    if (!sh.id) {
      let sid = slug(f.n) || 'persona'; if (S.staff[sid]) sid += '-' + Math.random().toString(36).slice(2, 5);
      const email = `${sid}-1@${LOGIN_DOMAIN}`, uid = await createAuthUser(email, f.pin), b = writeBatch(db);
      b.set(D('staff', sid), { ...data, active: true, authUid: uid, loginEmail: email, loginN: 1, createdAt: serverTimestamp(), createdBy: S.me.id });
      b.set(D('uids', uid), { sid, role: f.role, dept: f.dept, store: f.store });
      b.set(D('directory', sid), { n: f.n, puesto: data.puesto, role: f.role, store: f.store, active: true, loginEmail: email });
      await b.commit();
      S.staff[sid] = { id: sid, ...data, active: true, authUid: uid, loginEmail: email, loginN: 1 };
      S.dir.push({ id: sid, n: f.n, puesto: data.puesto, role: f.role, store: f.store, active: true, loginEmail: email });
      S.busy = false; S.sheet = null; render(); toast(`Usuario de ${first(f.n)} creado · PIN ${f.pin}`);
    } else {
      const cur = S.staff[sh.id], b = writeBatch(db);
      b.update(D('staff', sh.id), data);
      b.set(D('directory', sh.id), { n: f.n, puesto: data.puesto, role: f.role, store: f.store }, { merge: true });
      if (cur.active !== false) b.set(D('uids', cur.authUid), { sid: sh.id, role: f.role, dept: f.dept, store: f.store });
      // Igual que en el selector de puesto: si su puesto cambia de verdad, le llega un aviso
      if (f.pto && sh.id !== S.me.id && cur.active !== false && cur.pto !== f.pto && (PTO_AVISA.has(f.pto) || cur.role !== f.role))
        b.set(doc(C('avisos')), { to: sh.id, from: S.me.id, type: 'puesto', post: null, c: false, tx: data.puesto.slice(0, 140), at: serverTimestamp(), read: false, sent: false });
      await b.commit();
      Object.assign(S.staff[sh.id], data); const d = S.dir.find(x => x.id === sh.id); if (d) Object.assign(d, { n: f.n, puesto: data.puesto, role: f.role, store: f.store });
      if (sh.id === S.me.id) Object.assign(S.me, data);
      S.busy = false; S.sheet = null; render(); toast('Cambios guardados');
    }
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo guardar: ' + (e.code || e.message); render(); }
}
async function resetPin() {
  const sh = S.sheet, cur = S.staff[sh.id], pin = String(Math.floor(1000 + Math.random() * 9000));
  S.busy = true; render();
  try {
    const { n, email, uid, antes } = await nuevaCuenta(sh.id, pin), b = writeBatch(db);
    b.update(D('staff', sh.id), { authUid: uid, loginEmail: email, loginN: n });
    b.set(D('directory', sh.id), { loginEmail: email }, { merge: true });
    b.set(D('uids', uid), { sid: sh.id, role: cur.role, dept: cur.dept, store: cur.store });
    if (antes && antes !== uid) b.delete(D('uids', antes));
    await b.commit();
    Object.assign(cur, { authUid: uid, loginEmail: email, loginN: n }); const d = S.dir.find(x => x.id === sh.id); if (d) d.loginEmail = email;
    S.busy = false; sh.newpin = pin; render();
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo restablecer: ' + (e.code || e.message); render(); }
}
async function toggleSinGps() {
  const sh = S.sheet, cur = S.staff[sh.id], on = !cur.sinGps;
  S.busy = true; render();
  try { await updateDoc(D('staff', sh.id), { sinGps: on }); cur.sinGps = on; sh.u = { ...(sh.u || {}), sinGps: on }; toast(on ? `${first(cur.n)} ya puede marcar sin GPS` : `${first(cur.n)} vuelve a marcar con GPS`); }
  catch (e) { console.error(e); toast('No se pudo guardar'); }
  S.busy = false; render();
}
async function toggleActive() {
  const sh = S.sheet, cur = S.staff[sh.id], on = cur.active === false;
  S.busy = true; render();
  try {
    const b = writeBatch(db);
    const baja = on ? null : nowParts().day;
    b.update(D('staff', sh.id), { active: on, baja });
    b.set(D('directory', sh.id), { active: on }, { merge: true });
    if (on) b.set(D('uids', cur.authUid), { sid: sh.id, role: cur.role, dept: cur.dept, store: cur.store }); else b.delete(D('uids', cur.authUid));
    await b.commit(); cur.active = on; cur.baja = baja; const d = S.dir.find(x => x.id === sh.id); if (d) d.active = on;
    S.busy = false; S.sheet = null; render(); toast(on ? 'Usuario reactivado' : 'Usuario desactivado · ya no puede entrar');
  } catch (e) { console.error(e); S.busy = false; sh.err = e.code || e.message; render(); }
}
async function saveHor() {
  const sh = S.sheet, dias = [...document.querySelectorAll('.daypick input:checked')].map(x => +x.value).sort();
  const flex = $('#h_flex').checked, flexIni = flex && !!($('#h_fi') && $('#h_fi').checked);
  const h = { n: $('#h_n').value.trim(), ini: flexIni ? $('#h_fii').value : $('#h_i').value, fin: flex ? '23:59' : $('#h_f').value, lunch: flex ? 0 : Math.max(0, +$('#h_l').value || 0), tol: Math.max(0, +(flexIni ? $('#h_fit').value : $('#h_t').value) || 0), dias: flex ? [0, 1, 2, 3, 4, 5, 6] : dias, flex, flexIni };
  sh.h = h;
  if (!h.n) { sh.err = 'Ponle un nombre'; return render(); } if (flex) { } else if (!dias.length) { sh.err = 'Elige al menos un día'; return render(); } if (toMin(h.fin) <= toMin(h.ini)) { sh.err = 'La salida debe ser después de la entrada'; return render(); }
  S.busy = true; render();
  try { const id = sh.id || 'h-' + slug(h.n) + '-' + Math.random().toString(36).slice(2, 4); await setDoc(D('horarios', id), h); S.horarios[id] = { id, ...h }; S.busy = false; S.sheet = null; render(); toast('Horario guardado'); }
  catch (e) { console.error(e); S.busy = false; sh.err = e.code || e.message; render(); }
}
async function saveStore() {
  const sh = S.sheet, s = { ...(sh.s || {}), n: $('#s_n').value.trim(), city: $('#s_c').value.trim(), mall: $('#s_m').checked, visQr: !!($('#s_vg') || {}).checked, descPide: !!($('#s_dp') || {}).checked, radius: Math.max(30, +$('#s_r').value || 150) };
  sh.s = s; if (!s.n) { sh.err = 'Ponle un nombre'; return render(); }
  try { const a = {}; SEMANA.forEach(wd => { a[wd] = leePar('sa' + wd, DIAS[wd]); }); if (SEMANA.some(wd => a[wd])) s.aten = a; else delete s.aten; } catch (e) { sh.err = e.message; return render(); }
  const todas = !!($('#s_atodas') || {}).checked;
  S.busy = true; render();
  try {
    const id = sh.id || slug(s.n); const { id: _x, ...rest } = s; if (rest.order == null) rest.order = Object.keys(S.stores).length; await setDoc(D('stores', id), rest); S.stores[id] = { id, ...rest };
    // Mismo horario de atención para todas las tiendas de Salcajá
    let n = 0; if (todas) { const b = writeBatch(db), xs = tiendasGrupo(SALC).filter(t => t.id !== id); xs.forEach(t => b.update(D('stores', t.id), { aten: rest.aten || deleteField() })); await b.commit(); xs.forEach(t => { if (rest.aten) t.aten = rest.aten; else delete t.aten; }); n = xs.length; }
    S.busy = false; S.sheet = null; render(); toast(n ? `Guardado en ${n + 1} tiendas de Salcajá` : 'Tienda guardada');
  }
  catch (e) { console.error(e); S.busy = false; sh.err = e.code || e.message; render(); }
}
async function saveCambio() {
  const sh = S.sheet, other = sh.other, sid = other ? $('#c_sid').value : S.me.id, rest = $('#c_rest') && $('#c_rest').value, work = $('#c_work') && $('#c_work').value, mot = ($('#c_mot') || {}).value || '';
  Object.assign(sh, { sid, rest, work, mot });
  if (!sid || !rest || !work) { sh.err = 'Elige los dos días'; return render(); }
  const p = S.staff[sid]; S.busy = true; render();
  try {
    const auto = other && canGrant(sid);
    const b = writeBatch(db), ref = doc(C('cambios'));
    b.set(ref, { sid, dept: p.dept, store: p.store, rest, work, mot: '', estado: auto ? 'aprobado' : 'pendiente', by: S.me.id, at: serverTimestamp(), ...(auto ? { decidedBy: S.me.id } : {}) });
    motSet(b, ref, { sid, dept: p.dept, rest, mot });
    await b.commit();
    S.busy = false; S.sheet = null; render(); toast(auto ? 'Descanso movido' : 'Solicitud enviada a tu jefe');
  } catch (e) { console.error(e); S.busy = false; sh.err = e.code || e.message; render(); }
}


/* ===== BIENVENIDA: recorrido divertido la primera vez que alguien entra (después de completar su perfil) =====
   Se guarda que ya la vio en privado/{persona}.bienv (y en el celular). Se puede volver a ver desde Perfil. */
const BV_KEY = sid => 'rp_bienv_' + sid;
// Se muestra desde el jueves 10 de diciembre, al iniciar la jornada (después de marcar la entrada; Gerencia y fundadores al abrir)
const BIENV_DESDE = '2026-12-10';
const bienvVista = () => !!S.me && ((S.bienvSeen || '') >= BIENV_DESDE || (() => { try { return (localStorage.getItem(BV_KEY(S.me.id)) || '') >= BIENV_DESDE; } catch (e) { return false; } })());
const needsBienv = () => !!S.me && S.bienvSeen !== null && S.bienvSeen !== undefined && nowParts().day >= BIENV_DESDE && !bienvVista()
  && (isSup() || !!((S.today || {}).arr || {})[S.me.id]);
function bienvMarcar() {
  if (!S.me) return; S.bienvSeen = nowParts().day;
  try { localStorage.setItem(BV_KEY(S.me.id), nowParts().day); } catch (e) { }
  setDoc(D('privado', S.me.id), { bienv: nowParts().day }, { merge: true }).catch(() => { });
}
const BV_SALUDOS = [
  ['¡Hola equipo! Ya estoy en Rosita Talento 🌷', 1],
  ['Con todo para encender mi racha 🔥🔥🔥', 2],
  ['Reto a mi tienda a llegar puntual toda la semana 💪', 3],
  ['¿Quién llega primero mañana? ☀️⏰', 5]
];
// Ilustraciones (SVG hechas a mano con los colores de la marca)
const BV_ART = {
  marcar: () => `<svg viewBox="0 0 300 170" class="bvsvg"><defs><linearGradient id="bvg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2bb0"/><stop offset="1" stop-color="#c8007f"/></linearGradient></defs>
    <circle cx="60" cy="40" r="26" fill="#ffe3f3"/><circle cx="250" cy="130" r="30" fill="#ffe3f3"/>
    <rect x="105" y="8" width="90" height="156" rx="16" fill="#241326"/><rect x="111" y="18" width="78" height="138" rx="10" fill="#fff"/>
    <rect x="118" y="28" width="64" height="44" rx="8" fill="url(#bvg1)"/><text x="150" y="47" text-anchor="middle" font-size="9" fill="#fff" font-weight="700">Buen día ☀️</text><text x="150" y="62" text-anchor="middle" font-size="7" fill="#ffd6ee">Marca tu entrada</text>
    <rect x="122" y="80" width="56" height="18" rx="9" fill="#f400a1"/><text x="150" y="92" text-anchor="middle" font-size="7" fill="#fff" font-weight="700">Marcar entrada</text>
    <rect x="122" y="104" width="56" height="18" rx="9" fill="#efe6ee"/><text x="150" y="116" text-anchor="middle" font-size="7" fill="#6b5a6c" font-weight="700">Marcar salida</text>
    <path d="M232 40c0 14-18 30-18 30s-18-16-18-30a18 18 0 0 1 36 0z" fill="#f400a1"/><circle cx="214" cy="40" r="7" fill="#fff"/>
    <text x="52" y="128" font-size="30">🏪</text><text x="60" y="48" text-anchor="middle" font-size="24">⏰</text></svg>`,
  muro: () => `<svg viewBox="0 0 300 170" class="bvsvg"><rect x="40" y="10" width="220" height="150" rx="14" fill="#fff" stroke="#f1dbe9"/>
    <circle cx="62" cy="32" r="11" fill="#7b3fe4"/><rect x="80" y="24" width="70" height="7" rx="3" fill="#3a2a3b"/><rect x="80" y="35" width="44" height="5" rx="2" fill="#c9b7c8"/>
    <rect x="52" y="50" width="196" height="64" rx="10" fill="#f400a1"/><text x="150" y="80" text-anchor="middle" font-size="12" fill="#fff" font-weight="800">¡Llegó producto nuevo! 🆕</text><text x="150" y="98" text-anchor="middle" font-size="9" fill="#ffd6ee">@Equipo Utz Ulew</text>
    <text x="54" y="132" font-size="13">❤️👏🔥</text><text x="104" y="131" font-size="9" fill="#6b5a6c">23</text><text x="246" y="131" text-anchor="end" font-size="9" fill="#6b5a6c">5 comentarios</text>
    <rect x="52" y="140" width="196" height="12" rx="6" fill="#f3edf2"/><text x="60" y="149" font-size="7.5" fill="#8a7a8b">Escribe un comentario…</text></svg>`
};
function bienvSheet(sh) {
  const u = S.me, n = first(u.n), sup = isSup(), hor = horP(u) || null, temp = !!(hor && hor.temporal), racha = inRacha(u) || temp;
  const pasos = ['hola', ...(sup ? [] : ['marcar']), ...(sup ? [] : ['racha', 'insignias', 'tienda']), 'muro', 'saludo'];
  const i = Math.max(0, Math.min(sh.i || 0, pasos.length - 1)), paso = pasos[i], last = i === pasos.length - 1;
  const masc = (window.RositaLabs && window.RositaLabs.mascota) || 'rosita.svg';
  let b = '';
  if (paso === 'hola') b = `<div class="bvhero"><img class="bvros" src="${masc}" alt=""><div class="bvbubble">¡Hola, ${esc(n)}! 👋</div></div>
    <h4>Te damos la bienvenida a Rosita Talento</h4><div class="sub">Soy <b>Rosita</b> 🌷 y te voy a enseñar en un minuto cómo funciona tu nueva app: marcar, encender tu racha 🔥, ganar insignias y divertirte en el muro con todo D'La Rossa.</div>
    ${practica() ? `<div class="bvtip">🧪 <b>Esta semana es de práctica.</b> Nada de lo que marques cuenta todavía. El <b>${inicioTx()}</b> arrancamos en serio.</div>` : ''}`;
  if (paso === 'marcar') b = `<div class="bvart">${BV_ART.marcar()}</div><h4>1. Marca al llegar y al irte</h4>
    <ol class="bvol"><li>Al llegar a tu tienda, abre Rosita y toca <b>Marcar entrada</b>.</li><li>La app revisa con tu ubicación 📍 que estés en tu tienda.</li><li>Al terminar tu día, toca <b>Marcar salida</b>. ¡No se te olvide! Si no la marcas, tu jefe te la tiene que dar.</li></ol>
    ${temp ? '<div class="bvtip">🕐 Por ahora <b>no tienes horario fijo</b>: solo marca tu entrada y tu salida. Pronto te asignarán tu horario.</div>' : hor ? `<div class="bvtip">🕐 Tu horario: <b>${esc(horLbl(hor))}</b></div>` : ''}
    <div class="bvplay"><div class="sub" style="margin:0 0 6px">Pruébalo aquí, de mentiritas 👇</div><button class="bvbtn" data-bvmark>👆 Marcar entrada</button><div class="bvres" id="bvmarkres"></div></div>`;
  if (paso === 'racha') b = `<div class="bvfire"><button class="bvflame" data-bvfire><span>🔥</span><b id="bvcnt">0</b></button><div class="bvweek" id="bvweek">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<i><em></em><small>${x}</small></i>`).join('')}</div><div class="sub" style="margin:6px 0 0;text-align:center" id="bvfhint">👆 Toca la llama para ver cómo crece</div></div>
    <h4>2. Enciende tu racha 🔥</h4>
    <ol class="bvol"><li>Cada día que <b>llegas a tiempo</b>, tu racha suma 1.</li><li>Tienes <b>${COMODINES_MES} comodines 🛡️ al mes</b>: si te atrasas hasta ${COMODIN_MAX} min, el comodín te salva la racha.</li><li>Tus <b>descansos y permisos no la rompen</b>.</li><li>Si un día llegas tarde (sin comodín) o no marcas, la racha vuelve a 0… ¡pero la puedes volver a encender mañana! 💪</li></ol>
    ${temp ? '<div class="bvtip">⏳ Tu racha empieza a contar cuando tengas horario asignado.</div>' : racha ? `<div class="bvtip">⏳ Las rachas empiezan a contar el <b>${inicioTx()}</b>.</div>` : ''}`;
  if (paso === 'insignias') b = `<h4>3. Gana insignias</h4><div class="sub">Toca cada una para descubrir cómo se gana 👇</div>
    <div class="bvbadges">${BADGES.map(([k, e, nm, ds]) => `<button class="bvbadge" data-bvbadge="${k}"><span>${e}</span><b>${esc(nm)}</b><small>${esc(ds)}</small></button>`).join('')}</div>
    <div class="bvtip">🎉 Cuando ganas una insignia, la app te la celebra y aparece en tu perfil para que todo el equipo la vea.</div>`;
  if (paso === 'tienda') b = `<div class="bvpodio"><div class="p2"><span>🥈</span><b>Fe</b><i>5 🔥</i></div><div class="p1"><span>🥇</span><b>Tu tienda</b><i>9 🔥</i></div><div class="p3"><span>🥉</span><b>Metroplaza</b><i>3 🔥</i></div></div>
    <h4>4. Tu tienda también tiene racha</h4>
    <ol class="bvol"><li>Cuando <b>todo tu equipo</b> llega a tiempo, la racha de tu tienda sube 🏪🔥.</li><li>Las tiendas con la racha más larga salen en el <b>ranking</b> de Inicio.</li><li>Cada mañana <b>Rosita Noticias</b> 📺 cuenta cómo amanecieron las rachas y celebra a quien llega a 3, 7, 15 y 30 días.</li><li>¿Se te apagó? Toca <b>«Me comprometo»</b> y, si cumples, Rosita lo celebra en el muro.</li></ol>
    <div class="bvtip">🤝 Aquí se gana en equipo: ¡anima a tus compañeras y compañeros a marcar a tiempo!</div>`;
  if (paso === 'muro') b = `<div class="bvart">${BV_ART.muro()}</div><h4>${sup ? '' : '5. '}El muro es de todos</h4>
    <ol class="bvol"><li>Toca <b>Crear</b> para publicar un texto ✍️ o una foto 📸 (vitrina, producto nuevo, clienta feliz…).</li><li>Reacciona con ❤️ 👏 😂 🔥 y comenta lo que publican los demás.</li><li>Escribe <b>@</b> y el nombre para mencionar a alguien: le llega un aviso 🔔.</li><li>Rosita publica sus noticias en la mañana y a las 5 p. m., y los cumpleaños 🎂.</li></ol>
    <div class="bvplay"><div class="sub" style="margin:0 0 6px">Practica: reacciona a esta publicación 👇</div><div class="bvrx">${RX.slice(0, 5).map(([e]) => `<button data-bvrx="${e}">${emo(e)}</button>`).join('')}</div><div class="bvres" id="bvrxres"></div></div>`;
  if (paso === 'saludo') {
    const sel = sh.sal ?? 0;
    b = `<div class="bvhero"><img class="bvros" src="${masc}" alt=""><div class="bvbubble">¡Saluda al equipo! 🎉</div></div><h4>Tu primera publicación</h4>
    <div class="sub">Escoge un saludo y publícalo en el muro. ¡A ver quién te reacciona primero!</div>
    <div class="bvsal">${BV_SALUDOS.map(([tx, bg], k) => `<button class="tb${bg} ${k === sel ? 'on' : ''}" data-bvsal="${k}">${esc(tx)}</button>`).join('')}</div>
    ${sh.err ? `<div class="err">${esc(sh.err)}</div>` : ''}<button class="wide" data-bvpub ${S.busy ? 'disabled' : ''}>${S.busy ? 'Publicando…' : '📣 Publicar mi saludo'}</button>`;
  }
  const dots = `<div class="onbdots">${pasos.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>`;
  const nav = last ? `<button class="wide ghost" data-bvfin>Ahora no, ir a la app</button>`
    : `<div style="display:flex;gap:8px">${i > 0 ? `<button class="wide ghost" data-bvi="${i - 1}" style="margin:0;flex:1">Atrás</button>` : `<button class="wide ghost" data-bvfin style="margin:0;flex:1">Saltar</button>`}<button class="wide" data-bvi="${i + 1}" style="margin:0;flex:2">${i === 0 ? '¡Vamos! 🚀' : 'Siguiente'}</button></div>`;
  return `<div class="sheet-bg"><div class="sheet tall onb bv" style="max-height:94%;overflow:auto">${dots}${b}${nav}</div></div>`;
}
async function bienvPublicar() {
  const sh = S.sheet, [tx, bg] = BV_SALUDOS[sh.sal ?? 0];
  S.busy = true; sh.err = null; render();
  try {
    await addDoc(C('posts'), { kind: 'texto', by: S.me.id, tx, men: [], bg, at: serverTimestamp(), likedBy: {} });
    bienvMarcar(); S.busy = false; S.sheet = null; S.tab = 'inicio'; render(); toast('¡Saludo publicado! 🎉 Mira quién te reacciona');
  } catch (e) { console.error(e); S.busy = false; sh.err = 'No se pudo publicar. Intenta otra vez.'; render(); }
}
// Mini juegos de la bienvenida (no guardan nada)
function bienvJuego(d, t) {
  if (d.bvmark !== undefined) { t.disabled = true; t.textContent = '📍 Verificando ubicación…'; setTimeout(() => { t.textContent = '✅ ¡Entrada marcada!'; t.classList.add('ok'); const r = $('#bvmarkres'); if (r) r.innerHTML = `Así de fácil. Llegaste a las <b>${nowParts().hm}</b> 🎉 <small>(esto fue de práctica, no se guardó)</small>`; }, 900); return true; }
  if (d.bvfire !== undefined) {
    const c = $('#bvcnt'), v = Math.min(7, (+c.textContent || 0) + 1); c.textContent = v; t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); t.style.setProperty('--s', 1 + v * 0.07);
    const ws = document.querySelectorAll('#bvweek i'); if (ws[v - 1]) ws[v - 1].classList.add('on');
    const h = $('#bvfhint'); if (h) h.innerHTML = v === 3 ? '🔥 ¡3 días! Ganaste <b>En racha</b>' : v === 7 ? '⚡ ¡7 días! Ganaste <b>Semana de fuego</b>. ¡Así se hace!' : v < 7 ? `${v} ${v === 1 ? 'día' : 'días'} a tiempo… ¡sigue tocando!` : h.innerHTML;
    if (v === 3 || v === 7) bvConfeti();
    return true;
  }
  if (d.bvbadge) { t.classList.toggle('open'); return true; }
  if (d.bvrx) { document.querySelectorAll('[data-bvrx]').forEach(x => x.classList.toggle('on', x === t)); const r = $('#bvrxres'); if (r) r.innerHTML = `${emo(d.bvrx)} <b>Tú y 23 personas más</b> reaccionaron. ¡Eso es todo!`; t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); return true; }
  if (d.bvsal !== undefined) { S.sheet.sal = +d.bvsal; render(); return true; }
  return false;
}
function bvConfeti() {
  const box = document.querySelector('.sheet.bv'); if (!box) return;
  for (let k = 0; k < 18; k++) { const s = document.createElement('i'); s.className = 'bvconf'; s.textContent = ['🔥', '🎉', '✨', '🌷'][k % 4]; s.style.left = Math.random() * 90 + '%'; s.style.animationDelay = Math.random() * .3 + 's'; box.appendChild(s); setTimeout(() => s.remove(), 1600); }
}

/* ================== EVENTOS ================== */
// ---- Reacciones al estilo de las redes: mantener presionado, deslizar y soltar sobre la que quieres ----
async function ponerRx(id, e) {
  const it = S.posts.find(x => x.id === id); if (!it) return;
  const cur = rxOf((it.likedBy || {})[S.me.id]), lb = { ...(it.likedBy || {}) }, off = cur === e;
  if (off) delete lb[S.me.id]; else lb[S.me.id] = e; it.likedBy = lb; S.rxOpen = null; S.rxPop = off ? null : id; repaintPost(id);
  if (!off && navigator.vibrate) try { navigator.vibrate(12); } catch (er) { }
  setTimeout(() => { if (S.rxPop === id) S.rxPop = null; }, 700);
  try { await updateDoc(D('posts', id), { [`likedBy.${S.me.id}`]: off ? deleteField() : e }); if (!off && !cur) avisar([{ to: it.by, type: 'rx', post: id, tx: e }]); } catch (er) { console.error(er); toast('No se pudo reaccionar. Revisa tu internet.'); }
}
const RXH = { t: null, id: null, open: false, skip: false, hov: null };
// Doble toque en una publicación = ❤️ (como en Instagram), con corazón que salta
const DTAP = { id: null, t: 0 };
document.addEventListener('pointerup', e => {
  const b = e.target.closest('[data-dtap]'); if (!b || e.target.closest('a,button,[data-men]')) return;
  const id = b.dataset.dtap, now = Date.now();
  if (DTAP.id === id && now - DTAP.t < 320) {
    DTAP.id = null; const it = S.posts.find(x => x.id === id); if (!it) return;
    b.insertAdjacentHTML('beforeend', `<i class="dheart">${emo('❤️')}</i>`); const hb = b.querySelector('.dheart'); setTimeout(() => hb && hb.remove(), 800);
    if (rxOf((it.likedBy || {})[S.me.id]) !== '❤️') setTimeout(() => ponerRx(id, '❤️'), 450);
    return;
  }
  DTAP.id = id; DTAP.t = now;
});
function rxHov(x, y) {
  const el = document.elementFromPoint(x, y), b = el && el.closest('[data-rxe]');
  document.querySelectorAll('.rxbar button.hov').forEach(z => { if (z !== b) z.classList.remove('hov'); });
  if (b && !b.classList.contains('hov')) { b.classList.add('hov'); if (navigator.vibrate) try { navigator.vibrate(5); } catch (er) { } }
  RXH.hov = b ? b.dataset.rxe : null;
}
document.addEventListener('pointerdown', e => {
  RXH.skip = false; const b = e.target.closest('[data-rx]'); if (!b) return;
  RXH.id = b.dataset.rx; RXH.open = false; RXH.hov = null; clearTimeout(RXH.t);
  // La barra se agrega sin redibujar el botón, para no perder el dedo que sigue presionando
  RXH.t = setTimeout(() => {
    RXH.open = true; RXH.skip = true; const prev = S.rxOpen; if (prev && prev !== RXH.id) { S.rxOpen = null; repaintPost(prev); }
    S.rxOpen = RXH.id; const w = b.closest('.rxwrap'), it = S.posts.find(x => x.id === RXH.id), mine = it && rxOf((it.likedBy || {})[S.me.id]);
    if (w && !w.querySelector('.rxbar')) w.insertAdjacentHTML('afterbegin', `<div class="rxbar">${RX.map(([e, l], i) => `<button data-rxe="${e}" data-rxp="${RXH.id}" data-l="${l}" style="--i:${i}" class="${mine === e ? 'on' : ''}" title="${l}">${emo(e)}</button>`).join('')}</div>`);
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) { }
  }, 380);
});
document.addEventListener('pointermove', e => { if (RXH.open) rxHov(e.clientX, e.clientY); });
document.addEventListener('pointerup', e => {
  clearTimeout(RXH.t);
  if (RXH.open) { RXH.open = false; if (RXH.hov) { const h = RXH.hov; RXH.hov = null; ponerRx(RXH.id, h); } }
});
document.addEventListener('pointercancel', () => { clearTimeout(RXH.t); RXH.open = false; });
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-rx], .rxbar')) e.preventDefault(); });
// Pedir permiso → "Otro día": abre el calendario del sistema (en iPhone basta tocar el campo invisible que cubre la tarjeta)
document.addEventListener('click', e => { const c = e.target.closest('.pcal'); if (!c) return; const i = c.querySelector('input'); if (i && i.showPicker) { try { i.showPicker(); } catch (er) { } } });
// En la PC la rueda del mouse mueve la tira de días hacia los lados
document.addEventListener('wheel', e => { const t = e.target.closest && e.target.closest('.pdias'); if (!t || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; t.scrollLeft += e.deltaY; e.preventDefault(); }, { passive: false });
document.addEventListener('click', async e => {
  const t = e.target.closest('button,[data-bgclose],.rcard,[data-apers],tr[data-uedit]'); if (!t) return;
  if (t.hasAttribute('data-bgclose') && e.target !== t) return;
  const d = t.dataset;
  if (d.bgclose !== undefined || d.close !== undefined) { S.sheet = null; S._keepScroll = true; render(); return; }
  if (d.about !== undefined) { S.sheet = { kind: 'about' }; render(); return; }
  if (d.prueba !== undefined || d.prcambiar !== undefined) { if (puedePrueba()) { S.sheet = { kind: 'prueba' }; render(); } return; }
  if (d.prsalir !== undefined) { salirPrueba(); return; }
  if (d.prk !== undefined) { entrarPrueba(d.prsid, d.prk); return; }
  if (S.sheet && S.sheet.kind === 'bienv' && bienvJuego(d, t)) return;
  if (d.bvi !== undefined) { S.sheet.i = +d.bvi; render(); const el = document.querySelector('.sheet.bv'); if (el) el.scrollTop = 0; return; }
  if (d.bvfin !== undefined) { bienvMarcar(); S.sheet = null; render(); return; }
  if (d.bvpub !== undefined) return bienvPublicar();
  if (d.ajustes !== undefined) { S.sheet = { kind: 'ajustes' }; render(); return; }
  if (d.avisoios !== undefined) { toast('En Safari toca Compartir ⬆️ y luego Agregar a inicio'); return; }
  if (d.bvver !== undefined) { S.sheet = { kind: 'bienv', i: 0 }; render(); return; }
  if (d.setup !== undefined) return doSetup();
  if (d.zone) { S.zone = d.zone; S.q = ''; render(); return; }
  if (d.pick) { S.pick = d.pick; S.pinbuf = ''; S.err = null; S.preq = null; render(); preqCheck(d.pick); return; }
  if (d.notme !== undefined) { S.pick = null; S.pinbuf = ''; S.err = null; S.preq = null; render(); return; }
  if (d.forgot !== undefined) { S.preq = { sid: S.pick, view: 'pedir' }; S.err = null; render(); return; }
  if (d.preqback !== undefined) { S.preq = null; S.err = null; S.pinbuf = ''; render(); return; }
  if (d.preqsend !== undefined) return preqSend();
  if (d.preqcheck !== undefined) return preqCheck(S.pick);
  if (d.preqok) return preqDecidir(d.preqok, true);
  if (d.preqno) return preqDecidir(d.preqno, false);
  if (d.k !== undefined) {
    if (d.k === '✕') { S.pick = null; S.pinbuf = ''; S.err = null; S.preq = null; render(); return; }
    if (d.k === '←') { S.pinbuf = S.pinbuf.slice(0, -1); render(); return; }
    if (S.pinbuf.length < 4) S.pinbuf += d.k; S.err = null; render();
    if (S.pinbuf.length === 4) tryPin();
    return;
  }
  if (d.pracx !== undefined) { localStorage.setItem('rp_prac_x', inicioTx()); render(); return; }
  if (d.comp) return comprometerme(d.comp);
  if (d.tab) { S.tab = d.tab; S.sheet = null; render(); $('.sbody') && ($('.sbody').scrollTop = 0); return; }
  if (d.sub) { S.sub = d.sub; render(); return; }
  if (d.hoyr !== undefined) { S.hoyRachas = d.hoyr === '1'; render(); return; }
  if (d.vivof !== undefined) { S.vivoF = d.vivof; render(); return; }
  if (d.vivosal !== undefined) { S.vivoSalAb = !S.vivoSalAb; render(); return; }
  if (d.scope) { S.scope = d.scope; render(); return; }
  if (d.mark) return doMark(d.mark);
  if (d.darsal) { const [sid, day] = d.darsal.split('|'), x = salidasPend().find(y => y.sid === sid && y.day === day) || (day === nowParts().day ? sinSalidaHoy(sid) : null); if (!x) return toast('Ya tiene su salida'); S.sheet = { kind: 'darsal', ...x }; render(); return; }
  if (d.dssave !== undefined) return saveDarSal();
  if (d.salok !== undefined) return salGerOk();
  if (d.novok) return novOk(d.novok);
  if (d.novgo) { await novOk(d.novgo); S.tab = 'inicio'; S.sheet = { kind: 'nota', tool: 'mus' }; render(); return; }
  // La confirmación ignora toques en el primer segundo (el segundo toque de un doble toque)
  if (d.salsi !== undefined) { if (Date.now() - (S.sheet && S.sheet.at || 0) < 1000) return; const h = horDe(S.me, nowParts().day); S.sheet = null; return h && h.flex && !h.temporal ? (S.sheet = { kind: 'avance' }, render()) : doMark('salida', true); }
  if (d.avok !== undefined) { const v = ($('#av_tx') || {}).value || ''; S.sheet = null; return doMark('salida', v.trim() || ' '); }
  if (d.xyes !== undefined) { S.sheet = null; return doMark('extra'); }
  if (d.xnormal !== undefined) { S.sheet = null; return doMark('entrada', true); }
  if (d.logout !== undefined) { S.sheet = null; if (S.prueba) { salirPrueba(); return; } await pushForget(); stopListeners(); await signOut(auth); S.tab = 'inicio'; return; }
  if (d.pinchg !== undefined) { S.sheet = { kind: 'pin' }; render(); return; }
  if (d.pinsave !== undefined) {
    const o = $('#p_old').value, n = $('#p_new').value, n2 = $('#p_new2').value;
    if (!/^\d{4}$/.test(n)) { S.sheet.err = 'El PIN nuevo debe tener 4 números'; return render(); } if (n !== n2) { S.sheet.err = 'Los PIN nuevos no coinciden'; return render(); }
    S.busy = true; render();
    try { const u = auth.currentUser; await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, pw(o))); await updatePassword(u, pw(n)); S.busy = false; S.sheet = null; render(); toast('PIN actualizado'); }
    catch (er) { S.busy = false; S.sheet.err = 'Tu PIN actual no es correcto'; render(); }
    return;
  }
  // gestión
  if (d.unew !== undefined) { S.sheet = { kind: 'user', u: { role: 'asesora', dept: 'ventas', store: S.me.store === 'of' ? 'ut' : S.me.store, descanso: -1 }, pin: String(Math.floor(1000 + Math.random() * 9000)) }; S.sheet.u.horario = suggestHor(S.sheet.u.store); render(); return; }
  if (d.peroff !== undefined) { S.perOffAb = !S.perOffAb; S._keepScroll = true; render(); return; }
  if (d.uedit) { if (!isAdmin() && isSup(S.staff[d.uedit])) { toast('A Gerencia y fundadores solo los edita Gerencia'); return; } S.sheet = { kind: 'user', id: d.uedit, u: { ...S.staff[d.uedit] } }; render(); return; }
  if (d.usave !== undefined) return saveUser();
  // horas extra con autorización
  if (d.xpedir !== undefined) { S.sheet = { kind: 'xpedir' }; render(); return; }
  if (d.xpsave !== undefined) return xPedir();
  if (d.xok) return xDecidir(d.xok, true);
  if (d.xno) return xDecidir(d.xno, false);
  // primer ingreso
  if (d.onbpin !== undefined) return onbPin();
  if (d.onbnext !== undefined) { S.sheet.i = (S.sheet.i || 0) + 1; S.sheet.err = null; render(); return; }
  if (d.onbdatos !== undefined) return onbDatos();
  if (d.onbfin !== undefined) return onbFin();
  if (d.onbback !== undefined) { const sh = S.sheet; if ($('#o_cel')) sh.f = { ...(sh.f || {}), nc: $('#o_nc').value, cel: $('#o_cel').value, cum: $('#o_cum').value }; if ($('#o_bio')) sh.f = { ...(sh.f || {}), bio: $('#o_bio').value, gus: $('#o_gus').value }; sh.i = Math.max(0, (sh.i || 0) - 1); sh.err = null; render(); return; }
  if (d.onbedit !== undefined) {
    const sid = S.me.id, f = { bio: bioOf(sid), gus: gustosOf(sid), nc: S.me.nc || '' };
    try { const a = await getDoc(D('fichas', sid)); if (a.exists()) f.cel = a.data().cel; } catch (er) { }
    S.sheet = { kind: 'onb', i: 0, edit: true, f }; render(); return;
  }
  if (d.bulk !== undefined) { S.sheet = { kind: 'bulk', lista: faltanDeHoja() }; render(); return; }
  if (d.bulkok !== undefined) return bulkCrear();
  if (d.bulkcsv !== undefined) return bulkCsv();
  // equipos
  if (d.ptoconf !== undefined && canPtos() && !S.busy) { guardaPtos(ptoSinConf().map(p => [p.id, ptoOf(p)])); return; }
  if (d.tmp) { S.sheet = { kind: 'team', sid: d.tmp }; render(); return; }
  if (d.astore) { S.asigStore = d.astore; S.asigErr = null; render(); return; }
  if (d.acell) { const [sid, wd] = d.acell.split('|'); asigCell(sid, Number(wd)); return; }
  if (d.asend !== undefined) return asigEnviar();
  if (d.asdrop !== undefined) { if (S.asigDraft) delete S.asigDraft[S.asigStore]; S.asigErr = null; render(); return; }
  if (d.asfija !== undefined) { S.sheet = { kind: 'asfija' }; render(); return; }
  if (d.asfijasave !== undefined) return asfijaGuardar();
  if (d.asturnos) { S.sheet = { kind: 'asturnos', store: d.asturnos }; render(); return; }
  if (d.asturnossave !== undefined) return asturnosGuardar();
  if (d.assem) { const l0 = lunesDe(nowParts().day); S.sheet = { kind: 'assem', store: d.assem, lun: S.asigSem && S.asigSem >= l0 ? S.asigSem : l0 }; render(); return; }
  if (d.assemsave !== undefined) return assemGuardar();
  if (d.assemmv) { const l0 = lunesDe(nowParts().day), cur = S.asigSem && S.asigSem >= l0 ? S.asigSem : l0, nx = addDays(cur, 7 * Number(d.assemmv)); if (nx >= l0 && nx <= addDays(l0, 28)) S.asigSem = nx; S._keepScroll = true; render(); return; }
  if (d.aturno) { S.sheet = { kind: 'aturno', sid: d.aturno }; render(); return; }
  if (d.apers) { S.sheet = { kind: 'apers', sid: d.apers }; render(); return; }
  if (d.aptog !== undefined || d.apfill !== undefined) return apersAccion(d);
  if (d.apok !== undefined) return apersOk();
  if (d.aturnok) { const [sid, k] = d.aturnok.split('|'); asigTurno(sid, k); return; }
  if (d.asrota) return asigRotar(d.asrota);
  if (d.esnew !== undefined) { S.sheet = { kind: 'esnew' }; render(); return; }
  if (d.essave !== undefined) return esGuardar();
  if (d.estodos) { const xs = [...document.querySelectorAll(`[data-espick][data-st="${d.estodos}"]`)], on = !xs.every(x => x.checked); xs.forEach(x => { x.checked = on; }); if ($('#es_n')) $('#es_n').textContent = document.querySelectorAll('[data-espick]:checked').length; return; }
  if (d.tswap !== undefined) { S.sheet = { kind: 'tswap' }; render(); return; }
  if (d.tsave !== undefined) return tswapGuardar();
  if (d.tacepta) return tResponder(d.tacepta, true);
  if (d.tno) return tResponder(d.tno, false);
  if (d.hcok) return hcDecidir([d.hcok], true);
  if (d.hcno) return hcDecidir([d.hcno], false);
  if (d.hcall !== undefined) return hcDecidir(hcPend().map(c => c.id), true);
  if (d.tmsave !== undefined) return teamGuardar();
  // planilla
  if (d.plmes) { S.plMes = mesMove(S.plMes || nowParts().day.slice(0, 7), +d.plmes); render(); return; }
  if (d.plp) { if (!((S.plData || {})[S.plMes])) return; S.sheet = { kind: 'plpago', sid: d.plp, mes: S.plMes }; render(); return; }
  if (d.plsave !== undefined) return plGuardar();
  if (d.placc !== undefined) { S.sheet = { kind: 'placc', sids: [...((S.plAcc || {}).sids || [])], ver: [...((S.plAcc || {}).ver || [])] }; render(); return; }
  if (d.placcsave !== undefined) return plAccGuardar();
  if (d.plcod !== undefined) { S.sheet = { kind: 'plcod' }; render(); return; }
  if (d.plcodok !== undefined) return plCodGuardar();
  if (d.plcsv !== undefined) return plCsv();
  if (d.plfill) return plLlenar(d.plfill);
  if (d.plbono !== undefined) { if (!((S.plData || {})[S.plMes])) return; S.sheet = { kind: 'plbono', mes: S.plMes, sel: plGente(S.plMes).filter(p => !esSemanal(p) && !esBaja(p)).map(p => p.id) }; render(); return; }
  if (d.bonook !== undefined) return plBonoGuardar();
  if (d.bonotodos !== undefined) { const cs = [...document.querySelectorAll('[data-bonopick]')], on = !cs.every(x => x.checked); cs.forEach(x => { x.checked = on; }); e_bonoN(); return; }
  if (d.sempag) return plSemPagar(d.sempag, true);
  if (d.semnopag) return plSemPagar(d.semnopag, false);
  if (d.plsemir !== undefined) { const el = document.getElementById('plsem'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (d.upin !== undefined) return resetPin();
  if (d.uactive !== undefined) return toggleActive();
  if (d.ugps !== undefined) return toggleSinGps();
  if (d.commes) return comMover(d.commes);
  if (d.cmmes) { const m = new Date((S.cmMes || nowParts().day.slice(0, 7)) + '-15T12:00:00'); m.setMonth(m.getMonth() + (+d.cmmes)); const nm = m.toISOString().slice(0, 7); if (nm <= nowParts().day.slice(0, 7)) { S.cmMes = nm; render(); } return; }
  if (d.cmdes) { (async () => { try { await updateDoc(D('staff', d.cmdes), { hib: deleteField() }); delete S.staff[d.cmdes].hib; toast('Conexión quitada'); } catch (e) { console.error(e); toast('No se pudo guardar'); } render(); })(); return; }
  if (d.cmbusca !== undefined) { S.cmBusca = ($('#cm_q') || {}).value || ''; render(); return; }
  if (d.libre !== undefined) { S.sheet = { kind: 'libre', g: d.libre || null }; render(); return; }
  if (d.libreok !== undefined) return libreGuardar();
  if (d.hnew !== undefined) { S.sheet = { kind: 'hor' }; render(); return; }
  if (d.hedit) { S.sheet = { kind: 'hor', id: d.hedit, h: { ...S.horarios[d.hedit] } }; render(); return; }
  if (d.hsave !== undefined) return saveHor();
  if (d.hdel !== undefined) { S.sheet.del = true; render(); return; }
  if (d.hdelno !== undefined) { S.sheet.del = false; S.sheet.err = null; render(); return; }
  if (d.hdelok !== undefined) return delHor();
  if (d.snew !== undefined) { S.sheet = { kind: 'store' }; render(); return; }
  if (d.sedit) { S.sheet = { kind: 'store', id: d.sedit, s: { ...S.stores[d.sedit] } }; render(); return; }
  if (d.ssave !== undefined) return saveStore();
  if (d.smap !== undefined || d.sll !== undefined) {
    const sh = S.sheet; sh.s = { ...(sh.s || {}), n: $('#s_n').value, city: $('#s_c').value, mall: $('#s_m').checked, visQr: !!($('#s_vg') || {}).checked, radius: +$('#s_r').value || 150 };
    if (d.sll !== undefined) { const ll = parseLL($('#s_ll').value); if (!ll) { sh.err = 'No reconozco esas coordenadas. Ej.: 14.8347, -91.5181'; return render(); } sh.s.lat = ll.lat; sh.s.lng = ll.lng; sh.err = null; render(); toast('Ubicación puesta. Toca Guardar.'); return; }
    S.sheet = { kind: 'mapa', back: sh, lat: sh.s.lat, lng: sh.s.lng }; render(); openMap().catch(() => toast('No se pudo cargar el mapa. Revisa tu internet.')); return;
  }
  if (d.mok !== undefined) { if (!S.sheet.lat) return toast('Toca el mapa para poner el pin'); return closeMap(true); }
  if (d.mcancel !== undefined) return closeMap(false);
  if (d.mq !== undefined) {
    const q = $('#m_q').value.trim(); if (!q) return; const ll = parseLL(q); if (ll) return S.sheet.setLL && S.sheet.setLL(ll);
    try { const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=gt&q=' + encodeURIComponent(q)); const j = await r.json(); if (!j.length) return toast('No encontré ese lugar. Mueve el mapa a mano.'); S.sheet.setLL && S.sheet.setLL({ lat: +j[0].lat, lng: +j[0].lon }, 17); }
    catch (er) { toast('No se pudo buscar. Mueve el mapa a mano.'); } return;
  }
  if (d.sgeo !== undefined) {
    const sh = S.sheet; sh.s = { ...(sh.s || {}), n: $('#s_n').value, city: $('#s_c').value, mall: $('#s_m').checked, visQr: !!($('#s_vg') || {}).checked, radius: +$('#s_r').value || 150 };
    S.busy = true; render(); const g = await geo(); S.busy = false;
    if (!g.ok) { sh.err = 'No se pudo leer tu ubicación. Activa el GPS y da permiso.'; return render(); }
    sh.s.lat = g.lat; sh.s.lng = g.lng; sh.err = null; render(); toast(`Ubicación tomada (precisión ${g.acc} m). Toca Guardar.`); return;
  }
  if (d.cnew !== undefined) { if (!pideDesc(S.me)) return; S.sheet = { kind: 'cambio' }; render(); return; }
  if (d.cnew2 !== undefined) { S.sheet = { kind: 'cambio', other: true }; render(); return; }
  if (d.csave !== undefined) return saveCambio();
  if (d.pnew !== undefined) { S.sheet = { kind: 'permiso' }; render(); return; }
  if (d.gcalsave !== undefined) { const id = ($('#gcal_id').value || '').trim(); if (id && !/^[^\s@]+@[^\s@]+$/.test(id)) { toast('Ese ID no parece válido'); return; } try { await setDoc(D('meta', 'calendario'), { id, estado: 'pendiente', msg: '' }, { merge: true }); toast(id ? 'Calendario guardado' : 'Calendario desconectado'); } catch (er) { toast('No se pudo guardar'); } return; }
  if (d.pnew2 !== undefined) { S.sheet = { kind: 'permiso', other: true }; render(); return; }
  if (d.pday) { permKeep(S.sheet); S.sheet.day = d.pday; S.sheet.err = null; render(); return; }
  if (d.pmot) { permKeep(S.sheet); S.sheet.mot = d.pmot; S.sheet.err = null; render(); return; }
  if (d.pdur !== undefined) { const sh = S.sheet; permKeep(sh); sh.err = null; if ((d.pdur || '').startsWith('h-')) { sh.medio = 'horas'; sh.hmode = d.pdur.slice(2); } else { sh.medio = d.pdur || null; sh.hmode = null; } render(); return; }
  if (d.psave !== undefined) return savePermiso();
  if (d.canul) { if (!confirmAnul()) return; try { await updateDoc(D('cambios', d.canul), { estado: 'anulado', decidedBy: S.me.id }); toast('Anulado: ya no cuenta y se quita del calendario'); } catch (er) { toast('No se pudo anular'); } return; }
  if (d.cok || d.cno) { try { await updateDoc(D('cambios', d.cok || d.cno), { estado: d.cok ? 'aprobado' : 'rechazado', decidedBy: S.me.id }); toast(d.cok ? 'Aprobado' : 'Rechazado'); } catch (er) { toast('No se pudo guardar'); } return; }
  // red social
  if (d.bell !== undefined) return openBell();
  if (d.bopen) return bellOpen(d.bopen);
  if (d.com) return openComs(d.com, !!d.cf);
  if (d.csend !== undefined) return sendCom();
  if (d.creply) { const el = $('#c_tx'); if (el) { const tag = '@' + handle(d.creply) + ' '; if (!el.value.startsWith(tag)) el.value = tag + el.value; el.focus(); el.setSelectionRange(el.value.length, el.value.length); } return; }
  if (d.cdel) { if (!confirmDel()) return; return delCom(d.cdel); }
  if (d.seen) { S.sheet = { kind: 'seen', id: d.seen }; render(); cargarVistos(d.seen); return; }
  if (d.prof) return openProf(d.prof);
  if (d.pback !== undefined) { const b = S.sheet && S.sheet.back; if (b && b.kind === 'coms') return openComs(b.id); S.sheet = b || null; render(); return; }
  if (d.gopost) return goPost(d.gopost);
  if (d.preco) { S.sheet = { kind: 'reco', cat: 'atencion', to: d.preco }; render(); return; }
  if (d.menpick) {
    const m = S._men; if (!m || !document.body.contains(m.el)) return; const el = m.el, ins = '@' + handle(d.menpick) + ' ';
    el.value = el.value.slice(0, m.at) + ins + el.value.slice(m.at + m.len); const pos = m.at + ins.length; el.focus(); el.setSelectionRange(pos, pos);
    S._men = null; const box = el.parentElement.querySelector('.mensug'); if (box) box.innerHTML = ''; el.dispatchEvent(new Event('input', { bubbles: true })); return;
  }
  if (d.tbg !== undefined) { const sh = S.sheet, el = $('#t_tx'); sh.tx = el ? el.value : sh.tx; sh.bg = +d.tbg; render(); setTimeout(() => { const i = $('#t_tx'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); return; }
  if (d.tpub !== undefined) return pubTexto();
  if (d.pushon !== undefined) { const ok = await pushToken(true); toast(ok ? '🔔 Listo: te avisaremos aunque la app esté cerrada' : (window.Notification && Notification.permission === 'denied') ? 'Los avisos quedaron bloqueados. Actívalos en los ajustes del navegador.' : 'No se pudieron activar los avisos en este celular'); S._keepScroll = true; render(); return; }
  if (d.pushno !== undefined) { try { localStorage.setItem('rp_pushno', String(Date.now() + 7 * 864e5)); } catch (er) { } S._keepScroll = true; render(); return; }
  // muro
  if (d.crear !== undefined) { S.sheet = { kind: 'crear' }; render(); return; }
  if (d.crear2 === 'video') { S.sheet = { kind: 'texto', vmode: true }; render(); setTimeout(() => { const i = $('#t_tx'); i && i.focus(); }, 60); return; }
  if (d.vplay) return vidPlay(d.vplay, t);
  if (d.crear2 === 'texto') { S.sheet = { kind: 'texto' }; render(); setTimeout(() => { const i = $('#t_tx'); i && i.focus(); }, 60); return; }
  if (d.crear2) { S.sheet = d.crear2 === 'anuncio' ? { kind: 'anuncio', aud: role() === 'encargada' ? S.me.store : 'all' } : d.crear2 === 'foto' ? { kind: 'foto', tag: FTAGS[0], store: S.me.store } : { kind: 'reco', cat: 'atencion' }; render(); return; }
  if (d.apub !== undefined) {
    const tx = $('#a_tx').value.trim(), aud = role() === 'encargada' ? S.me.store : $('#a_aud').value; S.sheet.tx = tx; S.sheet.aud = aud;
    if (tx.length < 4) { S.sheet.err = 'Escribe el anuncio'; return render(); }
    const men = mentionsIn(tx); S.busy = true; render(); try { const ref = await addDoc(C('posts'), { kind: 'anuncio', by: S.me.id, tx, men, aud, at: serverTimestamp(), likedBy: {} }); S.busy = false; S.sheet = null; S.tab = 'inicio'; render(); toast('Anuncio publicado 📣'); avisar(men.map(to => ({ to, type: 'mention', post: ref.id, tx }))); } catch (er) { console.error(er); S.busy = false; S.sheet.err = 'No se pudo publicar'; render(); } return;
  }
  if (d.ftag) { readFoto(); S.sheet.tag = d.ftag; render(); if (d.ftag === 'otro') setTimeout(() => { const i = $('#f_tagx'); i && i.focus(); }, 50); return; }
  if (d.fpub !== undefined) {
    const sh = S.sheet; readFoto(); sh.cap = sh.cap.trim();
    if (!sh.img) { sh.err = 'Elige una foto'; return render(); }
    if (sh.store === 'fuera' && (sh.lugar || '').trim().length < 3) { sh.err = 'Escribe dónde fue la actividad'; return render(); }
    if (sh.tag === 'otro' && !(sh.tagx || '').trim()) { sh.err = 'Escribe la etiqueta'; return render(); }
    const tag = sh.tag === 'otro' ? '✏️ ' + sh.tagx.trim() : sh.tag;
    S.busy = true; render(); try { await addDoc(C('posts'), { kind: 'foto', by: S.me.id, img: sh.img, tag, tx: sh.cap, store: sh.store || S.me.store, ...(sh.store === 'fuera' ? { lugar: sh.lugar.trim() } : {}), at: serverTimestamp(), likedBy: {} }); S.busy = false; S.sheet = null; S.tab = 'inicio'; render(); toast('Foto compartida'); } catch (er) { console.error(er); S.busy = false; sh.err = 'No se pudo publicar'; render(); } return;
  }
  if (d.rpick) { S.sheet.tx = $('#r_tx').value; S.sheet.to = d.rpick; render(); return; }
  if (d.rcat) { S.sheet.tx = $('#r_tx').value; S.sheet.cat = d.rcat; render(); return; }
  if (d.rpub !== undefined) {
    const sh = S.sheet; sh.tx = $('#r_tx').value.trim();
    if (!sh.to) { sh.err = 'Elige a quién reconocer'; return render(); } if (sh.tx.length < 6) { sh.err = 'Cuenta en una frase qué hizo'; return render(); }
    S.busy = true; render(); try { const ref = await addDoc(C('posts'), { kind: 'reco', by: S.me.id, to: sh.to, cat: sh.cat, tx: sh.tx, at: serverTimestamp(), likedBy: {} }); S.busy = false; S.sheet = null; S.tab = 'inicio'; render(); toast(`👏 Reconociste a ${first(P(sh.to).n)}`); avisar([{ to: sh.to, type: 'reco', post: ref.id, tx: sh.tx }]); } catch (er) { console.error(er); S.busy = false; sh.err = 'No se pudo publicar'; render(); } return;
  }
  if (d.lmore) { S.ligaOpen = S.ligaOpen === d.lmore ? null : d.lmore; repaintPost(d.lmore); return; }
  // Toque corto: ❤️ (o quita tu reacción). Mantener presionado abre la barra de reacciones (ver rxHold abajo)
  // Botón 😊+: abre la barra de reacciones con un toque (en iPhone mantener presionado no siempre funciona)
  if (d.rx) { if (RXH.skip) { RXH.skip = false; return; } const it = S.posts.find(x => x.id === d.rx); if (!it) return; const cur = rxOf((it.likedBy || {})[S.me.id]); return ponerRx(d.rx, cur || RX[0][0]); }
  if (d.rxe) { return ponerRx(d.rxp, d.rxe); }
  if (d.like) { const it = S.posts.find(x => x.id === d.like), on = !(it.likedBy || {})[S.me.id]; const lb = { ...(it.likedBy || {}) }; if (on) lb[S.me.id] = true; else delete lb[S.me.id]; it.likedBy = lb; S._keepScroll = true; render(); try { await updateDoc(D('posts', d.like), { likedBy: lb }); } catch (er) { console.error(er); } return; }
  if (d.clap) { const it = S.posts.find(x => x.id === d.clap); it.claps = (it.claps || 0) + 1; S._keepScroll = true; render(); toast('👏 Aplaudiste'); try { await updateDoc(D('posts', d.clap), { claps: it.claps }); } catch (er) { } return; }
  if (d.pdel) { S.sheet = { kind: 'pmenu', id: d.pdel }; render(); return; }
  if (d.pdelok) { const id = d.pdelok; if (S.sheet && S.sheet.kind === 'pmenu') { S.sheet = { kind: 'pmenu', id, seguro: true }; render(); return; } return; }
  if (d.pdelsi) { const id = d.pdelsi; S.sheet = null; render(); try { await deleteDoc(D('posts', id)); toast('Publicación borrada'); } catch (er) { toast('No se pudo borrar'); } return; }
  if (d.note) { S.sheet = d.note === S.me.id ? { kind: 'nota' } : ((S.notes[d.note] || {}).tx ? { kind: 'vernota', id: d.note } : null); { const n9 = S.notes[d.note] || {}, mm = n9.tx && Date.now() - tsMs(n9.at) < 864e5 && n9.mus; if (mm) tocarMusica(mm, musRefresh); } render(); if (d.note === S.me.id) setTimeout(() => { const i = $('#n_tx'); notaAlto(i); i && i.focus(); }, 50); return; }
  if (d.mbuscar !== undefined) { S.sheet.msearch = true; $('#mbox').innerHTML = musBox(); const i = $('#m_q'); i && i.focus(); return; }
  if (d.mpick !== undefined) { const m = (S.sheet.mlist || [])[+d.mpick]; if (!m) return; S.sheet.mus = m; S.sheet.msearch = false; tocarMusica(m, musRefresh); $('#mbox').innerHTML = musBox(); notaRefresh(); return; }
  if (d.mquit !== undefined) { pararMusica(); S.sheet.mus = null; $('#mbox').innerHTML = musBox(); notaRefresh(); return; }
  if (d.mplay !== undefined) { const m = S.sheet && (S.sheet.kind === 'vernota' ? (S.notes[S.sheet.id] || {}).mus : S.sheet.mus); tocarMusica(m, musRefresh); return; }
  if (d.ntool) { const sh = S.sheet; sh.tool = sh.tool === d.ntool ? null : d.ntool; document.querySelectorAll('[data-ntool]').forEach(x => x.classList.toggle('on', x.dataset.ntool === sh.tool)); const pn = $('#npanel'); if (pn) pn.innerHTML = notaPanel(); if (sh.tool === 'mus' && !sh.mus) { const i = $('#m_q'); i && i.focus(); } return; }
  if (d.nemo) { const i = $('#n_tx'); if (i.value.length + d.nemo.length <= 60) i.value = (i.value + ' ' + d.nemo).trim(); i.dispatchEvent(new Event('input', { bubbles: true })); return; }
  if (d.nsave !== undefined) { const mus = S.sheet && S.sheet.mus; let v = $('#n_tx').value.replace(/\s+/g, ' ').trim(); if (!v && mus) v = '🎵'; if (!v) return toast('Escribe tu nota o agrega música'); try { const same = (S.notes[S.me.id] || {}).tx === v.slice(0, 60); pararMusica(); await setDoc(D('notes', S.me.id), { tx: v.slice(0, 60), at: Date.now(), mus: mus || deleteField(), ...(same ? {} : { rx: deleteField() }) }, { merge: true }); S.sheet = null; render(); toast('Nota compartida · dura 24 horas'); } catch (er) { toast('No se pudo guardar'); } return; }
  if (d.nrx) { const id = S.sheet && S.sheet.id, n = id && S.notes[id]; if (!n) return;
    const off = (n.rx || {})[S.me.id] === d.nrx, rx = { ...(n.rx || {}) }; if (off) delete rx[S.me.id]; else rx[S.me.id] = d.nrx; n.rx = rx; render();
    try { await updateDoc(D('notes', id), { [`rx.${S.me.id}`]: off ? deleteField() : d.nrx }); if (!off) toast(`Reaccionaste ${d.nrx} a la nota de ${first(dirP(id).n)}`); } catch (er) { console.error(er); toast('No se pudo reaccionar. Revisa tu internet.'); }
    return; }
  if (d.bio !== undefined) { S.sheet = { kind: 'bio' }; render(); setTimeout(() => { const i = $('#b_tx'); i && i.focus(); }, 50); return; }
  if (d.bsave !== undefined || d.bdel !== undefined) { const v = d.bdel !== undefined ? '' : $('#b_tx').value.trim().slice(0, 80);
    try { await setDoc(D('notes', S.me.id), { bio: v || deleteField() }, { merge: true }); S.notes[S.me.id] = { ...(S.notes[S.me.id] || {}), bio: v }; S.sheet = null; render(); toast(v ? 'Frase guardada ✨' : 'Frase quitada'); } catch (er) { console.error(er); toast('No se pudo guardar'); } return; }
  if (d.ndel !== undefined) { try { await setDoc(D('notes', S.me.id), { tx: deleteField(), at: deleteField(), rx: deleteField(), mus: deleteField() }, { merge: true }); S.sheet = null; render(); } catch (er) { } return; }
  if (d.nhide !== undefined) { try { await deleteDoc(D('notes', S.sheet.id)); S.sheet = null; render(); toast('Nota ocultada'); } catch (er) { toast('No se pudo ocultar'); } return; }
  if (d.story) return openProf(d.story);
});
function repaintPost(id) {
  const el = document.querySelector(`article[data-post="${id}"]`), it = S.posts.find(x => x.id === id);
  if (el && it) el.outerHTML = postCard(it);
  observeSeen();
}
// Tocar fuera de la barra de reacciones la cierra
document.addEventListener('pointerdown', e => { if (e.target.closest('[data-menpick]')) e.preventDefault(); });
document.addEventListener('pointerdown', e => { if (S.rxOpen && !e.target.closest('.rxwrap')) { const id = S.rxOpen; S.rxOpen = null; repaintPost(id); } });
function readFoto() { const sh = S.sheet, v = id => $('#' + id) ? $('#' + id).value : undefined; if (v('f_cap') !== undefined) sh.cap = v('f_cap'); if (v('f_st') !== undefined) sh.store = v('f_st'); if (v('f_lugar') !== undefined) sh.lugar = v('f_lugar'); if (v('f_tagx') !== undefined) sh.tagx = v('f_tagx'); }
// Lee coordenadas escritas o un enlace largo de Google Maps
function parseLL(t) {
  t = decodeURIComponent(t || '');
  const pats = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /[?&](?:q|ll|query|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/];
  for (const r of pats) { const m = t.match(r); if (m) { const lat = +m[1], lng = +m[2]; if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng }; } }
  return null;
}
let leafletP = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletP) leafletP = new Promise((res, rej) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'leaflet/leaflet.css'; document.head.appendChild(l); const sc = document.createElement('script'); sc.src = 'leaflet/leaflet.js'; sc.onload = () => res(window.L); sc.onerror = rej; document.head.appendChild(sc); });
  return leafletP;
}
let MAP = null;
async function openMap() {
  const sh = S.sheet, L = await loadLeaflet(); if (!$('#map')) return;
  const c = sh.lat ? [sh.lat, sh.lng] : [14.8347, -91.5181];
  MAP = L.map('map', { zoomControl: true }).setView(c, sh.lat ? 18 : 13);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(MAP);
  L.Icon.Default.imagePath = 'leaflet/images/';
  const mk = L.marker(c, { draggable: true }).addTo(MAP), circ = L.circle(c, { radius: sh.back.s.radius || 150, color: '#f400a1', weight: 1, fillOpacity: .12 }).addTo(MAP);
  const set = ll => { sh.lat = ll.lat; sh.lng = ll.lng; mk.setLatLng(ll); circ.setLatLng(ll); const e = $('#m_ll'); if (e) e.textContent = `${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}`; };
  MAP.on('click', e => set(e.latlng)); mk.on('dragend', () => set(mk.getLatLng()));
  sh.setLL = (ll, z) => { set(ll); MAP.setView([ll.lat, ll.lng], z || 18); };
  setTimeout(() => MAP && MAP.invalidateSize(), 200);
}
function closeMap(save) {
  const sh = S.sheet, back = sh.back;
  if (save && sh.lat) { back.s.lat = sh.lat; back.s.lng = sh.lng; back.err = null; }
  if (MAP) { MAP.remove(); MAP = null; }
  S.sheet = back; render(); if (save && sh.lat) toast('Ubicación elegida. Toca Guardar.');
}
let anulArm = 0; function confirmAnul() { if (Date.now() - anulArm < 3000) return true; anulArm = Date.now(); toast('Toca otra vez para anular'); return false; }
let delArm = 0; function confirmDel() { if (Date.now() - delArm < 3000) return true; delArm = Date.now(); toast('Toca otra vez para borrar'); return false; }
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'whoq') { S.q = t.value; filterWho(); }
  if (t.id === 'm_q' && S.sheet) { musBuscar(t.value); }
  if (t.id === 'm_s' && S.sheet && S.sheet.mus) { const v = +t.value; S.sheet.mus = { ...S.sheet.mus, s: v }; t.style.setProperty('--v', v / MUS_MAX * 100 + '%'); const l = $('#m_st'); if (l) l.textContent = musParteTx(v); musInicio(S.sheet.mus, v, musRefresh); }
  if (t.id === 'n_tx') { const c = $('#ncount'); if (c) c.textContent = t.value.length + '/60'; S.sheet.tx = t.value; notaAlto(t); }
  if (t.classList.contains('pinin')) t.value = t.value.replace(/\D/g, '').slice(0, 4);
  if (t.dataset && t.dataset.men !== undefined) menSuggest(t);
  if (t.id === 'c_tx') { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; }
  if (t.id === 't_tx' && S.sheet) { const sh = S.sheet, big = sh.bg && t.value.length <= TBG_MAX; sh.tx = t.value; t.className = `fin ttx ${big ? 'tbg tb' + sh.bg : ''}`; const hh = $('#tbgh'); if (hh) hh.textContent = sh.bg && !big ? 'El fondo de color es para textos cortos' : ''; const tv = $('#tvid'); if (tv) tv.innerHTML = vidHint(sh); }
  if (t.id === 'u_pt') { const P = PUESTOS[t.value], r = P && ROLES[P.role]; $('#u_r').value = P ? P.role : ''; $('#u_rd').textContent = r ? r.d : ''; const dp = $('#u_d'); if (dp && P && P.dept) dp.value = P.dept; const of = $('#u_ofi'); if (of) of.style.display = t.value === 'oficina' ? '' : 'none';
    const us = $('#u_s'), mv = $('#u_mov');
    if (P && us && !lugarOk(t.value, us.value)) {
      if (ptoDeTienda(t.value)) { if (!us.querySelector('option[value=""]')) us.insertAdjacentHTML('afterbegin', opt('', '— Elige la tienda —', '')); us.value = ''; }
      else us.value = 'of';
      us.dispatchEvent(new Event('change', { bubbles: true }));
      if (mv) { mv.innerHTML = movTxt(t.value, us.value); mv.style.display = ''; }
    } }
});
// Planilla estilo Excel: Enter baja a la misma columna de la fila siguiente; Escape deshace lo escrito
document.addEventListener('keydown', e => {
  const t = e.target; if (!t.classList || !t.classList.contains('plc')) return;
  const colNav = sel => { if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const col = [...document.querySelectorAll(sel)], nx = col[col.indexOf(t) + (e.key === 'ArrowUp' ? -1 : 1)]; nx ? (nx.focus(), nx.select()) : t.blur(); } };
  if (t.dataset.plsal) return colNav('[data-plsal]');
  if (t.dataset.pldia) return colNav('[data-pldia]');
  if (t.dataset.plw) { const [sid, wk, f] = t.dataset.plw.split('|'); if (e.key === 'Escape') { const x = (semFila(S.plMes, sid)[wk] || {})[f]; t.value = x == null ? '' : f === 'd' ? x : QZ(x).slice(1); t.blur(); return; } return colNav(`[data-plw$="|${f}"]`); }
  if (e.key === 'Escape') { const [sid, k] = t.dataset.plc.split('|'), r = plFila(S.plMes, sid), x = k === 'nx' ? r.nx : gv(r, k); t.value = k === 'nx' ? (x || '') : x == null ? '' : QZ(x).slice(1); t.blur(); return; }
  if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault(); const k = t.dataset.plc.split('|')[1], col = [...document.querySelectorAll(`.plc[data-plc$="|${k}"]`)], i = col.indexOf(t);
  const nx = col[i + (e.key === 'ArrowUp' ? -1 : 1)]; if (nx) { nx.focus(); nx.select(); } else t.blur();
});
// Al entrar a una celda se selecciona lo escrito (como Excel); el clic no quita la selección
let plSel = null;
document.addEventListener('focusin', e => { const t = e.target; if (t.classList && t.classList.contains('plc')) { try { t.select(); } catch (er) { } plSel = t; } });
document.addEventListener('mouseup', e => { if (plSel && e.target === plSel) e.preventDefault(); plSel = null; }, true);
document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (S._plPend && !(a && a.classList && a.classList.contains('plc'))) { S._plPend = false; rerender(); } }, 50));
document.addEventListener('keydown', e => { if (e.target.id === 'c_tx' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendCom(); } });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.classList && t.classList.contains('plc')) return t.dataset.plsal ? plSalario(t) : t.dataset.pldia ? plDia(t) : t.dataset.plw ? plSem(t) : plCelda(t);
  if (t.id === 'u_hib') return hibGuardar(t.value);
  if (t.dataset && t.dataset.cmaj) return cmGuardar(t.dataset.cmaj, t.value);
  if (t.dataset && t.dataset.cmcon) return cmConectar(t.dataset.cmcon, t.value);
  if (t.id === 'h_delto' && S.sheet) S.sheet.delTo = t.value;
  if (t.dataset && t.dataset.ptosel) { const p = S.staff[t.dataset.ptosel]; if (p && ptoEditable(p) && ptoOpciones().includes(t.value)) {
      // Cambia de puesto y de lugar a la vez (p. ej. asesora → Oficina): se abre su ficha para confirmar dónde trabaja
      if (isAdmin() && !lugarOk(t.value, p.store)) { const store = ptoDeTienda(t.value) ? '' : 'of'; S.sheet = { kind: 'user', id: p.id, u: { ...p, pto: t.value, store, horario: store ? suggestHor(store) : p.horario }, mov: true }; render(); return; }
      guardaPtos([[p.id, t.value]]);
    } return; }
  if (t.id === 'as_desde') { S.asigDesde = t.value; S.asigErr = null; S._keepScroll = true; render(); }
  if (t.id === 'as_fecha') S.asigFecha = t.value;
  if (t.id === 'ap_cp' && t.value) return apersAccion({ apcp: t.value });
  if (t.id === 'ts_d' && S.sheet) { S.sheet.dia = t.value; S.sheet.con = null; render(); }
  if (t.dataset && t.dataset.bonopick) e_bonoN();
  if (t.dataset && t.dataset.espick && $('#es_n')) $('#es_n').textContent = document.querySelectorAll('[data-espick]:checked').length;
  if (t.id === 'u_s') { const h = $('#u_h'); if (h) h.value = suggestHor(t.value); const of = esOficina({ store: t.value }), a = $('#u_hbox'), n = $('#u_htda'); if (a) a.style.display = of ? '' : 'none'; if (n) n.style.display = of ? 'none' : ''; const mv = $('#u_mov'), pt = $('#u_pt'); if (mv && mv.style.display !== 'none' && pt) mv.innerHTML = movTxt(pt.value, t.value); }
  if (t.id === 'c_sid' || t.id === 'p_sid') { S.sheet.sid = t.value; render(); }
  if ((t.id === 'p_de' || t.id === 'p_a') && S.sheet && S.sheet.kind === 'permiso') { permKeep(S.sheet); render(); }
  if (t.id === 'p_cal' && S.sheet && S.sheet.kind === 'permiso' && t.value) {
    const sh = S.sheet, who = sh.other ? S.staff[sh.sid] : S.me; permKeep(sh);
    if (who && !worksOn(who, horP(who), t.value, S.cambios)) { sh.err = `${sh.other ? 'No trabaja' : 'No trabajas'} el ${niceDate(t.value)} (es ${sh.other ? 'su' : 'tu'} descanso): elige otro día`; return render(); }
    sh.day = t.value; sh.err = null; sh._pcalVer = true; render();
  }
  if (t.id === 'p_day' && S.sheet) { S.sheet.day = t.value; if ($('#p_mot')) S.sheet.mot = $('#p_mot').value; if ($('#p_de')) S.sheet.desde = $('#p_de').value; if ($('#p_a')) S.sheet.hasta = $('#p_a').value; render(); }
  if (t.id === 'h_flex' || t.id === 'h_fi') { const sh = S.sheet; sh.h = { ...(sh.h || { ini: '08:00', fin: '17:00', lunch: 0, dias: [1, 2, 3, 4, 5, 6], tol: 5 }), n: $('#h_n').value, flex: $('#h_flex').checked, flexIni: $('#h_fi') ? $('#h_fi').checked : true }; render(); }
  if (t.id === 'f_st') { readFoto(); render(); if (t.value === 'fuera') setTimeout(() => { const i = $('#f_lugar'); i && i.focus(); }, 50); }
  if (t.dataset && t.dataset.photo !== undefined && t.files[0]) {
    try { const img = await compress(t.files[0], 200, .82); await updateDoc(D('directory', S.me.id), { photo: img }); S.me.photo = img; const d = S.dir.find(x => x.id === S.me.id); if (d) d.photo = img; render(); toast('¡Listo! Tu foto ya se ve en el equipo 📸'); }
    catch (er) { console.error(er); toast('No se pudo subir la foto'); }
  }
  if (t.dataset && t.dataset.fotoimg !== undefined && t.files[0]) {
    try { S.sheet.cap = $('#f_cap').value; S.sheet.img = await compress(t.files[0], 900, .72); S.sheet.err = null; render(); } catch (er) { toast('No se pudo leer la foto'); }
  }
});
// Si hay una versión nueva publicada, se carga sola (al volver a la app o cada 5 minutos)
const MI_VERSION = (document.querySelector('meta[name="rp-version"]') || {}).content || '';
async function revisarVersion() {
  if (!MI_VERSION || EMU) return;
  try {
    const r = await fetch('version.json?n=' + Date.now(), { cache: 'no-store' }); const { v } = await r.json();
    if (v && v !== MI_VERSION && !(document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) && !S.busy && !S.sheet) {
      try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch (e) { }
      location.reload();
    }
  } catch (e) { }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) revisarVersion(); });
setInterval(revisarVersion, 5 * 60e3); setTimeout(revisarVersion, 4000);
// Al volver a la app (otra hora del día), refresca la vista
document.addEventListener('visibilitychange', () => { if (!document.hidden) { rerender(); markVisto(); healDay(); } });
setInterval(() => { if (S.me && S.listenDay && nowParts().day !== S.listenDay) startListeners(); rerender(); checkBadges(); healDay(); }, 60000);
if ('serviceWorker' in navigator && !EMU) navigator.serviceWorker.register('sw.js').catch(() => { });
// Enlaces de los avisos: ?p=publicación (&c=1 abre los comentarios) o ?b=1 (campanita)
(() => { const q = new URLSearchParams(location.search); if (q.get('p') || q.get('b')) S.deep = { p: q.get('p'), c: q.get('c') === '1', b: q.get('b') === '1' }; if (q.get('v')) S.deep = { v: q.get('v') }; })();
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { const o = e.data && e.data.open; if (o) { S.deep = { p: o.p, c: o.c === '1', b: o.b === '1' }; handleDeep(); } });
window.__S = S;
boot();
