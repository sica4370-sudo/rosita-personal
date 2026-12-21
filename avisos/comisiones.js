/* Rosita Talento · comisiones desde Hiboutik
   Lo ejecuta GitHub Actions cada noche (y a mano desde la pestaña Actions).
   1) Lee de Hiboutik las ventas cerradas de los últimos días (todas las tiendas) con el detalle de cada línea.
   2) Por vendedor de Hiboutik suma la venta que comisiona:
      - no comisionan las líneas de costuras ni de envíos (por nombre de producto o de categoría),
      - en un cambio (vale + prenda nueva en la misma venta) cuenta solo la diferencia, a quien cobra el cambio,
      - una devolución de dinero (venta solo con vales, total negativo) se resta a quien hizo la venta original.
   3) Guarda el resumen del día en hibDias/{AAAA-MM-DD} (solo servidor) y arma comisiones/{AAAA-MM}__{persona}
      para cada persona de Rosita Talento conectada a su vendedor de Hiboutik (staff.hib).
   El repositorio es público: el registro de GitHub muestra solo conteos, nunca nombres ni montos.
   Necesita los secretos ROSITA_SERVICE_ACCOUNT, HIBOUTIK_USUARIO y HIBOUTIK_CLAVE: el mismo usuario de solo lectura
   (TABLERO CEO) que usa la Arena D'La Rossa. Cada asesora vende con su propio usuario de Hiboutik.
   Variables opcionales: DIAS (cuántos días hacia atrás, 3 por defecto) o DESDE=AAAA-MM-DD; MUESTRA=1 imprime
   la forma (solo las llaves, sin valores) de una venta para revisar la API. */
const admin = require("firebase-admin");
const KEY = process.env.ROSITA_SERVICE_ACCOUNT, HU = process.env.HIBOUTIK_USUARIO, HK = process.env.HIBOUTIK_CLAVE;
const CUENTA = process.env.HIBOUTIK_CUENTA || "regalodd";
if (!KEY || !HU || !HK) { console.log("Faltan secretos (ROSITA_SERVICE_ACCOUNT, HIBOUTIK_USUARIO o HIBOUTIK_CLAVE): todavía no se leen comisiones."); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(KEY)) });
const db = admin.firestore();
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

const ventaCache = new Map();
async function venta(id) {
  if (!ventaCache.has(id)) { const r = await hib(`/sales/${id}`); ventaCache.set(id, Array.isArray(r) ? r[0] : r); }
  return ventaCache.get(id);
}
// Vendedor de la venta original de una línea devuelta
async function vendedorOriginal(lineId) {
  try {
    const l = await hib(`/sale_line_item/${lineId}`), li = Array.isArray(l) ? l[0] : l;
    if (!li || !li.sale_id) return null;
    const v = await venta(li.sale_id);
    return v && v.vendor_id ? String(v.vendor_id) : null;
  } catch (e) { return null; }
}

let catNom = {};
const montoLinea = l => l.item_total_gross != null ? num(l.item_total_gross) : num(l.product_price) * num(l.quantity || 1);
const excluida = l => EXCLUYE.test(`${l.product_model || ""} ${l.category_name || catNom[l.product_category] || ""}`);

async function resumenDia(day, tiendas, stats) {
  const [y, m, d] = day.split("-");
  const vend = {}, nombres = {};
  const V = id => (vend[id] = vend[id] || { v: 0, n: 0, dv: 0, ex: 0 });
  for (const t of tiendas) {
    const ventas = await paginas(`/closed_sales/${t}/${y}/${+m}/${+d}`);
    for (const s0 of ventas) {
      const s = s0.line_items ? s0 : await venta(s0.sale_id);
      if (!s) continue;
      if (process.env.MUESTRA === "1" && !stats.muestra) { stats.muestra = true; console.log("::notice title=Forma de una venta::" + JSON.stringify(forma(s))); }
      const caja = String(s.vendor_id ?? "0");
      if (process.env.MUESTRA === "1" && lista(s.line_items).some(l => num(l.item_total_gross) < 0)) {
        stats.neg = stats.neg || [];
        if (stats.neg.length < 40) stats.neg.push([s.sale_id, s.store_id, s.vendor_id, lista(s.line_items).map(l => [Math.sign(num(l.item_total_gross)), l.line_item_id_return, l.credit_note, l.credit_note_id].join(":")).join(" ")].join(" | "));
      }
      if (s.vendor_first_name || s.vendor_last_name) nombres[caja] = `${s.vendor_first_name || ""} ${s.vendor_last_name || ""}`.trim();
      const lineas = lista(s.line_items);
      let base = 0, ex = 0, nuevas = 0;
      const devs = [];
      for (const l of lineas) {
        const a = montoLinea(l);
        if (excluida(l)) { ex += a; continue; }
        base += a;
        if (a > 0) nuevas++; else if (a < 0) devs.push({ a, ret: l.line_item_id_return });
      }
      // Si la suma de líneas no da el total de la venta (vale cobrado como pago, descuento global…), se cuenta para revisarlo
      const tot = s.total != null ? num(s.total) : s.sale_total_gross != null ? num(s.sale_total_gross) : null;
      if (tot != null && Math.abs(tot - (base + ex)) > 0.05) stats.dif++;
      V(caja).ex = r2(V(caja).ex + ex);
      if (!nuevas && devs.length && base < 0) {
        // Devolución de dinero: a quien hizo la venta original
        for (const x of devs) {
          const orig = (x.ret && await vendedorOriginal(x.ret)) || caja;
          V(orig).v = r2(V(orig).v + x.a); V(orig).dv = r2(V(orig).dv + x.a);
          if (orig !== caja) stats.devOrig++;
        }
        stats.dev++;
      } else {
        V(caja).v = r2(V(caja).v + base);
        if (devs.length) stats.cambios++;
        if (base !== 0) V(caja).n++;
      }
      stats.ventas++;
    }
  }
  return { vend, nombres };
}

