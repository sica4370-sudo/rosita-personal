/* Rosita Talento · comisiones desde Hiboutik
   Lo ejecuta GitHub Actions cada noche (y a mano desde la pestaña Actions).
   1) Lee de Hiboutik las ventas cerradas de los últimos días (todas las tiendas) con el detalle de cada línea.
   2) De cada venta guarda lo que comisiona: no cuentan las líneas de costuras ni de envíos (por nombre de producto
      o de categoría). En un cambio (producto en negativo + prenda nueva en la misma venta) queda solo la diferencia.
      Se guarda en hibDias/{AAAA-MM-DD}.ventas = [{i: venta, t: tienda, u: usuario de Hiboutik, b: monto, k, h}]
      con k = 'v' venta, 'c' cambio, 'd' devolución o cancelación (total negativo).
   3) Arma comisiones/{AAAA-MM}__{persona} para cada persona conectada a su usuario de Hiboutik (staff.hib).
      Antes mira comAjustes/{venta}: Gerencia o la jefa de Ventas dicen a quién se le cuenta una venta
      (p. ej. una devolución que registró Astrid se le resta a la asesora que vendió, o una venta hecha con el
      usuario equivocado). sid vacío = no se le cuenta a nadie.
   En Hiboutik las devoluciones no quedan amarradas a la venta original (usan el producto genérico "Descuento /
   Abono / Producto desconocido" en negativo y line_item_id_return viene en 0), por eso hacen falta los ajustes.
   El repositorio es público: el registro de GitHub muestra solo conteos, nunca nombres ni montos.
   Necesita los secretos ROSITA_SERVICE_ACCOUNT, HIBOUTIK_USUARIO y HIBOUTIK_CLAVE: el mismo usuario de solo lectura
   (TABLERO CEO) que usa la Arena D'La Rossa. Cada asesora vende con su propio usuario de Hiboutik (desde el 19 dic 2026).
   Variables opcionales: DIAS (cuántos días hacia atrás, 3 por defecto) o DESDE=AAAA-MM-DD; SOLO_ARMAR=1 no lee
   Hiboutik y solo vuelve a armar las comisiones del mes (para aplicar ajustes); MUESTRA=1 imprime la forma
   (solo las llaves, sin valores) de una venta para revisar la API. */
const admin = require("firebase-admin");
const KEY = process.env.ROSITA_SERVICE_ACCOUNT, HU = process.env.HIBOUTIK_USUARIO, HK = process.env.HIBOUTIK_CLAVE;
const CUENTA = process.env.HIBOUTIK_CUENTA || "regalodd";
const SOLO_ARMAR = process.env.SOLO_ARMAR === "1";
if (!KEY || (!SOLO_ARMAR && (!HU || !HK))) { console.log("Faltan secretos (ROSITA_SERVICE_ACCOUNT, HIBOUTIK_USUARIO o HIBOUTIK_CLAVE): todavía no se leen comisiones."); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(KEY)) });
const db = admin.firestore();
const { FieldValue, FieldPath } = admin.firestore;
const TZ = "America/Guatemala";
const PCT = 1; // 1 % sobre la venta (Alan, 18 dic 2026)
const EXCLUYE = /costur|env[ií]o|paqueter|encomienda|flete/i;

const hoyGT = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const addD = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const r2 = n => Math.round(n * 100) / 100;
const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) ? n : 0; };

const BASE = (process.env.HIBOUTIK_BASE || `https://${CUENTA}.hiboutik.com/api`).replace(/\/$/, "");
const AUTH = "Basic " + Buffer.from(`${HU}:${HK}`).toString("base64");
let llamadas = 0;
async function hib(path) {
  for (let i = 0; i < 4; i++) {
    llamadas++;
    const r = await fetch(`${BASE}${path}`, { headers: { Authorization: AUTH, Accept: "application/json" } });
    if (r.status === 429 || r.status >= 500) { await new Promise(s => setTimeout(s, 1500 * (i + 1))); continue; }
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`Hiboutik respondió ${r.status} en ${path.split("/")[1]}`);
    return r.json();
  }
  throw new Error(`Hiboutik no respondió en ${path.split("/")[1]}`);
}
const lista = x => Array.isArray(x) ? x : x && typeof x === "object" ? Object.values(x) : [];
const forma = o => Array.isArray(o) ? [o.length ? forma(o[0]) : []] : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && typeof v === "object" ? forma(v) : typeof v])) : typeof o;
async function paginas(path) {
  const out = [];
  for (let p = 1; p <= 40; p++) {
    const r = lista(await hib(`${path}${path.includes("?") ? "&" : "?"}p=${p}`));
    out.push(...r);
    if (r.length < 250) break;
  }
  return out;
}

