// Catálogos y reglas de negocio de Rosita Talento
export const ROLES = {
  admin:     { l: 'Gerencia',            d: 'Ve y administra todo: personal, horarios, tiendas y descansos' },
  fundador:  { l: 'Fundadores',          d: 'Ven quién llegó y publican anuncios' },
  jefe:      { l: 'Jefe de área',        d: 'Aprueba cambios de descanso de su departamento, publica anuncios y reconoce' },
  sistemas:  { l: 'Sistemas',            d: 'Crea usuarios, restablece PINs, publica anuncios y fotos y reconoce' },
  encargada: { l: 'Encargada de tienda', d: 'Publica fotos y anuncios en su tienda y reconoce a su equipo' },
  asesora:   { l: 'Asesora de ventas',   d: 'Marca entrada y salida, publica y participa en el muro' },
  apoyo:     { l: 'Apoyo / oficina',     d: 'Marca entrada y salida y publica en el muro' }
};
export const ROLE_ORDER = ['admin', 'fundador', 'jefe', 'sistemas', 'encargada', 'asesora', 'apoyo'];

// Puesto real de cada persona en la empresa (Gestión → Puestos). Cada puesto lleva su rol en la app, su área (dept) y cómo se le paga.
// pago 'semanal' = por día trabajado, semana por semana (el resto va por quincena). ventas: lo asigna también la jefa de Ventas.
// alto: solo Gerencia lo da o lo quita. noMarca: no marca entrada ni salida (como Gerencia y fundadores).
export const PUESTOS = {
  encargada:    { l: 'Encargada de tienda', role: 'encargada', dept: 'ventas', ventas: true },
  asesora:      { l: 'Asesora de ventas', role: 'asesora', dept: 'ventas', ventas: true },
  marsab:       { l: 'Asesora de martes y sábado', role: 'asesora', dept: 'ventas', ventas: true, pago: 'semanal' },
  oficina:      { l: 'Oficina', role: 'apoyo' },
  auxiliar:     { l: 'Auxiliar contable', role: 'apoyo', dept: 'contabilidad' },
  contadora:    { l: 'Contadora general', role: 'jefe', dept: 'contabilidad', alto: true },
  jventas:      { l: 'Jefa de Ventas', role: 'jefe', dept: 'ventas', alto: true },
  jmercadeo:    { l: 'Jefe de Mercadeo', role: 'jefe', dept: 'mercadeo', alto: true },
  joperaciones: { l: 'Jefe de Operaciones', role: 'jefe', dept: 'operaciones', alto: true },
  sistemas:     { l: 'Sistemas', role: 'sistemas', alto: true },
  planilla:     { l: 'Administradora de planilla', role: 'apoyo', dept: 'gerencia', alto: true, noMarca: true },
  administrador:{ l: 'Administrador', role: 'admin', dept: 'gerencia', alto: true },
  fundador:     { l: 'Fundadores', role: 'fundador', dept: 'gerencia', alto: true }
};
export const PUESTOS_TIENDA = ['encargada', 'asesora', 'marsab'];
export const PUESTOS_OFICINA = ['oficina', 'auxiliar'];

export const DEPTS = { ventas: 'Ventas', mercadeo: 'Mercadeo', contabilidad: 'Contabilidad', operaciones: 'Operaciones', gerencia: 'Gerencia' };

