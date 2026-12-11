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
// stores/{id}.hor = { ini, fin, tol, mer: [días de mercado], merIni, merFin, tm: { m: {ini, fin}, t: {...}, x: {...} } }
// staff.asig = 7 códigos por día de la semana (0 = domingo): c completo, m mañana, t tarde, x mixto, d descansa
export const H_TIENDA = 'h-tienda';
export const TURNOS = { c: 'Completo', m: 'Mañana', t: 'Tarde', x: 'Mixto', d: 'Descansa' };
export const TURNO_C = { c: 'C', m: 'M', t: 'T', x: 'X', d: '·' };
export const SEMANA = [1, 2, 3, 4, 5, 6, 0]; // lunes primero
// Horas de un turno en un día de la semana (null si descansa o el turno no existe en esa tienda)
export function turnoHoras(hor, code, wd) {
  if (!hor || !code || code === 'd') return null;
  if (code === 'c') return (hor.mer || []).includes(wd) && hor.merIni && hor.merFin ? { ini: hor.merIni, fin: hor.merFin } : (hor.ini && hor.fin ? { ini: hor.ini, fin: hor.fin } : null);
  const t = (hor.tm || {})[code]; return t && t.ini && t.fin ? { ini: t.ini, fin: t.fin } : null;
}
// Turnos que se pueden asignar en una tienda (Completo siempre; Mañana, Tarde y Mixto si la tienda los tiene)
export const turnosDe = hor => ['c', ...['m', 't', 'x'].filter(k => ((hor || {}).tm || {})[k] && hor.tm[k].ini && hor.tm[k].fin), 'd'];
// Resumen corto: "Lun Mié 08:00–17:30 · Mar Sáb 07:30–17:45"
export function asigResumen(hor, a) {
  const g = [];
  for (const wd of SEMANA) { const t = turnoHoras(hor, a[wd], wd); if (!t) continue; const k = `${t.ini}–${t.fin}`, x = g.find(y => y.k === k); if (x) x.d.push(wd); else g.push({ k, d: [wd] }); }
  return g.length ? g.map(x => `${x.d.map(d => DIAS_C[d]).join(' ')} ${x.k}`).join(' · ') : 'sin días asignados';
}
// Horario "virtual" de una persona con asignación: se comporta como una plantilla (dias, ini, fin, tol)
// y además trae porDia(wd) con las horas de cada día
export function horAsig(p, store) {
  const hor = store && store.hor, a = p && p.asig;
  if (!hor || !Array.isArray(a) || a.length !== 7) return null;
  const dias = [0, 1, 2, 3, 4, 5, 6].filter(wd => turnoHoras(hor, a[wd], wd));
  const f = dias.map(wd => turnoHoras(hor, a[wd], wd))[0] || { ini: hor.ini || '08:00', fin: hor.fin || '17:00' };
  return { id: '@' + p.id, n: 'Horario de ' + (store.n || 'su tienda'), asig: a, ini: f.ini, fin: f.fin, tol: hor.tol ?? 5, lunch: 0, dias, resumen: asigResumen(hor, a), porDia: wd => turnoHoras(hor, a[wd], wd) };
}

// ¿Le toca trabajar a esta persona en esta fecha? (horario + día de descanso + cambios aprobados)
export function worksOn(st, hor, dateStr, cambios) {
  if (!st || !hor) return false;
  const c = (cambios || []).filter(x => x.sid === st.id && x.estado === 'aprobado');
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
  const c = (cambios || []).find(x => x.sid === st.id && x.estado === 'aprobado' && x.rest === dateStr && !x.medio);
  if (c) return { k: c.tipo === 'permiso' ? 'permiso' : 'cambio', c };
  const wd = new Date(dateStr + 'T12:00:00').getDay();
  if (st.descanso != null && Number(st.descanso) === wd) return { k: 'descanso' };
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