let catNom = {};
const montoLinea = l => l.item_total_gross != null ? num(l.item_total_gross) : num(l.product_price) * num(l.quantity || 1);
const excluida = l => EXCLUYE.test(`${l.product_model || ""} ${l.category_name || catNom[l.product_category] || ""}`);

// Ventas de un día en todas las tiendas, ya con lo que comisiona cada una
async function ventasDia(day, tiendas, stats) {
  const [y, m, d] = day.split("-"), out = [];
  for (const t of tiendas) {
    for (const s0 of await paginas(`/closed_sales/${t}/${y}/${+m}/${+d}`)) {
      let s = s0.line_items ? s0 : await hib(`/sales/${s0.sale_id}`);
      if (Array.isArray(s)) s = s[0];
      if (!s) continue;
      if (process.env.MUESTRA === "1" && !stats.muestra) { stats.muestra = true; console.log("::notice title=Forma de una venta::" + JSON.stringify(forma(s))); }
      let base = 0, pos = 0, neg = 0, tot = 0;
      const lp = [], ln = [], notas = [];
      for (const l of lista(s.line_items)) {
        const a = montoLinea(l); tot += a;
        if (l.product_comments) notas.push(l.product_comments);
        if (excluida(l)) continue;
        base += a; if (a > 0) { pos++; lp.push(r2(a)); } else if (a < 0) { neg++; ln.push(r2(-a)); }
      }
      // Número de la venta original escrito en una nota ("venta 40405", "#40405"): amarra la devolución exacta
      for (const v of [s.sale_misc, s.comments, s.sale_comments]) if (v) notas.push(typeof v === "string" ? v : JSON.stringify(v));
      const ref = (notas.join(" ").match(/\b\d{5}\b/g) || []).map(Number).find(n => n < +s.sale_id && n > +s.sale_id - 30000) || null;
      const total = s.total != null ? num(s.total) : tot;
      if (Math.abs(total - tot) > 0.05) stats.dif++;
      const k = neg && !pos ? "d" : neg ? "c" : "v";
      if (k === "d") stats.dev++; else if (k === "c") stats.cambios++;
      const x = { i: +s.sale_id, t: +(s.store_id || t), u: String(s.vendor_id ?? "0"), b: r2(base), k, h: String(s.completed_at || s.created_at || "").slice(11, 16) };
      if (k !== "d" && lp.length) x.l = lp.slice(0, 30);
      if (k === "d") { x.n = ln.slice(0, 30); if (ref) x.r = ref; }
      out.push(x);
      stats.ventas++;
    }
  }
  return out;
}

// Busca la venta original de una devolución: primero por el número escrito en la nota; si no, en la misma tienda
// y en los 30 días anteriores, la venta que tenga todas las prendas devueltas (mismos montos). Si hay varias
// y todas son de la misma asesora, también vale. Si no se puede saber, queda para "Revisar ventas".
function buscarOriginal(x, porTienda, porId) {
  if (x.r && porId[x.r]) return { s: porId[x.r], como: "nota" };
  const pide = (x.n || []).slice().sort((a, b) => a - b);
  if (!pide.length) return null;
  const cabe = v => { const l = (v.l || []).slice(); return pide.every(a => { const j = l.findIndex(m => Math.abs(m - a) < 0.01); if (j < 0) return false; l.splice(j, 1); return true; }); };
  const cands = (porTienda[x.t] || []).filter(v => v.i < x.i && v.dia >= x.lim && cabe(v));
  if (!cands.length) return null;
  if (new Set(cands.map(v => v.u)).size === 1) return { s: cands[cands.length - 1], como: cands.length === 1 ? "monto" : "monto (misma asesora)" };
  return null;
}

