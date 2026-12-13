# Rosita · Talento

App del equipo (antes "Rosita Personal") de **Textiles D'La Rossa**: marcaje con ubicación, horarios y días de descanso, muro estilo red social (notas, anuncios, fotos de tienda y reconocimientos) y gestión de personal.

Hecho por **Rosita Labs**.

## Cómo está armada

| Pieza | Para qué |
|---|---|
| `public/` | La app que se publica (HTML, estilos, ícono, modo instalable) |
| `src/app.js` | Toda la lógica de la app (se compila a `public/app.js` con `npm run build`) |
| `src/data.js` | Roles, departamentos, tiendas y horarios iniciales |
| `src/config.js` | **Configuración de Firebase del proyecto** |
| `firestore.rules` | Reglas de seguridad: quién puede ver y cambiar qué |
| `.github/workflows/deploy.yml` | Publica sola la app cada vez que se sube un cambio |

Base de datos: Cloud Firestore (plan gratuito Spark). Las fotos se guardan comprimidas dentro de la base de datos, así que **no hace falta activar Cloud Storage**.

## Puesta en marcha (una sola vez)

1. **Firebase** → crea el proyecto `rosita-personal` (sin Google Analytics).
2. **Authentication** → Comenzar → activa **Correo electrónico/contraseña**.
3. **Firestore Database** → Crear base de datos → modo producción → ubicación `us-central1`.
4. **Configuración del proyecto → Tus apps → Web (</>)** → registra la app "Rosita Personal" → copia el bloque `firebaseConfig` y pégalo en `src/config.js`.
5. **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada** → se descarga un archivo `.json`.
6. En **GitHub → el repositorio → Settings → Secrets and variables → Actions → New repository secret**:
   nombre `FIREBASE_SERVICE_ACCOUNT`, valor: todo el contenido del `.json`.
7. Sube el código a la rama `main`. GitHub Actions publica la app en `https://rosita-personal.web.app`.

## Primer ingreso

La primera vez que se abre la app pide crear la cuenta de **Gerencia** (nombre, puesto y PIN). Esa cuenta crea a todo el personal en **Gestión → Personas**: nombre, puesto, rol, departamento, tienda, horario, día de descanso y PIN inicial.

- **Horarios** (Gestión → Horarios): plantillas con entrada, salida, días que se trabaja y tolerancia (el almuerzo está desactivado por ahora: `LUNCH_ON` en `src/app.js`).
- **Salidas sin marcar** (Gestión → En vivo): Gerencia o el jefe del área da la salida a quien la olvidó; la persona ve un aviso al abrir la app y confirma que lo leyó (`salidasGer`).
- **Tiendas** (Gestión → Tiendas): en cada tienda, toca *Usar mi ubicación actual* estando ahí, para que el marcaje verifique que la persona está en su tienda.
- **Descansos** (Gestión → Descansos): cuando alguien necesita faltar, en vez de descontarle se **mueve su descanso** a otra fecha. Lo aprueba Gerencia o el jefe de su departamento.

## Semana de práctica y "solo entrada y salida"

- **Práctica**: antes de `INICIO_OFICIAL` (`src/data.js`, hoy `2026-12-14`) los marcajes son de prueba: se guardan, pero no cuentan en rachas, insignias, asistencia de planilla ni en el reporte de rachas de Rosita Noticias. En Inicio aparece un aviso 🧪.
- **Solo entrada y salida** (Gestión → Horarios → *Elegir quién marca solo entrada y salida*): a quien se marque se le pone el horario temporal `h-libre` (flexible, sin hora fija ni tardanzas) y se guarda el que tenía en `horarioAntes`. Oficina y On line van desmarcadas. Al desmarcar a alguien regresa a su horario anterior; si la jefa de Ventas le asigna horario en Equipos, sale sola de este modo.

## Asignar horarios (jefa de Ventas) y aprobación de Gerencia

**Gestión → Asignar horarios** reemplaza las plantillas por tienda:

- **Horario de la tienda** (`stores/{id}.hor`): jornada completa, días de mercado con otra hora (por ejemplo martes y sábado 7:30–17:45), turnos opcionales **Mañana / Tarde / Mixto** (centros comerciales) y tolerancia.
- **Días de cada persona** (`staff.asig`): una tabla persona × día (Lun…Dom) donde se toca cada casilla: **C** completo, **M** mañana, **T** tarde, **X** mixto, **·** descansa. Esa semana se repite mes a mes hasta que se cambie. Quien la tiene queda con `horario: 'h-tienda'` y la app arma su horario del día con `horAsig()` (`src/data.js`).
- **Aprobación**: lo que envía la jefa queda en `hcambios` como *pendiente* y a Gerencia le llega un aviso. Gerencia ve el antes y el después y aprueba o no; mientras tanto la persona sigue con lo anterior. Lo que guarda Gerencia se aplica directo y queda en el registro.
- **Desde cuándo**: hoy, el 1 del mes siguiente u otra fecha. Si es futura se guarda en `asigN`/`asigNDesde` y se activa sola ese día (la activa `avisos/enviar.js` o la app de Gerencia al abrirse).
- En **Equipos** la jefa solo mueve personas de tienda; los días y turnos van por aquí. El pago semanal sigue detectando a quien trabaja solo martes y/o sábado, ahora por sus días asignados.

