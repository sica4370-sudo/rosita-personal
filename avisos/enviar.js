/* Rosita Talento · avisos al celular
   Lo ejecuta GitHub Actions cada 5 minutos (6:00 a. m. a 10:55 p. m., hora de Guatemala).
   1) Avisos personales pendientes (/avisos con sent=false): comentarios, respuestas, menciones y reconocimientos.
   2) Publicaciones nuevas que interesan a todos: anuncios (a quien va dirigido) y Rosita Noticias / Arena (a todos).
   3) Cumpleaños del día (una vez, desde las 8:00 a. m.).
   4) Limpieza: borra avisos de más de 21 días y celulares que ya no existen.
   5) Permisos y descansos: avisa a quien debe aprobar, avisa a Gerencia y a la persona cuando se decide,
      manda a las 7:00 a. m. el resumen de quién falta hoy y copia cada ausencia aprobada a Google Calendar
      (calendario que Gerencia conecta en Gestión → Descansos; se guarda en meta/calendario).
   6) Rachas: avisa a quien tiene su racha en peligro (le toca entrar y no ha marcado), publica cada mañana
      el reporte de rachas de ayer en Rosita Noticias (sin nombres de quien la perdió) y revisa los compromisos
      ("Me comprometo a llegar puntual"): si la persona cumple, Rosita lo celebra.
   Necesita el secreto ROSITA_SERVICE_ACCOUNT (llave de una cuenta de servicio del proyecto rosita-personal). */
const admin = require("firebase-admin");
const KEY = process.env.ROSITA_SERVICE_ACCOUNT;
if (!KEY) { console.log("Falta el secreto ROSITA_SERVICE_ACCOUNT: todavía no se envían avisos."); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(KEY)) });
const db = admin.firestore();
const { FieldValue, Timestamp, FieldPath } = admin.firestore;
const APP = process.env.APP_URL || "https://talento.rositalabs.com/";
const TZ = "America/Guatemala";

function gtNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const h = +(p.hour === "24" ? 0 : p.hour);
  return { day: `${p.year}-${p.month}-${p.day}`, md: `${p.month}-${p.day}`, h, min: h * 60 + +p.minute };
}
const snip = (s, n = 110) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const ms = t => t && t.toMillis ? t.toMillis() : (typeof t === "number" ? t : 0);

// Vuelta liviana: si no hay nada que hacer, termina sin leer a todo el personal (cuida la cuota diaria gratis de Firestore).
// Una vuelta completa se hace si hay avisos o publicaciones nuevas, solicitudes, permisos por avisar, tareas del día,
// alguien está por entrar (racha en peligro) o pasaron 30 min desde la última completa.
// Rossa Awards 2026 (dic 2026): Rosita publica sola en Novedades a estas horas y avisa a todos al celular.
// Cada publicación lleva el enlace al Coliseo. Si la vuelta se atrasa más de 2 h, esa publicación ya no sale.
const COLISEO_URL = "https://arenadlarossa.netlify.app/coliseo/";
const gtMs = (d, hh, mm) => Date.UTC(2026, 11, d, hh + 6, mm);   // hora de Guatemala → UTC
const COLISEO = [
  { id: "coliseo-1", at: gtMs(14, 7, 0), icon: "🏛️", title: "Algo se está construyendo…", tx: "¡Hola, equipo! Soy Rosita y este año seré su anfitriona de los Rossa Awards 2026. 🌷 No puedo contarles todo todavía… pero hoy a mediodía se abre la primera puerta. 👀" },
  { id: "coliseo-2", at: gtMs(14, 12, 0), icon: "⚔️", title: "La arena se prepara", tx: "Las 12 tiendas ya están siendo llamadas a la arena. Hoy a las 2:00 p. m. voy a dar un aviso muy importante. ¡Prepárense y estén atentas! 📣" },
  { id: "coliseo-3", at: gtMs(14, 13, 45), icon: "⏳", title: "Faltan 15 minutos…", tx: "Suban el volumen. 🔊 A las 2:00 p. m. se abren las puertas." },
  { id: "coliseo-4", at: gtMs(14, 14, 0), icon: "🔥", title: "¡EL COLISEO ESTÁ LISTO!", tx: "Las puertas están abiertas. El miércoles 16 las 12 tiendas entran a la arena y solo una será coronada la Mejor Tienda del Año. 👑 Toca para entrar al Coliseo." },
  { id: "coliseo-5", at: gtMs(15, 8, 0), icon: "🏆", title: "Los premios de la noche", tx: "👑 Mejor Tienda del Año · ⭐ Mejor Asesora del Año · 🎖️ Mejor Gerente del Año · 📱 Influencers D'La Rossa. ¿Quién crees que se los lleva? Y cada tienda: preparen su grito de guerra. ⚔️" },
  { id: "coliseo-6", at: gtMs(16, 8, 0), icon: "👑", title: "Hoy se corona a la campeona", tx: "¡HOY es el día! Tertulianos Xela, 6:15 p. m. Lleguen juntas como equipo, con su mejor traje, un toque navideño y su porra lista. ¡Nos vemos en el coliseo! 🌷" },
  { id: "coliseo-7", at: gtMs(16, 17, 15), icon: "⏳", title: "Falta 1 hora", tx: "La arena está lista. ¿Y ustedes? 🏛️✨" }
];
const coliseoPendientes = (meta, now) => COLISEO.filter(x => now >= x.at && now < x.at + 2 * 3600e3 && !(meta.coliseo || []).includes(x.id));
const COMPLETA_CADA = 30 * 60e3;
async function hayTrabajo(meta, G, now, addD) {
  const razones = [];
  if (!meta.full || now - meta.full >= COMPLETA_CADA) razones.push("cada 30 min");
  if (G.h >= 7 && meta.ausHoy !== G.day) razones.push("resumen de ausencias");
  if (G.h >= 8 && meta.cumple !== G.day) razones.push("cumpleaños");
  if (coliseoPendientes(meta, now).length) razones.push("Rosita: Coliseo");
  if (G.min >= 7 * 60 + 20 && meta.rachasRep !== G.day) razones.push("reporte de rachas");
  const v = meta.ventanas;
  if (!v || v.day !== G.day) razones.push("ventanas de entrada");
  else if ((v.w || []).some(({ a, b }) => G.min >= a - 5 && G.min <= b)) razones.push("alguien está por entrar");
  if (razones.length) return razones;
  const last = meta.last || now - 10 * 60e3;
  const [av, po, pr, cs] = await Promise.all([
    db.collection("avisos").where("sent", "==", false).limit(1).get(),
    db.collection("posts").where("at", ">", Timestamp.fromMillis(last)).limit(1).get(),
    db.collection("pinReq").where("estado", "==", "pendiente").get(),
    db.collection("cambios").where("rest", ">=", addD(G.day, -3)).get()]);
  if (!av.empty) razones.push("avisos");
  if (!po.empty) razones.push("publicaciones");
  if (pr.docs.some(d => !d.data().avisado)) razones.push("PIN");
  if (cs.docs.some(d => { const c = d.data(); return c.av !== c.estado; })) razones.push("permisos");
  return razones;
}

