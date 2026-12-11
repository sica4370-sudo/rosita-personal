/* Rosita Talento → Conteo D'La Rossa
   Lo ejecuta GitHub Actions cada 15 minutos en horario de tienda.
   Lee el resumen del día (days/{fecha}: quién entró, en qué tienda y a qué hora salió) y manda al proyecto
   conteo-dlarossa SOLO números: cuántas personas del equipo hay en cada tienda, por hora.
   No se manda ningún nombre ni dato personal.
     personal/{Tienda}_{fecha}_{HH} = { tienda, fecha, hora, personal (estuvo en algún momento de la hora),
                                        personal_prom (promedio de la hora), llegadas (marcaron entrada esa hora) }
     tiendas/{Tienda}               = { personal_ahora, personal_llegadas_hoy, personal_actualizado }
   Para no gastar la cuota gratis, solo escribe lo que cambió desde la vuelta anterior (meta/conteoPersonal).
   Necesita ROSITA_SERVICE_ACCOUNT (ya existe) y CONTEO_SERVICE_ACCOUNT (llave del proyecto conteo-dlarossa). */
const admin = require("firebase-admin");
const TZ = "America/Guatemala";

// Tiendas de Rosita Talento → nombre en Conteo (solo las que tienen cámara; agregar aquí las nuevas)
const TIENDAS = { re: "Regalo", be: "Bendicion", fe: "Fe", gr: "Gracia", bo: "Bondad", mi: "Misericordia", fi: "Fidelidad" };
const HORA_INI = 7, HORA_FIN = 20;

function gtNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const h = +(p.hour === "24" ? 0 : p.hour);
  return { day: `${p.year}-${p.month}-${p.day}`, h, min: h * 60 + +p.minute };
}
const aMin = hm => { const m = /^(\d{1,2}):(\d{2})/.exec(String(hm || "")); return m ? +m[1] * 60 + +m[2] : null; };
const txt = v => (v && typeof v === "object") ? (v.t || v.hm || "") : v;   // out puede venir como "17:02" o {t:"17:02"}

// Cálculo puro (se prueba aparte): arr/out del resumen del día → números por tienda y hora
function calcular(dia, ahoraMin) {
  const arr = dia.arr || {}, out = dia.out || {};
  const horas = {}, ahora = {}, llegHoy = {};
  for (const n of Object.values(TIENDAS)) { ahora[n] = 0; llegHoy[n] = 0; }
  for (const [sid, a] of Object.entries(arr)) {
    const tienda = TIENDAS[(a && a.st) || ""];
    const ini = aMin(txt(a));
    if (!tienda || ini == null) continue;
    const finMarcado = aMin(txt(out[sid]));
    const fin = finMarcado != null && finMarcado >= ini ? finMarcado : ahoraMin;
    llegHoy[tienda]++;
    if (finMarcado == null) ahora[tienda]++;
    for (let h = HORA_INI; h <= HORA_FIN; h++) {
      const a0 = h * 60, a1 = Math.min(h * 60 + 60, ahoraMin);
      if (a1 <= a0) break;
      const solape = Math.min(fin, a1) - Math.max(ini, a0);
      const k = `${tienda}|${String(h).padStart(2, "0")}`;
      const o = horas[k] = horas[k] || { personal: 0, minutos: 0, llegadas: 0, largo: a1 - a0 };
      if (solape > 0) { o.personal++; o.minutos += solape; }
      if (ini >= a0 && ini < a0 + 60) o.llegadas++;
    }
  }
  const docs = {};
  for (const [k, o] of Object.entries(horas)) {
    const [tienda, hh] = k.split("|");
    docs[k] = { tienda, hora: `${hh}:00`, personal: o.personal, personal_prom: Math.round(o.minutos / o.largo * 10) / 10, llegadas: o.llegadas };
  }
  return { docs, ahora, llegHoy };
}

async function main() {
  const ROS = process.env.ROSITA_SERVICE_ACCOUNT, CON = process.env.CONTEO_SERVICE_ACCOUNT;
  if (!ROS || !CON) { console.log("Falta ROSITA_SERVICE_ACCOUNT o CONTEO_SERVICE_ACCOUNT: no se envía nada."); return; }
  const rosita = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(ROS)) }, "rosita").firestore();
  const conteo = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(CON)) }, "conteo").firestore();
  const G = gtNow();
  if (G.h < HORA_INI || G.h > HORA_FIN + 1) { console.log("Fuera de horario de tienda."); return; }
  const [diaS, metaS] = await Promise.all([rosita.doc(`days/${G.day}`).get(), rosita.doc("meta/conteoPersonal").get()]);
  const { docs, ahora, llegHoy } = calcular(diaS.exists ? diaS.data() : {}, G.min);
  const previo = metaS.exists && metaS.data().day === G.day ? (metaS.data().env || {}) : {};
  const env = {}, lote = conteo.batch();
  let n = 0;
  for (const [k, d] of Object.entries(docs)) {
    const firma = `${d.personal}/${d.personal_prom}/${d.llegadas}`;
    env[k] = firma;
    if (previo[k] === firma) continue;
    lote.set(conteo.doc(`personal/${d.tienda}_${G.day}_${d.hora.slice(0, 2)}`), { ...d, fecha: G.day }, { merge: true });
    n++;
  }
  for (const t of Object.values(TIENDAS)) {
    const firma = `${ahora[t]}/${llegHoy[t]}`, k = `ahora|${t}`;
    env[k] = firma;
    if (previo[k] === firma) continue;
    lote.set(conteo.doc(`tiendas/${t}`), { personal_ahora: ahora[t], personal_llegadas_hoy: llegHoy[t], personal_fecha: G.day,
      personal_actualizado: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    n++;
  }
  if (n) await lote.commit();
  await rosita.doc("meta/conteoPersonal").set({ day: G.day, env, at: Date.now() });
  console.log(`Conteo: ${n} documento(s) actualizados.`, JSON.stringify(ahora));
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { calcular, TIENDAS };