export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DIAS_C = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// Tiendas iniciales (se pueden editar en Gestión → Tiendas)
export const STORES_SEED = [
  { id: 'of', n: 'Oficina', city: 'Salcajá', mall: false, order: 0 },
  { id: 'ut', n: 'Utz Ulew', city: 'Quetzaltenango', mall: true, order: 1 },
  { id: 'cc', n: 'Metroplaza', city: '4 Caminos', mall: true, order: 2 },
  { id: 'la', n: 'Los Altos', city: 'Totonicapán', mall: true, order: 3 },
  { id: 'pr', n: 'Pradera', city: 'Chimaltenango', mall: true, order: 4 },
  { id: 're', n: 'Regalo', city: 'Mercado Salcajá', mall: false, order: 5 },
  { id: 'be', n: 'Bendición', city: 'Mercado Salcajá', mall: false, order: 6 },
  { id: 'fe', n: 'Fe', city: 'Mercado Salcajá', mall: false, order: 7 },
  { id: 'am', n: 'Amor', city: 'Mercado Salcajá', mall: false, order: 8 },
  { id: 'gr', n: 'Gracia', city: 'Mercado Salcajá', mall: false, order: 9 },
  { id: 'bo', n: 'Bondad', city: 'Mercado Salcajá', mall: false, order: 10 },
  { id: 'mi', n: 'Misericordia', city: 'Mercado Salcajá', mall: false, order: 11 },
  { id: 'fi', n: 'Fidelidad', city: 'Mercado Salcajá', mall: false, order: 12 },
  { id: 'ol', n: 'On line', city: 'Oficina Salcajá', mall: false, order: 13 }
];

// Horarios de ejemplo: ajústalos a los reales en Gestión → Horarios
export const HORARIOS_SEED = [
  { id: 'h-mercado', n: 'Mercado Salcajá', ini: '08:00', fin: '17:00', lunch: 0, dias: [0, 1, 2, 3, 4, 5, 6], tol: 5 },
  { id: 'h-centro', n: 'Centro comercial', ini: '10:00', fin: '20:00', lunch: 0, dias: [0, 1, 2, 3, 4, 5, 6], tol: 5 },
  { id: 'h-oficina', n: 'Oficina', ini: '08:00', fin: '17:00', lunch: 60, dias: [1, 2, 3, 4, 5, 6], tol: 5 },
  { id: 'h-marsab', n: 'Martes y sábado', ini: '08:00', fin: '17:00', lunch: 0, dias: [2, 6], tol: 5 }
];

// Arranque oficial del marcaje: antes de esta fecha todo es de práctica (no cuenta en rachas, planilla ni reportes)
export const INICIO_OFICIAL = '2026-12-14';
// Horario temporal "Solo entrada y salida": sin hora fija ni tardanzas, mientras se asignan los horarios reales
export const H_LIBRE = 'h-libre';
export const H_LIBRE_DOC = { n: 'Solo entrada y salida (temporal)', flex: true, flexIni: false, temporal: true, ini: '08:00', fin: '17:00', lunch: 0, dias: [0, 1, 2, 3, 4, 5, 6], tol: 5 };

export const RCATS = [['atencion', '💖', 'Atención al cliente'], ['equipo', '🤝', 'Trabajo en equipo'], ['venta', '💰', 'Venta destacada'], ['orden', '✨', 'Tienda impecable'], ['inicia', '🚀', 'Iniciativa'], ['puntual', '⏰', 'Puntualidad']];
export const FTAGS = ['🪟 Vitrina', '🆕 Llegó producto', '✨ Tienda lista', '🛍️ Clienta feliz'];
export const NEMO = ['☕', '💪', '🎉', '🙏', '🔥', '🌷', '📦', '😂'];
export const COLORS = ['#f400a1', '#7b3fe4', '#11a36b', '#e2711d', '#3a6ff7', '#c2185b', '#00897b', '#6d4c41', '#8e24aa', '#d81b60', '#1e88e5'];