// Arma comisiones/{mes}__{persona} y comMes/{mes} (lo que ve Gerencia/jefa de Ventas en "Revisar ventas")
async function armarMes(mes) {
  const ini = addD(mes + "-01", -30);
  const [staff, ds, aj] = await Promise.all([
    db.collection("staff").get(),
    db.collection("hibDias").where(FieldPath.documentId(), ">=", ini).where(FieldPath.documentId(), "<=", mes + "-31").get(),
    db.collection("comAjustes").where("mes", "==", mes).get()]);
  const porU = {}, existe = new Set();
  staff.docs.forEach(d => { const h = d.data().hib; existe.add(d.id); if (h != null && h !== "") porU[String(h)] = d.id; });
  const ajustes = Object.fromEntries(aj.docs.map(d => [String(d.id), d.data()]));
  const porTienda = {}, porId = {}, delMes = [];
  ds.docs.forEach(doc => (doc.data().ventas || []).forEach(v => {
    const x = { ...v, dia: doc.id };
    porId[x.i] = x;
    if (x.k !== "d") (porTienda[x.t] = porTienda[x.t] || []).push(x);
    if (doc.id.startsWith(mes)) delMes.push(x);
  }));
  Object.values(porTienda).forEach(l => l.sort((a, b) => a.i - b.i));
  const per = {}, sin = {}, rev = [], compactas = [];
  let movidas = 0, auto = 0;
  for (const x of delMes) {
    const a = ajustes[String(x.i)];
    let sid, item = null;
    if (a) { sid = a.sid && existe.has(a.sid) ? a.sid : null; movidas++; }
    else if (x.k === "d") {
      const o = buscarOriginal({ ...x, lim: addD(x.dia, -30) }, porTienda, porId);
      sid = o ? porU[o.s.u] || null : null;
      if (o) auto++;
      else sid = porU[x.u] || null;     // sin amarrar: se queda con quien la registró (si es asesora) hasta que la revisen
      item = { i: x.i, t: x.t, u: x.u, b: x.b, d: x.dia, h: x.h || "", o: o ? o.s.i : null, ou: o ? o.s.u : null, como: o ? o.como : null };
    } else sid = porU[x.u] || null;
    if (a && x.k === "d") item = { i: x.i, t: x.t, u: x.u, b: x.b, d: x.dia, h: x.h || "", o: null, ou: null, como: null };
    if (item) rev.push(item);
    compactas.push([x.i, x.t, x.u, x.b, x.dia.slice(8), x.k].join("|"));
    if (!sid) { if (!a && x.b && x.k !== "d") sin[x.u] = r2((sin[x.u] || 0) + x.b); continue; }
    const dd = x.dia.slice(8), q = +dd <= 15 ? 1 : 2;
    const p = per[sid] = per[sid] || { d: {}, v1: 0, v2: 0, dv1: 0, dv2: 0, aj: 0 };
    const e = p.d[dd] = p.d[dd] || { v: 0, n: 0, dv: 0 };
    e.v = r2(e.v + x.b); p["v" + q] = r2(p["v" + q] + x.b);
    if (x.k === "d") { e.dv = r2(e.dv + x.b); p["dv" + q] = r2(p["dv" + q] + x.b); } else if (x.b) e.n++;
    if (a) p.aj++;
  }
  const viejos = await db.collection("comisiones").where("mes", "==", mes).get();
  const batch = db.batch();
  viejos.docs.forEach(d => { if (!per[d.data().sid]) batch.delete(d.ref); });
  for (const [sid, p] of Object.entries(per))
    batch.set(db.doc(`comisiones/${mes}__${sid}`), { sid, mes, pct: PCT, ...p, c1: r2(Math.max(0, p.v1) * PCT / 100), c2: r2(Math.max(0, p.v2) * PCT / 100), at: FieldValue.serverTimestamp() });
  // Todas las ventas del mes en texto corto (para buscar una por número) y las devoluciones para revisar
  batch.set(db.doc(`comMes/${mes}`), { mes, ventas: compactas.join(";"), rev, sin, at: FieldValue.serverTimestamp() });
  await batch.commit();
  if (process.env.MUESTRA === "1") console.log("::notice title=Devoluciones " + mes + "::" + rev.map(r => `${r.i}->${r.o || "?"}${r.como ? " (" + r.como + ")" : ""}`).join(", "));
  return { personas: Object.keys(per).length, conectadas: Object.keys(porU).length, sin, movidas, auto, revisar: rev.filter(r => !r.o && !ajustes[String(r.i)]).length };
}