## Olvidé mi PIN

En la pantalla del PIN está **¿Olvidaste tu PIN?** → **Solicitar nuevo PIN**. Gerencia recibe un aviso al celular y la solicitud aparece arriba en **Gestión → Personas** (con un contador en la pestaña), con **Autorizar** o **No**. Sistemas también puede autorizarla.

Al autorizar, el PIN anterior deja de servir. Cuando la persona vuelve a tocar su foto **en el mismo celular desde donde lo pidió**, entra sola y la app le pide crear su PIN nuevo. Si lo pidió alguien más a su nombre, no le sirve: la llave secreta queda solo en el celular que hizo la solicitud. Si la persona se acuerda de su PIN y entra normal, la solicitud se cancela sola.

Datos: `pinReq/{persona}` (estado de la solicitud, sin secretos) y `pinReqK/{persona}` (la llave del celular; solo la leen Gerencia y Sistemas y se borra al decidir).

## Planilla y control de personal

**Gestión → Planilla 💰** junta en un solo lugar lo que se paga y lo que cada persona marcó:

- Cada persona tiene un **código de colaborador** (`DLR-REG-01`, `DLR-OFI-03`, `DLR-FUN-01`…). Es de la persona: si la mueven de tienda solo cambia su tienda. Se edita en Personas → editar; al crear a alguien se sugiere el siguiente código libre. El botón *Asignar códigos* reparte de una vez los de la lista inicial (`CODIGOS_INI` en `src/data.js`).
- Por mes: **1ª quincena (1–15)**, **2ª quincena (16–fin)** y **horas extra autorizadas** en quetzales, con el motivo o quién autorizó. Queda guardado quién escribió cada monto y cuándo.
- Junto a cada monto se ve la asistencia de esa quincena (días, tardanzas, días sin marcar, permisos, salidas que marcó el jefe) y las horas extra registradas en la app, con una referencia de pago (salario ÷ 30 ÷ 8 × horas).
- **Excel**: descarga el mes en CSV (montos + asistencia).
- **Vista estilo Excel**: una tabla con foto, nombre completo, código y tienda de cada persona; se escribe directo en las celdas (Enter baja, Tab avanza, Escape deshace) y cada celda se guarda sola. En PC la app se abre a lo ancho; en el teléfono la tabla se desliza de lado con el nombre fijo.
- **Salario mensual** (`salarios/base`): lo asigna solo Gerencia en la columna azul; lo ven quienes ven la planilla. En gris se sugiere la mitad para cada quincena, y los botones *↧ 1ª/2ª con salario* llenan las celdas vacías con esa mitad (sin tocar lo ya escrito). La referencia de horas extra usa salario ÷ 30 ÷ 8 × horas.
- **Acceso** (`meta/planillaAcceso`): *Llena* (`sids`, la encargada de pagos) escribe montos; *Solo ve* (`ver`, Contabilidad) ve montos y asistencia para cuadrar cuentas. Gerencia siempre. Nadie más ve montos, ni la propia persona. Los montos viven en `planilla/{AAAA-MM}`.

## Horas extra con autorización (solo oficina)

Las horas extra solo se pagan al personal de oficina. Esa persona toca **🙋 Solicitar horas extra** (para hoy o mañana, cuántas horas y qué va a hacer); Gerencia la autoriza en **Gestión → Horas extra** (también le llega aviso al celular). Ya autorizada, ese día le aparece **🌙 Iniciar horas extra** y luego **Terminar**; lo trabajado queda registrado (`marks` con `aut`) y aparece en la planilla. Sin autorización el botón no existe. El personal de tienda no marca horas extra. Datos: `extras/{id}`.

## Comisiones

En la planilla, columna **Comisión (Q)**: se escribe a mano y suma al total. Más adelante se llenará desde Hiboutik.

## Equipos (jefes de área)

**Gestión → Equipos**: la jefa de Ventas (o cualquier jefe de área) cambia de **tienda**, **horario** y **día de descanso** a la gente de su área, una por una o con *Horario para todo el equipo* por tienda. No puede cambiar roles, códigos ni a otros jefes; Gerencia puede con todos. El código de la persona no cambia cuando la mueven.

## Primer ingreso y perfil

- **Crear usuarios de la hoja** (Personas, solo Gerencia): crea de una vez al personal de la lista de planilla que aún no está en la app, cada quien con un **PIN temporal** que se muestra una sola vez (se puede descargar).
- La primera vez que alguien entra, la app le pide: **crear su propio PIN** (si tenía uno temporal), **foto de perfil**, **celular/WhatsApp**, **cumpleaños**, **contacto de emergencia**, y opcionalmente **su frase** y **lo que le gusta**.
- Quién ve qué: la frase, los gustos y el cumpleaños los ve todo el equipo en el perfil. El celular (`fichas/{persona}`) lo ven la persona, Gerencia, su jefe de área y quienes manejan la planilla. El contacto de emergencia (`emergencia/{persona}`) solo la persona y Gerencia.
- Cada quien puede actualizar sus datos en Perfil → *Actualizar mis datos*.