(async () => {
  const hoy = hoyGT();
  const desde = process.env.DESDE && /^\d{4}-\d{2}-\d{2}$/.test(process.env.DESDE) ? process.env.DESDE : addD(hoy, -(Math.max(1, +process.env.DIAS || 3) - 1));
  const meta = db.doc("meta/hiboutik");
  const stats = { ventas: 0, dev: 0, devOrig: 0, cambios: 0, dif: 0 };
  try {
    const tiendas = lista(await hib("/stores/")).map(s => s.store_id).filter(Boolean);
    if (!tiendas.length) throw new Error("Hiboutik no devolvió tiendas");
    // Nombres de todos los usuarios de Hiboutik (para conectar a cada persona aunque aún no haya vendido)
    const usuarios = lista(await hib("/users/").catch(() => null));
    const nomU = u => [u.user_first_name ?? u.first_name, u.user_last_name ?? u.last_name].filter(Boolean).join(" ").trim() || u.user_name || u.name || "";
    const todosNombres = Object.fromEntries(usuarios.map(u => [String(u.user_id ?? u.id ?? ""), nomU(u)]).filter(([id, n]) => id && n));
    catNom = Object.fromEntries(lista(await paginas("/categories/")).map(c => [c.category_id, c.category_name || ""]));
    const meses = new Set();
    for (let day = desde; day <= hoy; day = addD(day, 1)) {
      const { vend, nombres } = await resumenDia(day, tiendas, stats);
      Object.assign(todosNombres, nombres);
      await db.doc(`hibDias/${day}`).set({ vend, at: admin.firestore.FieldValue.serverTimestamp() });
      meses.add(day.slice(0, 7));
    }
    // Personas conectadas a su vendedor de Hiboutik
    const staff = await db.collection("staff").get(), porVend = {};
    staff.docs.forEach(d => { const h = d.data().hib; if (h != null && h !== "") porVend[String(h)] = d.id; });
    const sinConectar = {};
    for (const mes of meses) {
      const ds = await db.collection("hibDias").where(admin.firestore.FieldPath.documentId(), ">=", mes + "-01").where(admin.firestore.FieldPath.documentId(), "<=", mes + "-31").get();
      const per = {};
      ds.docs.forEach(doc => {
        const dd = doc.id.slice(8), q = +dd <= 15 ? 1 : 2;
        for (const [vid, x] of Object.entries(doc.data().vend || {})) {
          const sid = porVend[vid];
          if (!sid) { if (x.v) sinConectar[vid] = r2((sinConectar[vid] || 0) + x.v); continue; }
          const p = per[sid] = per[sid] || { d: {}, v1: 0, v2: 0, dv1: 0, dv2: 0 };
          const e = p.d[dd] = p.d[dd] || { v: 0, n: 0, dv: 0 };
          e.v = r2(e.v + x.v); e.n += x.n || 0; e.dv = r2(e.dv + (x.dv || 0));
          p["v" + q] = r2(p["v" + q] + x.v); p["dv" + q] = r2(p["dv" + q] + (x.dv || 0));
        }
      });
      const viejos = await db.collection("comisiones").where("mes", "==", mes).get();
      const batch = db.batch();
      viejos.docs.forEach(d => { if (!per[d.data().sid]) batch.delete(d.ref); });
      for (const [sid, p] of Object.entries(per)) {
        batch.set(db.doc(`comisiones/${mes}__${sid}`), { sid, mes, pct: PCT, ...p, c1: r2(Math.max(0, p.v1) * PCT / 100), c2: r2(Math.max(0, p.v2) * PCT / 100), at: admin.firestore.FieldValue.serverTimestamp() });
      }
      await batch.commit();
    }
    const antes = (await meta.get()).data() || {};
    await meta.set({ ...antes, ok: true, err: null, at: admin.firestore.FieldValue.serverTimestamp(), desde, hasta: hoy, vend: { ...(antes.vend || {}), ...todosNombres }, sin: sinConectar, stats });
    if (stats.neg) console.log("::notice title=Ventas con lineas negativas::" + stats.neg.join(" ;; "));
    delete stats.neg;
    console.log(`::notice title=Comisiones::Listo: ${desde} a ${hoy}, ${tiendas.length} tiendas, ${stats.ventas} ventas, ${stats.cambios} cambios, ${stats.dev} devoluciones (${stats.devOrig} a la vendedora original), ${stats.dif} ventas cuyo total no cuadra con sus líneas, ${Object.keys(porVend).length} personas conectadas, ${Object.keys(sinConectar).length} vendedores sin conectar, ${llamadas} llamadas a Hiboutik.`);
  } catch (e) {
    console.log("::error title=Comisiones::" + e.message);
    await meta.set({ ok: false, err: String(e.message).slice(0, 200), at: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    process.exit(1);
  }
})();