(async () => {
  const hoy = hoyGT();
  const desde = process.env.DESDE && /^\d{4}-\d{2}-\d{2}$/.test(process.env.DESDE) ? process.env.DESDE : addD(hoy, -(Math.max(1, +process.env.DIAS || 3) - 1));
  const meta = db.doc("meta/hiboutik");
  const stats = { ventas: 0, dev: 0, cambios: 0, dif: 0 };
  try {
    const antes = (await meta.get()).data() || {};
    let nombres = antes.vend || {}, tiendasN = antes.tiendas || {};
    const meses = new Set();
    if (SOLO_ARMAR) meses.add(hoy.slice(0, 7));
    else {
      const tiendas = lista(await hib("/stores/"));
      if (!tiendas.length) throw new Error("Hiboutik no devolvió tiendas");
      tiendasN = Object.fromEntries(tiendas.map(s => [String(s.store_id), String(s.store_name || "Tienda " + s.store_id)]));
      // Nombres de los usuarios de Hiboutik (para conectar a cada persona aunque aún no haya vendido)
      const usuarios = lista(await hib("/users/").catch(() => null));
      const nomU = u => [u.user_first_name ?? u.first_name, u.user_last_name ?? u.last_name].filter(Boolean).join(" ").trim() || u.user_name || u.name || "";
      nombres = { ...nombres, ...Object.fromEntries(usuarios.map(u => [String(u.user_id ?? u.id ?? ""), nomU(u)]).filter(([id, n]) => id && n)) };
      catNom = Object.fromEntries(lista(await paginas("/categories/")).map(c => [c.category_id, c.category_name || ""]));
      for (let day = desde; day <= hoy; day = addD(day, 1)) {
        const ventas = await ventasDia(day, tiendas.map(s => s.store_id).filter(Boolean), stats);
        await db.doc(`hibDias/${day}`).set({ ventas, at: FieldValue.serverTimestamp() });
        meses.add(day.slice(0, 7));
      }
    }
    let res = { personas: 0, conectadas: 0, sin: {}, movidas: 0, auto: 0, revisar: 0 };
    for (const mes of meses) { const r = await armarMes(mes); res = { ...r, personas: res.personas + r.personas, movidas: res.movidas + r.movidas, auto: res.auto + r.auto, revisar: res.revisar + r.revisar }; }
    await meta.set({ ...antes, ok: true, err: null, at: FieldValue.serverTimestamp(), ...(SOLO_ARMAR ? {} : { desde, hasta: hoy, stats }), vend: nombres, tiendas: tiendasN, sin: res.sin });
    console.log(`::notice title=Comisiones::Listo: ${SOLO_ARMAR ? "solo armar" : `${desde} a ${hoy}, ${stats.ventas} ventas, ${stats.cambios} cambios, ${stats.dev} devoluciones o cancelaciones, ${stats.dif} ventas cuyo total no cuadra con sus líneas`}; ${res.conectadas} personas conectadas, ${res.personas} con comisión, ${res.movidas} ventas con ajuste, ${res.auto} devoluciones amarradas solas, ${res.revisar} por revisar, ${Object.keys(res.sin).length} usuarios sin conectar, ${llamadas} llamadas a Hiboutik.`);
  } catch (e) {
    console.log("::error title=Comisiones::" + e.message);
    await meta.set({ ok: false, err: String(e.message).slice(0, 200), at: FieldValue.serverTimestamp() }, { merge: true });
    process.exit(1);
  }
})();