## Roles

| Rol | Puede |
|---|---|
| Gerencia | Todo |
| Sistemas | Crear usuarios y restablecer PINs |
| Fundadores | Ver En vivo, publicar anuncios y reconocer |
| Jefe de área | Ver En vivo, aprobar descansos de su departamento, publicar y reconocer |
| Encargada | Publicar fotos y anuncios de su tienda y reconocer a su equipo |
| Asesora / Apoyo | Marcar, escribir notas, reaccionar y pedir cambio de descanso |

## Desarrollo local

```bash
npm install
npm run build
npm run emu                      # emuladores de Firebase (Auth + Firestore)
cd public && python3 -m http.server 5055
# abrir http://localhost:5055/?emu=1
```

## Publicación

La app se publica sola en **GitHub Pages** (`.github/workflows/pages.yml`) cada vez que se sube un cambio a `main`:
https://talento.rositalabs.com/ (dominio propio; https://sica4370-sudo.github.io/rosita-personal/ redirige ahí)

Las reglas de Firestore (`firestore.rules`) se publican desde la consola de Firebase → Firestore → Reglas, o con `npm run deploy`. El flujo `firebase-deploy.yml` (Firebase Hosting) queda como opción manual.

## Visitas de Gerencia (tiendas de centro comercial)

- **Quién visita:** los jefes de área (Ventas, Mercadeo, Operaciones, Contabilidad), Sistemas y el auxiliar contable (rol apoyo, área Contabilidad). Gerencia y fundadores no registran visitas: solo ven dónde está cada quien. En Inicio tienen *¿Visitas una tienda?* → **Registrar mi llegada**: escanean el QR con la cámara (desde la app) o eligen la tienda y escriben los 6 números. Mientras están de visita ven *De visita en …* con **Marcar salida** o **Pasar a otra tienda** (eso marca la salida de la anterior). Si marcan su salida de jornada, también sale la visita.
- **Quién muestra el código:** el personal (asesoras, encargadas, apoyo) de tiendas marcadas como *centro comercial*. En Inicio → **Código de visita** aparece un QR y 6 números que **cambian cada minuto**. Cuando alguien registra su llegada, en su pantalla sale *✅ … registró su llegada*.
- **Seguridad:** el código vive en `visitaCod/{tienda}` y solo lo leen las de esa tienda; quien visita solo lo escribe en su visita y la regla lo compara (vale 90 s; el anterior, 20 s más). Una foto del código no sirve después.
- **Salida:** también con código. *Marcar salida* pide escanear el QR o escribir el código de esa tienda (en la bodega, el QR impreso; en otro lugar, la ubicación). Si pasan a otro lugar o marcan la salida de su jornada, la visita se cierra sola y en Gestión → Visitas dice *sin código*.
- **Bodega u otro lugar sin personal:** en Gestión → Tiendas se marca *Visitas con QR impreso* y Gerencia imprime su QR (🖨️ *Ver e imprimir el QR de visitas*). Ese QR no cambia; su llave está en `visitaFija/{lugar}` y solo la lee Gerencia. *Cambiar el QR* invalida el impreso.
- **Evento, capacitación u otro lugar:** quien visita escribe dónde está; se guardan su ubicación GPS y la hora. En Gestión → Visitas sale como *sin código* con enlace al mapa.
- **Gestión → Visitas 🏬** (Gerencia, fundadores y quienes visitan): quién está de visita ahora, visitas de hoy por tienda y los últimos 7 días (hora de llegada y salida, tiempo, QR o código, y si el GPS lo ubicó fuera de la tienda).
- Datos: `visitas/{id}` = `{ sid, store, day, hmIn, in, cod, via, gps, hmOut, out, outVia }`. El lector de QR usa el del navegador o `public/jsqr/jsQR.js` (Apache-2.0).

## Red social y avisos al celular

- **Comentarios** (`posts/{id}/comments`), **menciones con @**, **publicaciones de texto** con fondo de color, **visto por** (`posts/{id}.seen`), **campanita** (`avisos`) y **perfil** de cada persona.
- **Avisos al celular**: cada quien los activa desde la app (Inicio o Perfil). El celular queda guardado en `privado/{persona}`.
  En iPhone primero hay que agregar Rosita a la pantalla de inicio.
- El envío lo hace `avisos/enviar.js`, que corre en GitHub Actions cada 5 minutos (`.github/workflows/avisos.yml`), de 6:00 a. m. a 10:55 p. m.
  Necesita el secreto **`ROSITA_SERVICE_ACCOUNT`**: Firebase → Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada,
  y pegar todo el contenido del `.json` en GitHub → Settings → Secrets and variables → Actions → New repository secret.
- Se avisa de: comentarios en tus publicaciones, respuestas, menciones, reconocimientos, anuncios (a quien van dirigidos), Rosita Noticias y cumpleaños.