(async () => {
  const now = Date.now(), G = gtNow();
  const metaS = await db.doc("meta/push").get();
  {
    const addD = (ds, n) => { const d = new Date(ds + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const r = await hayTrabajo(metaS.exists ? metaS.data() : {}, G, now, addD);
    if (!r.length && !process.env.FORZAR) { console.log("Nada nuevo: vuelta liviana."); return; }
    console.log("Vuelta completa: " + r.join(", "));
  }
  const [staffS, privS] = await Promise.all([db.collection("staff").get(), db.collection("privado").get()]);
  let storesP = null; const getStores = () => (storesP = storesP || db.collection("stores").get());
  const staff = Object.fromEntries(staffS.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
  // Privacidad (dic 2026): lo que todos leen del día (days/{fecha}.arr) no lleva hora ni minutos de tardanza.
  // La primera vez limpia todo el historial; después, los últimos 3 días (por si un celular con la versión vieja escribió la hora)
  let diasPriv = (metaS.exists && metaS.data().diasPriv) || 0;
  try {
    const cat = l => !(l > 0) ? 0 : l <= 15 ? 1 : 16, desde = new Date(Date.now() - 6 * 3600e3 - 3 * 864e5).toISOString().slice(0, 10);
    const ds = diasPriv ? await db.collection("days").where(FieldPath.documentId(), ">=", desde).get() : await db.collection("days").get();
    let n = 0;
    for (const d of ds.docs) {
      const arr = d.data().arr || {}, cambia = [];
      for (const [sid, a] of Object.entries(arr)) if (a && ("t" in a || ![0, 1, 16].includes(a.late || 0))) {
        const { t, ...resto } = a; cambia.push(new FieldPath("arr", sid), { ...resto, late: cat(a.late || 0) });
      }
      if (cambia.length) { await d.ref.update(...cambia); n += cambia.length / 2; }
    }
    if (n) console.log("días sin hora ni minutos:", n, "entradas");
    diasPriv = 1;
  } catch (e) { console.error("privacidad de días", e.message); }
  // Horarios asignados por la jefa de Ventas con fecha futura: se activan solos al llegar su fecha
  try {
    const listos = Object.values(staff).filter(p => Array.isArray(p.asigN) && p.asigNDesde && p.asigNDesde <= G.day);
    if (listos.length) {
      const b = db.batch();
      listos.forEach(p => {
        const u = { asig: p.asigN, asigDesde: p.asigNDesde, horario: "h-tienda", descanso: -1, asigN: FieldValue.delete(), asigNDesde: FieldValue.delete() };
        if (p.horario !== "h-tienda" && p.horario !== "h-libre") u.horarioAntes = p.horario || null;
        b.update(db.doc("staff/" + p.id), u);
        Object.assign(p, { asig: p.asigN, asigDesde: p.asigNDesde, horario: "h-tienda", descanso: -1 }); delete p.asigN; delete p.asigNDesde;
      });
      await b.commit(); console.log(`Horarios activados: ${listos.length}`);
    }
  } catch (e) { console.error("asignaciones", e.message); }
  const activos = Object.values(staff).filter(p => p.active !== false);
  const tokens = {}; privS.docs.forEach(d => { const tk = Object.keys((d.data() || {}).tk || {}); if (tk.length && staff[d.id] && staff[d.id].active !== false) tokens[d.id] = tk; });
  const nombre = sid => sid === "rosita" ? "Rosita" : ((staff[sid] || {}).n || "Alguien").split(" ").slice(0, 2).join(" ");
  const meta = metaS.exists ? metaS.data() : {};
  const malos = {}; let enviados = 0;

  async function enviar(sids, msg) {
    const lista = []; [...new Set(sids)].forEach(sid => (tokens[sid] || []).forEach(t => lista.push([sid, t])));
    for (let i = 0; i < lista.length; i += 500) {
      const parte = lista.slice(i, i + 500);
      const r = await admin.messaging().sendEachForMulticast({ tokens: parte.map(x => x[1]),
        data: { title: msg.title, body: snip(msg.body, 180), link: msg.link || APP, tag: msg.tag || "" },
        webpush: { headers: { Urgency: "high", TTL: "86400" } } });
      r.responses.forEach((x, j) => {
        if (x.success) { enviados++; return; }
        const c = x.error && x.error.code;
        if (["messaging/registration-token-not-registered", "messaging/invalid-registration-token", "messaging/invalid-argument"].includes(c)) (malos[parte[j][0]] = malos[parte[j][0]] || []).push(parte[j][1]);
        else console.error("envío", c, x.error && x.error.message);
      });
    }
  }

  async function ausencias() {
    const DC = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"], MS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    const addD = (ds, n) => { const d = new Date(ds + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const nice = ds => { const d = new Date(ds + "T12:00:00Z"); return `${DC[d.getUTCDay()]} ${d.getUTCDate()} ${MS[d.getUTCMonth()]}`; };
    const MEDIO = { am: "medio día (mañana)", pm: "medio día (tarde)" };
    const storesS = await getStores(), tienda = id => ((storesS.docs.find(d => d.id === id) || { data: () => ({}) }).data().n || "");
    const esJefe = p => ["jefe", "admin", "fundador"].includes((p || {}).role);
    const admins = activos.filter(p => p.role === "admin").map(p => p.id);
    const quienDecide = c => { const p = staff[c.sid] || {}; return [...admins, ...(esJefe(p) ? [] : activos.filter(j => j.role === "jefe" && j.dept === p.dept).map(j => j.id))].filter(x => x !== c.sid); };
    const que = c => c.tipo === "permiso" ? `permiso ${nice(c.rest)} · ${c.medio ? MEDIO[c.medio] : "día completo"}` : `descansa ${nice(c.rest)} y trabaja ${nice(c.work)}`;
    // Motivos viejos (de antes de dic 2026) que aún están en /cambios: pasarlos a cambiosMot, que solo leen quienes deben
    const viejos = await db.collection("cambios").where("mot", ">", "").get();
    for (let i = 0; i < viejos.docs.length; i += 200) {
      const b = db.batch();
      viejos.docs.slice(i, i + 200).forEach(d => { const c = d.data();
        b.set(db.doc("cambiosMot/" + d.id), { sid: c.sid, ...(c.con ? { con: c.con } : {}), by: c.by || c.sid, dept: c.dept || "", rest: c.rest || "", mot: String(c.mot).slice(0, 200) });
        b.update(d.ref, { mot: "" }); });
      await b.commit();
    }
    if (viejos.size) console.log("motivos movidos a cambiosMot:", viejos.size);
    const cs = await db.collection("cambios").where("rest", ">=", addD(G.day, -3)).get();
    // El motivo vive aparte (cambiosMot/{id}) para que no lo lea todo el personal
    const mots = Object.fromEntries((await db.collection("cambiosMot").where("rest", ">=", addD(G.day, -3)).get()).docs.map(x => [x.id, x.data().mot]));
    const conMot = d => { const c = d.data(); return c.mot ? c : { ...c, mot: mots[d.id] || "" }; };

    // Avisos según el estado (una sola vez por estado; lo viejo se marca sin avisar)
    for (const d of cs.docs) {
      const c = conMot(d); if (c.av === c.estado) continue;
      const fresco = now - ms(c.at) < 48 * 3600e3 || c.estado !== "pendiente";
      if (fresco) {
        const n = nombre(c.sid), link = APP;
        if (c.estado === "pendiente") await enviar(quienDecide(c), { title: `🙋 ${n} pide ${c.tipo === "permiso" ? "permiso" : "mover su descanso"}`, body: `${que(c)}${c.mot ? ` · “${c.mot}”` : ""} · Apruébalo en Gestión`, link, tag: "c-" + d.id });
        else {
          const por = c.decidedBy ? nombre(c.decidedBy) : "Gerencia", ok = c.estado === "aprobado";
          if (c.estado === "anulado") {
            await enviar(admins.filter(x => x !== c.decidedBy && x !== c.sid), { title: `⊘ ${por} anuló: ${n}`, body: `${que(c)} · ya no cuenta`, link, tag: "c-" + d.id });
            await enviar([c.sid], { title: "⊘ Tu permiso o cambio fue anulado", body: `${que(c)} · anuló ${por}. Si lo necesitas, pide uno nuevo.`, link, tag: "c-" + d.id });
            await d.ref.update({ av: c.estado }); continue;
          }
          await enviar(admins.filter(x => x !== c.decidedBy && x !== c.sid), { title: `${ok ? "✅" : "✕"} ${por} ${ok ? "aprobó" : "rechazó"}: ${n}`, body: `${que(c)}${c.mot ? ` · “${c.mot}”` : ""}`, link, tag: "c-" + d.id });
          if (c.decidedBy !== c.sid) await enviar([c.sid], { title: ok ? "✅ Tu solicitud fue aprobada" : "✕ Tu solicitud no fue aprobada", body: `${que(c)} · ${ok ? "aprobó" : "rechazó"} ${por}`, link, tag: "c-" + d.id });
        }
      }
      await d.ref.update({ av: c.estado });
    }

    // Resumen de las 7:00 a. m.: quién falta hoy (Gerencia ve todo; cada jefe, su área)
    let hecho = meta.ausHoy || "";
    if (G.h >= 7 && hecho !== G.day) {
      const trab = await db.collection("cambios").where("work", "==", G.day).get();
      const items = [
        ...cs.docs.map(d => d.data()).filter(c => c.estado === "aprobado" && c.rest === G.day).map(c => ({ c, t: `${nombre(c.sid)}${c.tipo === "permiso" ? ` (${c.medio ? MEDIO[c.medio] : "no viene"})` : " (descansa, movió su descanso)"}` })),
        ...trab.docs.map(d => d.data()).filter(c => c.estado === "aprobado").map(c => ({ c, t: `${nombre(c.sid)} trabaja hoy en lugar de su descanso` }))];
      const para = {};
      for (const it of items) { const p = staff[it.c.sid] || {}; [...admins, ...activos.filter(j => j.role === "jefe" && j.dept === p.dept).map(j => j.id)].filter(x => x !== it.c.sid).forEach(x => (para[x] = para[x] || []).push(it.t)); }
      for (const [sid, l] of Object.entries(para)) await enviar([sid], { title: `📋 Hoy ${l.length === 1 ? "hay 1 cambio" : `hay ${l.length} cambios`} en el personal`, body: l.join(" · "), link: APP, tag: "aus-" + G.day });
      hecho = G.day;
    }

    // Google Calendar
    const calRef = db.doc("meta/calendario"), cal = (await calRef.get()).data() || {}, SA = JSON.parse(KEY).client_email;
    if (cal.sa !== SA) await calRef.set({ sa: SA }, { merge: true });
    if (cal.id) {
      try {
        const { JWT } = require("google-auth-library");
        const k = JSON.parse(KEY), jwt = new JWT({ email: k.client_email, key: k.private_key, scopes: ["https://www.googleapis.com/auth/calendar.events"] });
        const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events`;
        const api = async (url, method, body) => { const r = await jwt.request({ url, method, data: body, validateStatus: () => true }); if (r.status >= 300 && !(method === "DELETE" && [404, 410].includes(r.status))) throw new Error(`${r.status} ${JSON.stringify(r.data && r.data.error && r.data.error.message || r.data)}`); return r.data; };
        let n = 0;
        for (const d of cs.docs) {
          const c = conMot(d), quiero = c.estado === "aprobado" && c.rest >= G.day;
          if (quiero && !c.gcal) {
            const p = staff[c.sid] || {}, per = c.tipo === "permiso";
            const ev = await api(base, "POST", {
              summary: per ? `📝 ${nombre(c.sid)} · ${c.medio ? MEDIO[c.medio] : "falta todo el día"}` : `🔄 ${nombre(c.sid)} descansa (trabaja el ${nice(c.work)})`,
              description: [`Tienda/área: ${tienda(p.store) || p.dept || "—"}`, c.mot ? `Motivo: ${c.mot}` : "", per ? "Permiso con descuento" : "Cambio de descanso, sin descuento", `Aprobó: ${c.decidedBy ? nombre(c.decidedBy) : "—"}`, "Rosita · Talento"].filter(Boolean).join("\n"),
              start: { date: c.rest }, end: { date: addD(c.rest, 1) }, transparency: "transparent",
              extendedProperties: { private: { rosita: d.id } } });
            await d.ref.update({ gcal: ev.id }); n++;
          } else if (!quiero && c.gcal && c.estado !== "aprobado") { await api(`${base}/${c.gcal}`, "DELETE"); await d.ref.update({ gcal: FieldValue.delete() }); n++; }
        }
        if (cal.estado !== "ok" || n) await calRef.set({ estado: "ok", msg: "", en: now }, { merge: true });
      } catch (e) {
        console.error("calendario", e.message);
        const m = /404|notFound|Not Found/.test(e.message) ? "No encuentro ese calendario: revisa el ID y que esté compartido con el correo de la app." : /403|writer|forbidden|disabled|has not been used/i.test(e.message) ? (/disabled|has not been used/i.test(e.message) ? "Falta activar Google Calendar API en el proyecto." : "El calendario no está compartido con permiso para hacer cambios.") : e.message.slice(0, 200);
        await calRef.set({ estado: "error", msg: m, en: now }, { merge: true });
      }
    }
    return hecho;
  }

  // Arranque oficial del marcaje (antes es semana de práctica): se lee de src/data.js
  const INICIO_OFICIAL = (require("fs").readFileSync(require("path").join(__dirname, "..", "src", "data.js"), "utf8").match(/INICIO_OFICIAL = '([\d-]+)'/) || [])[1] || "";
  async function rachas() {
    const RS = require("./rachas-srv");
    const R = await RS.crear(), out = {};
    const [horS, storeS] = await Promise.all([db.collection("horarios").get(), getStores()]);
    const H = Object.fromEntries(horS.docs.map(d => [d.id, d.data()])), stores = Object.fromEntries(storeS.docs.map(d => [d.id, d.data()]));
    // Quien tiene días asignados (horario de su tienda): se arma su horario como una plantilla más, con las horas de cada día
    for (const p of Object.values(staff)) {
      if (p.horario !== "h-tienda") continue;
      const h = R.horAsig(p, { ...(stores[p.store] || {}), n: (stores[p.store] || {}).n });
      if (h) { H["@" + p.id] = h; p.horario = "@" + p.id; }
    }
    const hist = {}, getDia = async d => { if (!(d in hist)) { const x = await db.doc("days/" + d).get(); hist[d] = x.exists ? (x.data().arr || {}) : {}; } return hist[d]; };
    await getDia(G.day);
    let full = null;
    const completo = async () => {
      if (full) return full;
      const desde = RS.addD(G.day, -60);
      const [dS, cS] = await Promise.all([db.collection("days").where(FieldPath.documentId(), ">=", desde).get(), db.collection("cambios").where("rest", ">=", RS.addD(desde, -5)).get()]);
      dS.docs.forEach(d => { hist[d.id] = (d.data() || {}).arr || {}; });
      const cambios = cS.docs.map(d => ({ id: d.id, ...d.data() })), histStart = dS.docs.map(d => d.id).sort()[0] || G.day;
      full = { cambios, per: R.calcular({ staff, H, cambios, hist, histStart, today: G.day }) };
      return full;
    };

    // a) Racha en peligro: primero vemos (sin leer historial) si a alguien le toca entrar pronto y no ha marcado
    const pel = meta.peligro && meta.peligro.day === G.day ? meta.peligro : { day: G.day, s: {} };
    const hoy = hist[G.day], cerca = activos.filter(p => {
      if (pel.s[p.id] || hoy[p.id] || !R.enRacha(p, H)) return false;
      const h = H[p.horario], ini = RS.toMin(R.entradaBase(p, h, G.day)); return G.min >= ini - 15 && G.min < ini + (h.tol || 5);
    });
    if (cerca.length) {
      const { cambios, per } = await completo();
      for (const x of R.peligro({ staff: Object.fromEntries(cerca.map(p => [p.id, p])), H, cambios, hist, per, today: G.day, nowMin: G.min })) {
        const cuando = x.faltan > 0 ? `Faltan ${x.faltan} min para tu entrada (${x.ini}).` : `Tu entrada es a las ${x.ini}: todavía estás a tiempo.`;
        await enviar([x.sid], { title: `🔥 Tu racha de ${x.cur} ${x.cur === 1 ? "día" : "días"} está en peligro`, body: `${cuando} Marca al llegar para mantenerla${x.left > 0 ? ` (si te atrasas, un comodín te cubre hasta 15 min)` : ""}.`, link: APP, tag: "peligro-" + G.day });
        pel.s[x.sid] = 1;
      }
    }
    out.peligro = pel;
    // Horas en que a alguien le toca entrar hoy: en esos ratos se hace la vuelta completa (las demás pueden ser livianas)
    const w = [];
    for (const p of activos) {
      try { if (!R.enRacha(p, H)) continue; const h = H[p.horario], ini = RS.toMin(R.entradaBase(p, h, G.day)); if (ini >= 0) w.push([ini - 15, ini + (h.tol || 5)]); } catch (e) { }
    }
    w.sort((a, b) => a[0] - b[0]);
    const junt = []; for (const x of w) { const l = junt[junt.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else junt.push([...x]); }
    out.ventanas = { day: G.day, w: junt.map(([a, b]) => ({ a, b })) }; // Firestore no guarda listas dentro de listas

    // b) Reporte de rachas de ayer en Rosita Noticias (una vez al día, desde las 7:20 a. m.)
    if (G.min >= 7 * 60 + 20 && meta.rachasRep !== G.day) {
      const { per } = await completo(), yday = RS.addD(G.day, -1), r = R.reporte({ staff, per, stores, yday });
      if (r.tocaba > 0 && yday >= INICIO_OFICIAL) {
        const BN = { 3: "En racha 🔥", 7: "Semana de fuego ⚡", 15: "Imparable 🚀", 30: "Leyenda del mes 👑", 60: "Diamante 💎", 90: "Diamante 💎" };
        const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`, llegaron = r.aTiempo + r.comodin;
        const notas = [{ e: "🔥", h: `${pl(r.encendidas, "racha sigue encendida", "rachas siguen encendidas")}`, s: `Ayer ${llegaron} de ${r.tocaba} llegaron a tiempo${r.comodin ? ` (${r.comodin} con comodín 🛡️)` : ""}.` }];
        r.hitos.slice(0, 5).forEach(x => notas.push({ e: "🏅", h: `${nombre(x.sid)} llegó a ${x.n} días de racha`, s: `Ganó la insignia ${BN[x.n] || "🔥"}. ¡Déjale tu reacción!` }));
        if (r.tiendasPerfectas.length) notas.push({ e: "🏪", h: r.tiendasPerfectas.length === 1 ? `${r.tiendasPerfectas[0]}: todo el equipo a tiempo` : "Tiendas con todo el equipo a tiempo", s: r.tiendasPerfectas.length === 1 ? "¡Así se hace equipo! 🤝" : r.tiendasPerfectas.join(" · ") });
        if (r.top.length) notas.push({ e: "👑", h: "Las rachas más largas", s: r.top.map((x, i) => `${["🥇", "🥈", "🥉"][i]} ${nombre(x.sid)} · ${x.cur} días`).join("   ") });
        notas.push(r.apagadas
          ? { e: "💔", h: `Ayer ${r.apagadas === 1 ? "se apagó 1 racha" : `se apagaron ${r.apagadas} rachas`}`, s: "¡Hoy se vuelven a encender! Si se te apagó, toca «Me comprometo» en tu racha 💪" }
          : { e: "🎉", h: "¡Ayer no se apagó ninguna racha!", s: "Sigamos así hoy también." });
        const tx = r.apagadas ? `Ayer ${llegaron} de ${r.tocaba} llegaron a tiempo. ${r.hitos.length ? `${nombre(r.hitos[0].sid)} llegó a ${r.hitos[0].n} días 🔥` : "¡Hoy encendemos más rachas! 🔥"}` : `Ayer ${llegaron} de ${r.tocaba} llegaron a tiempo y ninguna racha se apagó 🎉`;
        const DC = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"], MS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"], dd = new Date(G.day + "T12:00:00Z");
        await db.doc("posts/rachas-" + G.day).set({ kind: "auto", kind2: "rachas", by: "rosita", src: "personal", title: `Rachas · ${DC[dd.getUTCDay()]} ${dd.getUTCDate()} ${MS[dd.getUTCMonth()]}`, tx, notas, at: FieldValue.serverTimestamp(), likedBy: {} });
      }
      out.rachasRep = G.day;
    }

    // c) Compromisos: si llegó a tiempo el día que se comprometió, Rosita lo celebra
    const cs = await db.collection("posts").where("kind", "==", "compromiso").where("abierto", "==", true).get();
    for (const d of cs.docs) {
      const c = d.data();
      if (!c.para || now - ms(c.at) > 10 * 864e5) { await d.ref.update({ abierto: false, res: "no" }); continue; }
      if (c.para > G.day) continue;
      for (let k = 0; k < 7 && RS.addD(c.para, k) <= G.day; k++) await getDia(RS.addD(c.para, k));
      const cambios = full ? full.cambios : (await db.collection("cambios").where("sid", "==", c.by).get()).docs.map(x => ({ id: x.id, ...x.data() }));
      const v = R.revisarCompromiso(c, { staff, H, cambios, hist, today: G.day });
      if (!v) continue;
      await d.ref.update({ abierto: false, res: v.res, ...(v.t ? { llego: v.t } : {}) });
      if (v.res === "ok") {
        const p = staff[c.by] || {}, rx = Object.keys(c.likedBy || {});
        const notify = [...new Set([...activos.filter(x => x.store && x.store === p.store).map(x => x.id), ...rx, c.by])];
        // La hora de llegada ya no está en el día (privacidad): se toma de su marca de entrada
        if (!v.t) { const m = await db.collection("marks").where("sid", "==", c.by).where("day", "==", v.dia).where("type", "==", "entrada").limit(1).get(); v.t = m.empty ? "" : m.docs[0].data().hm; }
        await db.doc("posts/cumplio-" + d.id).set({ kind: "auto", kind2: "cumplio", by: "rosita", src: "personal", who: c.by, comp: d.id, t: v.t || null, title: `¡${nombre(c.by)} cumplió su compromiso!`, tx: `Se comprometió a llegar puntual y llegó${v.t ? ` a las ${v.t}` : " a tiempo"} 🔥 ¡Así se hace!`, notify, at: FieldValue.serverTimestamp(), likedBy: {} });
      }
    }
    return out;
  }

  // 0) Olvidé mi PIN: avisa a Gerencia y Sistemas de cada solicitud nueva (se envía abajo, con los avisos personales)
  try {
    const preq = await db.collection("pinReq").where("estado", "==", "pendiente").get();
    const ger = activos.filter(p => ["admin", "sistemas"].includes(p.role)).map(p => p.id);
    for (const d of preq.docs) {
      if (d.data().avisado) continue;
      const b = db.batch();
      ger.filter(g => g !== d.id).forEach(g => b.set(db.collection("avisos").doc(), { to: g, from: d.id, type: "pinpide", post: null, c: false, tx: "Autorízalo en Gestión → Personas", at: FieldValue.serverTimestamp(), read: false, sent: false }));
      b.update(d.ref, { avisado: true });
      await b.commit();
    }
  } catch (e) { console.error("pinReq", e.message); }

  // 1) Avisos personales
  const pend = await db.collection("avisos").where("sent", "==", false).limit(300).get();
  const lote = db.batch(); let nLote = 0;
  for (const d of pend.docs) {
    const a = d.data(), viejo = now - ms(a.at) > 6 * 3600e3;
    if (!viejo && a.to && tokens[a.to]) {
      const quien = nombre(a.from);
      const title = { puesto: `🏷️ ${quien} te asignó un puesto nuevo`, comment: `💬 ${quien} comentó tu publicación`, reply: `💬 ${quien} también comentó`, mention: `@ ${quien} te mencionó`, reco: `👏 ${quien} te dio un reconocimiento`, salida: `⏰ ${quien} registró tu salida`, xpide: `🌙 ${quien} pide horas extra`, pinpide: `🔑 ${quien} olvidó su PIN`, hpide: `🕐 ${quien} envió cambios de horario`, haut: a.c ? `✅ ${quien} aprobó tus cambios de horario` : `🕐 ${quien} no aprobó tus cambios de horario`, hesp: `⭐ ${quien} te asignó un día especial`, tpide: `🔄 ${quien} te pide cambiar de turno`, tjefa: `🔄 Cambio de turno por aprobar`, taut: a.c ? `✅ ${quien} aceptó cambiar de turno contigo` : `🔄 ${quien} no puede cambiar de turno contigo`, xaut: a.c ? `✅ ${quien} autorizó tus horas extra` : `🌙 ${quien} respondió tu solicitud de horas extra` }[a.type] || `🔔 ${quien}`;
      await enviar([a.to], { title, body: a.tx || "", link: ["puesto", "salida", "xpide", "xaut", "pinpide", "hpide", "haut", "hesp", "tpide", "tjefa", "taut"].includes(a.type) ? APP : `${APP}?p=${a.post || ""}${["comment", "reply"].includes(a.type) || a.c ? "&c=1" : ""}`, tag: a.post ? "p-" + a.post : a.type === "salida" ? "salida" : "" });
    }
    lote.update(d.ref, { sent: true }); nLote++;
  }
  if (nLote) await lote.commit();

  // 6) Rachas (antes de las publicaciones nuevas, para que el reporte y los festejos se avisen en esta misma vuelta)
  const rachasEstado = await rachas().catch(e => { console.error("rachas", e); return {}; });

  // 7) Rossa Awards: publicaciones programadas de Rosita (se avisan abajo, en esta misma vuelta)
  const coliseoHechos = [...(meta.coliseo || [])];
  const colPend = coliseoPendientes(meta, now);
  // Si se juntaron varias (vuelta atrasada), solo sale la más reciente: "Faltan 15 minutos" no tiene sentido después de las 2:00.
  colPend.slice(0, -1).forEach(x => coliseoHechos.push(x.id));
  for (const x of colPend.slice(-1)) {
    try {
      await db.doc("posts/" + x.id).create({ kind: "auto", kind2: "coliseo", by: "rosita", src: "personal", icon: x.icon, title: x.title, tx: x.tx, link: COLISEO_URL, at: FieldValue.serverTimestamp(), likedBy: {} });
      console.log("Rosita: publicado " + x.id);
    } catch (e) { if (e.code !== 6) { console.error("coliseo", x.id, e.message); continue; } } // 6 = ya existía
    coliseoHechos.push(x.id);
  }

  // 2) Publicaciones nuevas para todos
  let last = meta.last || now - 10 * 60e3, maxAt = last;
  const nuevas = await db.collection("posts").where("at", ">", Timestamp.fromMillis(last)).orderBy("at").limit(50).get();
  for (const d of nuevas.docs) {
    const it = d.data(), at = ms(it.at); maxAt = Math.max(maxAt, at);
    if (now - at > 3 * 3600e3) continue;
    const link = `${APP}?p=${d.id}`;
    if (it.kind === "anuncio") {
      const quien = activos.filter(p => p.id !== it.by && (!it.aud || it.aud === "all" || p.store === it.aud)).map(p => p.id);
      await enviar(quien, { title: `📣 Anuncio de ${nombre(it.by)}`, body: it.tx, link, tag: "p-" + d.id });
    } else if (it.kind === "auto" && it.kind2 === "cumplio") {
      await enviar((it.notify || []).filter(x => x !== it.who), { title: `🎉 ¡${nombre(it.who)} cumplió su compromiso!`, body: it.tx || "Llegó puntual 🔥", link, tag: "p-" + d.id });
      await enviar([it.who], { title: "🔥 ¡Cumpliste tu compromiso!", body: "Rosita lo publicó en Novedades. ¡Tu racha vuelve a encenderse!", link, tag: "p-" + d.id });
    } else if (it.kind === "auto" && it.kind2 === "coliseo") {
      await enviar(activos.map(p => p.id), { title: `${it.icon || "🏛️"} ${it.title || "Rossa Awards"}`, body: it.tx || "", link: it.link || link, tag: "coliseo" });
    } else if (it.kind === "auto" && it.kind2 === "rachas") {
      await enviar(activos.map(p => p.id), { title: "🔥 Rosita Noticias · Rachas", body: it.tx || "Mira cómo amanecieron las rachas", link, tag: "rosita-rachas" });
    } else if (it.kind === "auto") {
      const title = it.kind2 === "noticiero" ? "🎙️ Rosita Noticias" : it.kind2 === "tabla" ? "🏆 Así va la Arena" : `⚡ ${it.title || "Última hora"}`;
      const body = it.kind2 === "noticiero" ? ((it.notas || [])[0] || {}).h || it.tx : it.kind2 === "tabla" ? it.tx : (it.tx || it.title);
      await enviar(activos.map(p => p.id), { title, body: body || "Entra a Rosita para ver las novedades", link, tag: "rosita-" + (it.kind2 || "auto") });
    }
  }

  // 3) Cumpleaños (una vez al día, desde las 8:00)
  let cumple = meta.cumple || "";
  if (G.h >= 8 && cumple !== G.day) {
    for (const p of activos.filter(x => x.cumple === G.md)) await enviar(activos.filter(x => x.id !== p.id).map(x => x.id), { title: `🎂 Hoy cumple años ${nombre(p.id)}`, body: "Entra a Rosita y déjale tu saludo 🎉", link: APP, tag: "cumple-" + p.id });
    cumple = G.day;
  }
  // 5) Permisos y descansos
  const ausHoy = await ausencias();
  await db.doc("meta/push").set({ last: maxAt, cumple, ausHoy, ...rachasEstado, en: now, full: now, diasPriv, coliseo: coliseoHechos }, { merge: true });

  // 4) Limpieza
  for (const [sid, tks] of Object.entries(malos)) { try { await db.doc("privado/" + sid).update(...[...new Set(tks)].flatMap(t => [new FieldPath("tk", t), FieldValue.delete()])); } catch (e) { console.error("limpieza", e.message); } }
  const viejos = await db.collection("avisos").where("at", "<", Timestamp.fromMillis(now - 21 * 864e5)).limit(400).get();
  if (!viejos.empty) { const b = db.batch(); viejos.docs.forEach(d => b.delete(d.ref)); await b.commit(); }
  console.log(`Listo: ${pend.size} avisos revisados, ${nuevas.size} publicaciones nuevas, ${enviados} notificaciones enviadas, ${Object.keys(tokens).length} personas con avisos activos.`);
})().catch(e => { console.error(e); process.exit(1); });