// ---------- Horario de tienda + asignación por persona (la jefa de Ventas asigna, Gerencia aprueba) ----------
// Dos modelos por tienda:
//  - Semana fija (Salcajá): stores/{id}.hor = { modo: 'fija', dia: { 0..6: {ini, fin} | null }, tol }
//    y cada persona tiene staff.asig = 7 códigos (0 = domingo): c trabaja ese día, d descansa.
//  - Turnos (centros comerciales): stores/{id}.hor = { modo: 'turnos', tu: { A: {ini, fin, desc}, B, C }, sem: { lunes: { A: {ini, fin} } }, tol }
//    y cada persona tiene staff.asig = 7 veces la letra de su turno; descansa el día "desc" de su turno.
//    sem guarda las horas que se decidieron para una semana (cambian semana a semana).
//  - Por persona (centros comerciales desde el 14 dic 2026, Alan): staff.asig = 7 códigos "HH:MM-HH:MM" (las horas de ese día) o 'd' (descansa).
//    No necesita horario de tienda: cada persona trae sus propias horas.
//  - Modelo anterior (se sigue leyendo): { ini, fin, mer, merIni, merFin, tm: { m, t, x } } con códigos c/m/t/x/d.
export const H_TIENDA = 'h-tienda';
export const TURNOS = { c: 'Completo', m: 'Mañana', t: 'Tarde', x: 'Mixto', d: 'Descansa', A: 'Turno A', B: 'Turno B', C: 'Turno C' };
export const TURNO_C = { c: 'C', m: 'M', t: 'T', x: 'X', d: '·', A: 'A', B: 'B', C: 'C' };
export const LETRAS = ['A', 'B', 'C'];
export const SEMANA = [1, 2, 3, 4, 5, 6, 0]; // lunes primero
// Lunes de la semana de una fecha (AAAA-MM-DD)
export function lunesDe(ds) {
  const d = new Date(ds + 'T12:00:00'), k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const esTurnos = hor => !!hor && hor.modo === 'turnos';
// Horas propias de un día ("09:30-17:30") y asignación por persona (todos los días así o 'd')
export const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;
export const codHora = t => t && t.ini && t.fin ? `${t.ini}-${t.fin}` : 'd';
export const horaDeCod = c => typeof c === 'string' && HORA_RE.test(c) ? { ini: c.slice(0, 5), fin: c.slice(6) } : null;
export const esPorPersona = a => Array.isArray(a) && a.length === 7 && a.some(c => horaDeCod(c)) && a.every(c => c === 'd' || horaDeCod(c));
// Horas de un turno de la tienda (con las horas de esa semana si se decidieron)
export function horasTurno(hor, k, day) {
  const t = ((hor || {}).tu || {})[k]; if (!t) return null;
  const w = day && (hor.sem || {})[lunesDe(day)], o = w && w[k];
  const r = o && o.ini && o.fin ? o : t;
  return r.ini && r.fin ? { ini: r.ini, fin: r.fin } : null;
}
// Horas de un turno en un día (null si descansa o el turno no existe en esa tienda). day es opcional (horas por semana).
export function turnoHoras(hor, code, wd, day) {
  if (!code || code === 'd') return null;
  const hp = horaDeCod(code); if (hp) return hp;
  if (!hor) return null;
  if (LETRAS.includes(code)) { const t = (hor.tu || {})[code]; if (!t || Number(t.desc) === wd) return null; return horasTurno(hor, code, day); }
  if (code === 'c' && hor.dia) { const t = hor.dia[wd]; return t && t.ini && t.fin ? { ini: t.ini, fin: t.fin } : null; }
  if (code === 'c') return (hor.mer || []).includes(wd) && hor.merIni && hor.merFin ? { ini: hor.merIni, fin: hor.merFin } : (hor.ini && hor.fin ? { ini: hor.ini, fin: hor.fin } : null);
  const t = (hor.tm || {})[code]; return t && t.ini && t.fin ? { ini: t.ini, fin: t.fin } : null;
}
// Turnos que se pueden asignar en una tienda
export const turnosDe = hor => esTurnos(hor) ? [...LETRAS.filter(k => (hor.tu || {})[k]), 'd'] : hor && hor.dia ? ['c', 'd'] : ['c', ...['m', 't', 'x'].filter(k => ((hor || {}).tm || {})[k] && hor.tm[k].ini && hor.tm[k].fin), 'd'];
// Letra del turno de una asignación (la que más se repite), o null
export const letraDe = a => Array.isArray(a) ? (LETRAS.find(k => a.includes(k)) || null) : null;
// Resumen corto: "Lun Mié 08:00–17:30 · Mar Sáb 07:30–17:45"
export function asigResumen(hor, a) {
  if (esPorPersona(a)) {
    const g = [];
    for (const wd of SEMANA) { const t = horaDeCod(a[wd]); if (!t) continue; const k = `${t.ini}–${t.fin}`, x = g.find(y => y.k === k); if (x) x.d.push(wd); else g.push({ k, d: [wd] }); }
    const ds = SEMANA.filter(wd => !horaDeCod(a[wd]));
    return g.map(x => `${x.d.map(d => DIAS_C[d]).join(' ')} ${x.k}`).concat(ds.length ? [`descansa ${ds.map(d => DIAS[d].toLowerCase()).join(' y ')}`] : []).join(' · ');
  }
  if (esTurnos(hor) && letraDe(a)) { const k = letraDe(a), t = (hor.tu || {})[k]; if (t) return `${TURNOS[k]} · ${t.ini}–${t.fin} · descansa ${DIAS[t.desc].toLowerCase()}`; }
  const g = [];
  for (const wd of SEMANA) { const t = turnoHoras(hor, a[wd], wd); if (!t) continue; const k = `${t.ini}–${t.fin}`, x = g.find(y => y.k === k); if (x) x.d.push(wd); else g.push({ k, d: [wd] }); }
  return g.length ? g.map(x => `${x.d.map(d => DIAS_C[d]).join(' ')} ${x.k}`).join(' · ') : 'sin días asignados';
}
// Horario "virtual" de una persona con asignación: se comporta como una plantilla (dias, ini, fin, tol)
// y además trae porDia(wd, fecha) con las horas de cada día
export function horAsig(p, store) {
  const a = p && p.asig, pp = esPorPersona(a), hor = (store && store.hor) || (pp ? {} : null);
  if (!hor || !Array.isArray(a) || a.length !== 7) return null;
  const dias = [0, 1, 2, 3, 4, 5, 6].filter(wd => turnoHoras(hor, a[wd], wd));
  const f = dias.map(wd => turnoHoras(hor, a[wd], wd))[0] || { ini: hor.ini || '08:00', fin: hor.fin || '17:00' };
  return { id: '@' + p.id, n: pp ? 'Tu horario · ' + ((store || {}).n || 'tu tienda') : esTurnos(hor) && letraDe(a) ? `${TURNOS[letraDe(a)]} · ${store.n || 'su tienda'}` : 'Horario de ' + (store.n || 'su tienda'), asig: a, turno: !pp && esTurnos(hor) ? letraDe(a) : null, ini: f.ini, fin: f.fin, tol: hor.tol ?? 5, lunch: 0, dias, resumen: asigResumen(hor, a), porDia: (wd, day) => turnoHoras(hor, a[wd], wd, day) };
}

// Horario de atención de una tienda (stores/{id}.aten = { 0..6: {ini, fin} | null }). Sirve para DETECTAR lo que se
// registra fuera de él (Alan, 11 dic 2026: no se bloquea, se señala). Sin aten guardado se usa el general que dio Alan:
// oficina y Salcajá lunes a sábado 7:45–18:00 (domingo cerrado); centros comerciales 9:30–20:00 y viernes y sábado hasta 21:00.
const P = (ini, fin) => ({ ini, fin });
export const ATEN_GEN = { 0: null, 1: P('07:45', '18:00'), 2: P('07:45', '18:00'), 3: P('07:45', '18:00'), 4: P('07:45', '18:00'), 5: P('07:45', '18:00'), 6: P('07:45', '18:00') };
export const ATEN_MALL = { 0: P('09:30', '20:00'), 1: P('09:30', '20:00'), 2: P('09:30', '20:00'), 3: P('09:30', '20:00'), 4: P('09:30', '20:00'), 5: P('09:30', '21:00'), 6: P('09:30', '21:00') };
export const atenDe = store => !store ? null : store.aten || (store.mall ? ATEN_MALL : ATEN_GEN);
// Margen: se puede entrar hasta 30 min antes de abrir y salir hasta 30 min después de cerrar
export const ATEN_MARGEN = 30;
const aMin = s => { const [h, mm] = s.split(':').map(Number); return h * 60 + mm; };
// ¿Caben estas horas en el horario de la tienda ese día (con el margen)? Devuelve el problema o null.
export function fueraAten(store, t, wd) {
  const a = atenDe(store); if (!a || !t) return null;
  const x = a[wd], n = (store.n || 'La tienda'), dd = DIAS[wd].toLowerCase(), los = /s$/.test(dd) ? dd : dd + 's';
  if (!x) return `${n} está cerrada los ${los}`;
  if (aMin(t.ini) < aMin(x.ini) - ATEN_MARGEN || aMin(t.fin) > aMin(x.fin) + ATEN_MARGEN) return `${n} abre los ${los} de ${x.ini} a ${x.fin}`;
  return null;
}
// ¿Esta hora (en minutos) está fuera del horario de la tienda ese día? Devuelve el texto o null.
export function fueraHora(store, wd, min) {
  const a = atenDe(store); if (!a) return null; const x = a[wd];
  if (!x) return 'la tienda está cerrada hoy';
  if (min < aMin(x.ini) - ATEN_MARGEN || min > aMin(x.fin) + ATEN_MARGEN) return `la tienda abre de ${x.ini} a ${x.fin}`;
  return null;
}
// Días especiales y cambios de turno aprobados (en la colección cambios, con rest = la fecha):
//  - tipo 'especial': { sid, rest: fecha, ini, fin } trabaja ese día con esas horas (p. ej. un domingo)
//  - tipo 'turno': { sid, con, rest: fecha, para: { sid: {ini, fin} | null } } dos compañeras cambian su turno ese día
export const TIPOS_DIA = ['especial', 'turno'];
// Lo que cambia ese día para esta persona: { ini, fin, k } si trabaja, { libre: true, k } si descansa, o null si nada cambia
export function diaCambio(st, dateStr, cambios) {
  if (!st) return null;
  for (const x of cambios || []) {
    if (x.estado !== 'aprobado' || x.rest !== dateStr) continue;
    if (x.tipo === 'especial' && x.sid === st.id && x.ini && x.fin) return { ini: x.ini, fin: x.fin, k: 'especial', c: x };
    if (x.tipo === 'turno' && x.para && (x.sid === st.id || x.con === st.id) && x.para[st.id] !== undefined) {
      const t = x.para[st.id]; return t && t.ini && t.fin ? { ini: t.ini, fin: t.fin, k: 'turno', c: x } : { libre: true, k: 'turno', c: x };
    }
  }
  return null;
}

// ¿Le toca trabajar a esta persona en esta fecha? (horario + día de descanso + cambios aprobados)
export function worksOn(st, hor, dateStr, cambios) {
  if (!st || !hor) return false;
  const dc = diaCambio(st, dateStr, cambios); if (dc) return !dc.libre;
  const c = (cambios || []).filter(x => x.sid === st.id && x.estado === 'aprobado' && !TIPOS_DIA.includes(x.tipo));
  // Un permiso de medio día no quita el día: solo acorta el turno
  if (c.some(x => x.rest === dateStr && !x.medio)) return false;
  if (c.some(x => x.work === dateStr)) return true;
  // Horario flexible: puede trabajar cualquier día, sin hora fija
  if (hor.flex) return true;
  const wd = new Date(dateStr + 'T12:00:00').getDay();
  if (!hor.dias.includes(wd)) return false;
  if (st.descanso != null && st.descanso >= 0 && Number(st.descanso) === wd) return false;
  return true;
}
// Motivo por el que hoy no trabaja (para mostrarlo bonito)
export function restReason(st, hor, dateStr, cambios) {
  const dc = diaCambio(st, dateStr, cambios); if (dc && dc.libre) return { k: 'cambio', c: dc.c };
  const c = (cambios || []).find(x => x.sid === st.id && x.estado === 'aprobado' && x.rest === dateStr && !x.medio && !TIPOS_DIA.includes(x.tipo));
  if (c) return { k: c.tipo === 'permiso' ? 'permiso' : 'cambio', c };
  const wd = new Date(dateStr + 'T12:00:00').getDay();
  if (st.descanso != null && Number(st.descanso) === wd) return { k: 'descanso' };
  if (hor && hor.porDia && !hor.porDia(wd)) return { k: 'descanso' };
  return { k: 'sinturno' };
}

// Reacciones del muro (estilo Facebook)
export const RX = [['❤️', 'Me encanta'], ['👏', 'Aplausos'], ['😂', 'Me divierte'], ['😮', 'Me asombra'], ['🔥', 'Fuego'], ['🙏', 'Gracias']];

// ---------- Códigos de colaborador ----------
// El código es de la persona (no cambia si la mueven de tienda). Las letras solo dicen dónde empezó.
export const COD_PREFIJO = { re: 'REG', be: 'BEN', fe: 'FE', am: 'AMO', gr: 'GRA', bo: 'BON', mi: 'MIS', fi: 'FID', ut: 'UTZ', la: 'ALT', cc: 'MET', pr: 'PRA', ol: 'ONL', of: 'OFI' };
export const codPrefijo = (store, role) => role === 'fundador' ? 'FUN' : (COD_PREFIJO[store] || 'OFI');
// Lista inicial (hoja "Planilla quincenal", dic 2026) para asignar los códigos de una sola vez
export const CODIGOS_INI = [
  ['DLR-REG-01', 'Amanda'], ['DLR-REG-02', 'Eugenia'], ['DLR-REG-03', 'Belinda'], ['DLR-REG-04', 'Evelyn Utz'],
  ['DLR-BEN-01', 'Sandra'], ['DLR-BEN-02', 'Ale'], ['DLR-BEN-03', 'Annabela'], ['DLR-BEN-04', 'Vilma'],
  ['DLR-FE-01', 'Carmen'], ['DLR-FE-02', 'Miriam'], ['DLR-FE-03', 'Yeymi'],
  ['DLR-AMO-01', 'Juana'], ['DLR-AMO-02', 'Liliana'], ['DLR-AMO-03', 'Daniela'],
  ['DLR-GRA-01', 'Heidi'], ['DLR-GRA-02', 'Paola Chamorro'],
  ['DLR-BON-01', 'Keila'], ['DLR-BON-02', 'Leo'], ['DLR-BON-03', 'Briss'],
  ['DLR-MIS-01', 'Marisol'], ['DLR-MIS-02', 'Yessenia'],
  ['DLR-UTZ-01', 'Debora Utz'], ['DLR-UTZ-02', 'Elizabeth Ventura'], ['DLR-UTZ-03', 'Rosy Ventura'],
  ['DLR-ALT-01', 'Mary Alt'], ['DLR-ALT-02', 'Guadalupe Alt'], ['DLR-ALT-03', 'Patty Alt'],
  ['DLR-MET-01', 'Estefani Met'], ['DLR-MET-02', 'Jenyfer Met'], ['DLR-MET-03', 'Ana Maria Met'],
  ['DLR-ONL-01', 'Matilde'],
  ['DLR-FID-01', 'Alejandrina'], ['DLR-FID-02', 'Astrid C'],
  ['DLR-PRA-01', 'Glendy'], ['DLR-PRA-02', 'Melanie'], ['DLR-PRA-03', 'Ruby'],
  ['DLR-OFI-01', 'Zule'], ['DLR-OFI-02', 'Azucena'], ['DLR-OFI-03', 'Widman'], ['DLR-OFI-04', 'Abner'],
  ['DLR-OFI-05', 'Norma'], ['DLR-OFI-06', 'Bryan Mejía'], ['DLR-OFI-07', 'Astrid Colop'], ['DLR-OFI-08', 'Alan Sic'],
  ['DLR-FUN-01', 'Lucas Sic'], ['DLR-FUN-02', 'Rosa Tzul']
];
