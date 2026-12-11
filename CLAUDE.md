# kantokeando-data

Proyecto para mostrar resultados de gateball en Perú (torneos, equipos, jugadores),
con datos recopilados manualmente del blog kantokeando.blogspot.com (2014–2026).

## Stack
- Preparación de datos: Python + pandas + openpyxl + rapidfuzz.
- Web: Astro 7, sitio estático generado en build (no SSR), en web/, sin framework
  de UI (CSS propio con variables, scripts pequeños en el navegador). Identidad
  visual "Gate-Datos" (nombre provisional, sin dominio aún); el diseño de
  referencia exportado de Claude Design está en docs/diseno/export/ (archivos
  .dc.html, solo referencia: se reescribe en Astro, no se usa tal cual).
- La web lee JSON en web/src/data/ (generado por scripts/exportar_datos.py y
  commiteado al repo). No consulta ninguna base de datos ni necesita secretos.
- Base de datos: PostgreSQL en Neon, OPCIONAL (no está en el camino de la web).
  Conexión vía SQLAlchemy + psycopg; la cadena se lee de DATABASE_URL en .env
  (python-dotenv). Nunca escribir credenciales en el código.

## Premisas
- Fuente única de verdad: el Excel en data/raw/ (un solo libro con dos hojas: "Resultados" y
  "Posiciones"; ver Tabla de posiciones). Nunca se modifica por código
  salvo pedido explícito del usuario para corregir un error puntual de tipeo
  (typos, puntuación, espacios repetidos); eso sigue siendo una excepción, no
  la norma, y cada corrección debe mostrarse al usuario antes o al confirmarla.
- La web será solo de lectura: sin CRUD, sin login, sin ingreso de datos.
- Pipeline repetible: Excel + alias → validación → JSON (web/src/data/) → astro build.
  Comandos: python scripts/exportar_datos.py (genera los JSON).
- Los JSON generados se commitean: el build de Astro no necesita Python. Son
  deterministas (sin fechas de generación), así que git diff muestra solo lo que
  cambió en los datos. Tras tocar el Excel o los alias, re-exportar.
- Neon es opcional: scripts/cargar_datos.py carga las mismas tablas a PostgreSQL
  para consultas SQL ad hoc o un posible uso futuro (API/SSR). Recrea el esquema
  en cada corrida (DROP + CREATE vía sql/schema.sql), así que correrlo varias
  veces no duplica datos.
- Ritmo de actualización: cada ~2 semanas, unos 4–8 registros nuevos. Se regenera
  TODO en cada build, a propósito: no hacer build incremental. La normalización es
  global (el nombre canónico es la variante más frecuente, y los sufijos de slug
  dependen del orden), así que un registro nuevo puede cambiar datos ya existentes,
  y un build completo siempre es coherente. Medido: ~1.200 páginas en ~20 s,
  dist/ ≈ 51 MB. Revisar esta decisión solo si el build pasa de unos minutos.
- Rutina de actualización: añadir filas al Excel → validar_nombres.py (decidir
  alias si hay nombres nuevos) → exportar_datos.py (revisar los AVISO) → commit y
  push (el hosting compila y publica). Olvidar re-exportar publica JSON viejos.
  Todo junto: python scripts/actualizar.py (valida, exporta, resume los cambios y
  compila); con --publicar además hace commit y push; --sin-build omite el build.
  Avisa si el Excel está abierto. Ver scripts/actualizar.py.
  Control de jugadores nuevos (paso 0 de actualizar.py): compara los nombres canónicos del Excel con
  data/jugadores_conocidos.txt (la base ya cargada, commiteada). Si hay nombres nuevos NO carga nada: los
  lista con parecidos y sale con código 2; el usuario decide (alias en jugadores.csv si es uno existente) y
  vuelve a correr con --confirmar-nuevos, que los agrega al registro y sigue. Sin nombres nuevos carga directo.
  Si falta el archivo, se crea con todos los jugadores actuales.
- El esquema de tablas se define en sql/schema.sql; consultas de ejemplo para
  validar el esquema están en sql/consultas_ejemplo.sql.

## Web (web/)
- Comandos (desde web/): npm run dev (desarrollo), npm run build (genera dist/),
  npm run preview. Los datos se regeneran con python scripts/exportar_datos.py.
- Rutas: / · /anio/<año>/ · /torneos/ · /torneos/<nombre-comun>/ · /torneo/<id>/
  · /videos/ · /posiciones/ (año actual) · /posiciones/<año>/ · /jugadores/ · /jugador/<slug>/ ·
  /equipos/ · /equipo/<slug>/ · /buscar/ ·
  /busqueda.json (índice del buscador, sale de web/src/data/busqueda.json).
- Estructura: src/lib/datos.ts (tipos y funciones sobre los JSON: categorías,
  campeones, palmarés, medallero), src/components/ (Bola, Logo, Header, TabBar,
  Buscador, TarjetaTorneo, PodioCategoria, MedalleroAnual, TablaPosiciones, ListaAlfabetica,
  ThemeToggle), src/layouts/Base.astro, src/styles/global.css (tokens claro/oscuro).
- Decisiones de presentación acordadas con el usuario:
  - Se muestra el primer puesto de CADA categoría (no solo "Libre": casi ningún
    torneo la tiene). Si una categoría no tiene campeón registrado, la tarjeta
    muestra su mejor resultado disponible.
  - Varios primeros puestos en una categoría (premios individuales, empates) se
    listan como filas, no una tarjeta destacada por cada uno.
  - Sin formas de arco: las tarjetas destacadas (último torneo de la portada, cabecera de la
    ficha de equipo, campeón del podio, palmarés) son rectángulos de esquinas suaves con franja
    achiote arriba y texto a la izquierda (fondo claro; la cabecera de la ficha de equipo es verde cancha,
    a pedido del usuario). Decisión del usuario: el arco con base recta parecía una lápida y el
    público es mayor. No reintroducir arcos.
  - El nombre del jugador se muestra tal como figura en los datos: el orden
    Nombre Apellido / Apellido Nombre es mixto, así que no se separa en dos partes.
  - "Otras ediciones" en la página de torneo (etiquetasEdiciones en datos.ts): el año; si el año se
    repite, "mes año" (jun 2026); si también se repite el mes, con día (6 jul 2014).
  - Nombre de categoría (nombreCategoria en datos.ts, solo al mostrar; ids y enlaces usan el nombre del
    Excel): Primera/Segunda/Tercera → "Primera Categoría"...; MasterNN → "Categoría MasterNN"; lo demás igual.
    El buscador repite la regla en su script (Buscador.astro). La frase de la franja "En curso" de la
    portada sigue con los nombres cortos ("Primera, Segunda y Tercera").
  - Puesto 0 en el Excel = reconocimiento (premio individual o mención, fuera del podio). No entra en
    podios, tarjetas, medalleros ni palmarés (esReconocimiento / categoriasDe en datos.ts). Se muestra
    aparte: sección "Reconocimientos" en la página del torneo (Reconocimientos.astro, agrupada por nombre
    del premio) y en la ficha del jugador (fuera del historial y de sus conteos de podios). Siguen
    contando en "torneos" del jugador. Los puestos 1, 2 y 3 son los únicos con bola.
  - Resultados sin categoría se agrupan como "General". Los torneos sin
    nombre_comun no aparecen en "Torneos de siempre" (sí en Por año y el buscador).
  - Los años sin torneos (según los datos) se muestran vacíos, no se ocultan.
  - Equipos extranjeros (Extranjero = "S"): no existen como equipo en la web: sin
    ficha, sin buscador, sin listado y sin enlace (ni en palmarés). Sus resultados
    SÍ se muestran en los podios de los torneos, como texto con la etiqueta
    "Extranjero", y cuentan en los medalleros de sus jugadores (que conservan su
    ficha). Se aplica en scripts/exportar_datos.py (slug null + extranjero true).
  - Jugadores extranjeros (los que solo jugaron con equipos Extranjero = "S"; hoy
    125): no existen como jugador en la web: sin ficha, sin buscador, sin listado y
    sin enlace. Su nombre sigue apareciendo como texto en los podios de los torneos
    donde jugaron. Quien jugó con un equipo extranjero y también con uno no
    extranjero conserva su ficha. Se aplica en scripts/exportar_datos.py (slug null).
  - Torneos internacionales (esInternacional en web/src/lib/datos.ts): los de tipo
    "Campeonato Internacional" más los que tienen equipos extranjeros (hoy 8). En
    la ficha del jugador se resaltan: etiqueta "Internacional" y resumen en la
    cabecera, panel "Torneos internacionales", filas marcadas en el historial y
    filtro "Internacionales". En esos torneos se muestra el lugar y el país (ubicacionTorneo en
    datos.ts; país vacío en el Excel = Perú) con su bandera (banderaTorneo en datos.ts; SVG en
    web/public/banderas/<código>.svg, de flag-icons, licencia MIT; no se usan emojis porque
    Windows no los dibuja; un país sin SVG ni entrada en CODIGO_PAIS se muestra sin bandera).
    La ficha del equipo hace lo mismo: resumen en la cabecera, panel "Torneos internacionales", filas
    marcadas y barra de filtros del historial (Todos / Solo podios / Solo títulos / Internacionales).
    La etiqueta "Internacional" también sale en la lista /torneos/ (por nombre común: "Internacional"
    si lo son todas las ediciones, "N ediciones internacionales" si solo algunas) y en las tarjetas
    de edición (TarjetaTorneo: páginas de nombre común y "Por año").
  - Torneos de tipo "Confraternidad/Integración": sus equipos solo se ocultan del
    listado /equipos/ (equipoListable en web/src/lib/datos.ts: se muestra un equipo
    si tiene al menos una participación en otro tipo de torneo, incluido uno sin
    tipo). Todo lo demás los incluye: fichas, buscador, páginas de torneo y los
    puntajes/medalleros de jugadores y equipos.
  - Compartir (Compartir.astro): un solo botón "Compartir" que despliega WhatsApp (wa.me), Facebook,
    X (Twitter) y "Copiar enlace" (enlaces normales con mensaje y URL ya escritos, sin scripts ni
    cookies de las redes; sin JavaScript el menú se ve como lista de enlaces). Se cierra con clic
    fuera, Escape, al elegir o al cambiar de página; es el mismo menú en celular y computadora (no se
    usa navigator.share). Va en torneo, equipo, jugador y tabla de posiciones (si hay datos); no en
    listados, portada ni años. Base.astro agrega etiquetas og: para la vista previa, con una imagen
    por defecto (web/public/og-default.png, 1200×630; se generó una vez desde una página temporal
    con el logo y las bolas, ya borrada). No hay "me gusta": exigiría backend y rompe la premisa estática.
  - Donaciones (analizado 2026-10-06, sin hacer): no hay botón de donar. Si se agrega, discreto
    (pie de página o "Sobre los datos"), con Yape/Plin y QR antes que Buy Me a Coffee; los datos salen
    del blog Kantokeando, así que avisar a su autor y ser transparente. El repo sigue público (un
    enlace de donación no es secreto); no poner datos personales en el repo. Pasarlo a privado no
    debería romper Cloudflare (la app de GitHub necesita acceso al repo), pero no se probó.
  - Correcciones de datos: el correo contacto@gatedatos.org.pe (alias de Cloudflare Email Routing que reenvía
    al Gmail del autor; constante CORREO_CONTACTO en datos.ts). ReportarError.astro pone, junto a Compartir en
    torneo, equipo, jugador y posiciones, un enlace mailto con asunto y cuerpo prellenados (URL de la página,
    qué está mal, dato correcto, fuente) y el correo en texto. También figura en "Sobre los datos" y en el pie.
    Política: se corrige aunque el error venga del blog, pidiendo la fuente; se publica en la siguiente
    actualización. Alternativa si el mailto se usa poco: Google Form (no hecho).
  - Fecha de datos (FechaDatos.astro, en Base.astro bajo la cabecera, todas las páginas): "Datos
    actualizados hasta el <fecha>" = fecha del último torneo registrado (ultimoTorneo en datos.ts);
    se actualiza sola al re-exportar. No es la fecha de publicación.
  - Juego NaNa-ban (https://ckomiya.itch.io/nana-ban, juego retro de gateball del autor en itch.io):
    enlace externo al final del menú de escritorio (Header.astro: "Juega NaNa-ban ↗" desde 1400 px, "NaNa-ban ↗"
    de 1100 a 1399 y solo el ícono rojo de 900 a 1099), en el pie y en una banda delgada de la portada
    (TarjetaJuego.astro; es la vía visible en celular). No va en la barra móvil (TabBar). Sin etiqueta "Nuevo",
    por decisión del usuario.
  - Enlaces de interés (EnlacesInteres.astro, portada, antes de "Sobre los datos"): blog Kantokeando (banner
    completo, por decisión del usuario), Asociación Perú Gateball (gateball.org.pe) y la página de Facebook
    "Gateballpe" (academia gratuita en AELU; logo gateballpe.webp, recortado del JPG que dio el usuario). Logos optimizados en
    web/public/enlaces/ (apg.webp, kantokeando.webp); el de APG tiene letras blancas y fondo transparente, por eso va
    sobre un recuadro oscuro. Son logos de terceros: incluir a APG en la autorización pendiente (3b).
  - Cabecera de escritorio (Header.astro, ThemeToggle.astro): con 8 elementos (logo, 7 enlaces, NaNa-ban, Tema) el
    espacio se reparte por tramos (900–999, 1000–1099, 1100–1399, 1400+; "Tema" sin texto de 900 a 1199) y se
    verificó sin desborde de 900 a 2200 px. NO hay buscador en la cabecera (no cabía dentro de la caja de 1280 px y
    se desbordaba, incluso antes de agregar "Cronograma"); hay buscador en la portada, en cada listado y en /buscar/.
    Si se agrega otro elemento al menú, volver a medir el desborde en 900–1700 px.
  - Un solo punto de verdad para puestos: componente Bola (número dentro, texto
    escrito y orden fijo; el color no es la única señal).
- Páginas generadas (con los datos actuales: 992): 531 jugadores, 205 equipos,
  190 torneos, 33 por nombre común, 13 por año, 14 de posiciones, 5 índices (/, /torneos/,
  /jugadores/, /equipos/, /buscar/) y 404. Cada registro nuevo puede sumar páginas.
- Solo el índice de búsqueda (busqueda.json, ~90 KB) viaja al navegador; los JSON
  grandes (jugadores.json ≈ 2 MB) los usa únicamente el build.
- Publicación: Cloudflare Workers con archivos estáticos (plan gratuito), conectado a GitHub
  (Workers Builds, rama main). Proyecto `gate-datos` (el name de web/wrangler.jsonc debe
  coincidir con el del panel), root directory web, build npm run build, deploy
  npx wrangler deploy, NODE_VERSION=22. URL actual:
  https://gate-datos.christian-komiya.workers.dev/. Repo público (sin secretos).
  Dominio propio gatedatos.org.pe: activo y asociado como Custom Domain al proyecto (responde
  en https://gatedatos.org.pe); `site` fijado en astro.config.mjs. Pasos
  completos, riesgos y la decisión de analítica (Cloudflare Web Analytics) en README.md,
  sección "Publicación".
- Analítica: el usuario la activó desde el panel de Cloudflare (Web Analytics, inyección
  automática, sin tocar el código; sin cookies). Verificado por el usuario el 2026-10-18:
  funciona y llegan datos en el panel (Analytics & Logs → Web Analytics). El HTML consultado con curl
  no muestra el script porque se inyecta en el borde de Cloudflare.
- Sitemap hecho y publicado: integración @astrojs/sitemap en web/astro.config.mjs (usa `site`;
  excluye /buscar/; el 404 lo excluye solo) y web/public/robots.txt con la línea Sitemap. Se genera
  en cada build (sitemap-index.xml, que apunta a sitemap-0.xml, hoy ~990 URLs).
- Google Search Console (2026-10-05): propiedad gatedatos.org.pe verificada por el usuario (no hizo
  falta subir ningún archivo HTML de verificación). Sitemap `sitemap-index.xml` enviado; el estado
  salió "No se ha podido obtener", que es normal en un sitio nuevo (se envió justo antes de
  publicarse). Verifiqué que los archivos responden 200 con tipo XML, también con el agente de
  Googlebot. Si tras ~24 h sigue igual: quitar el sitemap y reenviarlo, o enviar sitemap-0.xml.
- Uso de Cloudflare (plan gratuito, panel Usage al 2026-10-05): Workers build minutes 8 / 3.000 al
  mes; requests 0 / 100.000 al día (los archivos estáticos son gratis e ilimitados y no cuentan);
  CPU 0 ms. El único límite a vigilar son los minutos de compilación (cada build ≈ 1 min).
  Cada push a main dispara el deploy solo (1–2 min); `wrangler` desde esta máquina no tiene token.
- Pendientes para retomar (registrados 2026-10-05):
  1. Search Console: revisar en 1–2 días que el sitemap pase a "Correcto" (~994 páginas) y mirar
     Indexación → Páginas con el tiempo. Opcional: "Solicitar indexación" de la portada.
  2. (Descartado 2026-10-07, por decisión del usuario) Visor de fotos de la premiación: no se hará.
     Motivos: las fotos son del blog Kantokeando (derechos y privacidad de personas, muchas mayores),
     no existen URLs de las fotos (habría que rasparlas de ~190 artículos), cargarlas desde Blogger
     se rompe si el autor edita o borra el artículo, copiarlas infla repo y hosting, y añade trabajo
     a cada actualización. Queda el botón "Leer el artículo en el blog ↗" de cada torneo. Si se
     retomara: pedir permiso al autor y empezar con una columna opcional "fotos" en el Excel,
     cargando las imágenes desde Blogger sin copiarlas.
  3. (Hecho 2026-10-18) Analítica: el usuario confirmó que funciona en Cloudflare; "Sobre los datos"
     (portada) ya avisa que se usa analítica sin cookies, que los nombres son públicos en el blog y cómo
     pedir corrección o retiro. Tus propias visitas se cuentan y inflan las primeras semanas.
  3b. Autorización del autor del blog Kantokeando: el usuario es su amigo y la dará. Pendiente de
     conseguirla (por mensaje, y guardar constancia). Cuando llegue, agregar en "Sobre los datos" una
     frase como "Publicado con la autorización del autor del blog" (no escribirla antes de tenerla).
  4. Opcional: dominio `www.gatedatos.org.pe` (Custom Domain aparte o redirección) y desactivar la
     dirección workers.dev cuando el dominio propio esté estable.
  5. Opcional: celda con "fecha de corte" en la hoja Posiciones, para mostrar "actualizado al ..."
     en las tablas en curso. Opcional: unir fichas aparte por decidir (ver abajo).
  (Descartado 2026-10-07, por decisión del usuario) Selector de idioma (japonés y portugués de Brasil):
     no se hará; la web queda solo en español. Si se retomara: i18n de Astro con una página estática por
     idioma, diccionario de textos, fechas y plurales por idioma, y revisión de un hablante nativo; los
     datos (nombres de torneos, premios) seguirían en español salvo que se agreguen columnas al Excel.
  6. Por decidir con el usuario (Michan/Mitchan Matsuda ya se unieron a Mitsuko Matsuda): ¿"Tsukazan
     Setsuko" es la misma persona que "Setchan Tsukazan"? ¿"Setchan Ganiku" es "Sechan"/"Setsuko
     Ganiku" (ya unidas)? ¿"Shimabuko Margarita" (fila 126 del Excel) debe ser
     "Shimabukuro"? ¿"Negreiros A" es otro equipo? (hoy se tratan como distintos).

## Portada: carrusel de avisos y video temporal
- Contenido editable en web/src/lib/avisos.ts: AVISOS (imagen en web/public/avisos/, alt con el texto completo de la
  imagen, href opcional, hasta opcional) y VIDEO_TEMPORAL (id de YouTube, título, descripción, hasta). Quitar un aviso =
  borrar su entrada; con uno solo se ocultan flechas y puntos. Lo vencido (`hasta`, ISO con -05:00; vigente() en datos.ts)
  se oculta en el build y otra vez en el navegador. Hoy: "Aprende gateball" (enlaza a WhatsApp 999078274) y Panamericano
  2027 (hasta 2027-02-14); video QysGoPI_Rjs hasta 2027-02-14.
- CarruselAvisos.astro va arriba del hero. Avanza solo cada 8 s (data-intervalo; los avisos llevan texto que leer) con botón
  "Pausar/Reanudar" (WCAG 2.2.2, público mayor); se detiene con mouse encima, foco, toque o pestaña oculta; no avanza solo con
  "reducir movimiento" ni con un solo aviso; una acción manual reinicia la cuenta. Además scroll-snap, flechas, puntos y teclado; 16:9 (el recorte 21:9 cortaba la dirección del Panamericano), máx. 960 px en escritorio. VideoTemporal.astro va
  entre la banda NaNa-ban y "Por año": miniatura que al clic se convierte en el reproductor youtube-nocookie; sin JS es un
  enlace a YouTube.
- Cuenta regresiva (CuentaRegresiva.astro + lib/cuenta.ts; datos en CUENTA_REGRESIVA de avisos.ts): franja delgada arriba de
  la portada con "Faltan N días y H horas" hasta el inicio del III Panamericano (2027-02-13 08:00, hora de Lima). Solo días y
  horas, recalculada cada minuto (sin segundos ni aria-live, por el público mayor); durante el evento dice "en curso" y tras
  `hasta` (14 feb 2027) se oculta sola. Colores de la paleta (accent-bg/accent): blanco sobre el achiote del modo oscuro no
  cumple contraste. Para otro campeonato, cambiar esos datos; si ya no se usa, borrar la constante y el componente.
- Imágenes: optimizar antes de copiar (WebP ~1600-1800 px, sRGB; el original del Panamericano era CMYK, 5,4 MB el de Aprende).

## Videos (canales de YouTube)
- Página /videos/ (videos.astro + ListaVideos.astro): tarjetas de TODOS los videos de 3 canales, más recientes primero:
  Aikokai - Perú Gateball (@aikokai-perugateball303), Gateball Perú (@breciasalcedo) y Asociación Perú Gateball
  (@AsociaciónPerúGateball); CANALES_VIDEOS en datos.ts (nombre y URL; el aviso de arriba los cita). Menú de escritorio
  "Videos"; NO está en la barra móvil (se pasa pestana="buscar"). Al agregarlo se volvió a medir la cabecera y se achicó
  el relleno de los enlaces en 900–999, 1100–1399 y 1400+; sin desborde de 900 a 2200 px.
- Datos: scripts/videos_youtube.py (yt-dlp, sin clave ni cuenta) escribe web/src/data/videos.json (commiteado,
  determinista). Solo consulta la fecha exacta de los videos nuevos; los ya conocidos conservan la suya. Si un canal falla
  conserva sus videos anteriores y avisa; si no obtiene nada, no toca el archivo. actualizar.py lo corre como paso "2b"
  (no fatal; --sin-videos lo omite). El build de Astro no necesita Python ni red.
- Web: buscador con autocompletado (hasta 6 títulos; coincidencia por inicio de palabra, sin tildes), filtro por canal,
  12 videos por página (paginación en el navegador). Al hacer clic se abre un visor (<dialog>) con el reproductor
  youtube-nocookie creado solo en ese momento, y un botón "Ver en YouTube ↗" (decisión del usuario: visor en la página,
  no enlace directo). Sin JavaScript se ve la lista completa y cada tarjeta enlaza a YouTube. "Sobre los datos" lo menciona.

## Tabla de posiciones
- Hoja "Posiciones" del mismo Excel (columnas: Año, Categoría, Pos., Equipo, PJ, G, E, P, WO,
  GF, GC, DG, Pts., Estado, Actual, % Prob. campeonar, % Prob. descender). Son datos APARTE: no se
  calculan desde "Resultados", solo se muestran. Una fila = un equipo en una categoría de un año.
- scripts/transformar.py (leer_posiciones) resuelve los nombres de equipo con las mismas reglas
  que "Resultados" (mayúsculas/tildes/espacios y data/alias/equipos.csv); scripts/exportar_datos.py
  (construir_posiciones) genera web/src/data/posiciones.json y avisa de equipos sin ficha
  (no figuran en "Resultados"), estados mezclados y posiciones o equipos repetidos.
- Web: /posiciones/ muestra el año actual (o el último con tabla si el actual no tiene) y
  /posiciones/<año>/ cada año; hay página también para años sin tabla (vacía, como en "Por año").
  Menú superior "Posiciones" y pestaña en la barra móvil. Una tabla por categoría (orden Primera,
  Segunda, Tercera, Master, otras). Las columnas WO/GF/GC y las probabilidades solo se muestran
  si la categoría tiene algún dato (hoy las probabilidades están vacías). Solo número de posición,
  sin Bola ni podios (decisión del usuario, 2026-10-15), tanto en "Cerrado" como en "En curso". El equipo enlaza a su ficha
  solo si existe como equipo local.
- Columna "Actual" (S = posiciones actuales; vacío = no). Es independiente de Estado (En curso/Cerrado)
  y de la franja "En curso" de la portada. Marca las filas de las tablas vigentes (una categoría completa
  lleva "S" en todas sus filas); al empezar un año nuevo, poner "S" en sus filas y quitarla de las del año
  anterior. exportar_datos.py la pasa al JSON como `actual: true` (en la categoría y en el año) y avisa si
  hay "S" en varios años, en ninguna fila o solo en parte de una categoría. En la web (anioPosicionesActual
  en datos.ts) decide el año de /posiciones/ (etiqueta "tabla actual") y la posición de la ficha del equipo.
  Sin ninguna "S" se usa el año más reciente con datos.
- La ficha del equipo muestra una píldora "Puesto 7° de 7 · Segunda Categoría · 2026" (posicionActualDe en
  datos.ts) con el puesto del equipo en las posiciones actuales (Actual = "S"); si la categoría no está
  "Cerrado" se agrega "provisional". Si el equipo no figura en ellas, no muestra nada. Enlaza a esa tabla.
- La ficha del equipo: "Títulos por torneo" indica bajo cada torneo la categoría de los títulos
  ("Primera ×7 · Serie 1"; sin categoría = "General").
- La ficha del equipo también tiene el gráfico "Posiciones por año" (HistorialPosiciones.astro,
  historialPosiciones en datos.ts): un carril por categoría en la que jugó (Primera arriba, Master
  al final), posición 1 arriba dentro de cada carril, así que subir o bajar de categoría es un salto
  entre carriles. Solo años con la categoría "Cerrado" (el año en curso no se muestra); entre la
  primera y la última aparición del equipo, y si falta un año la línea se corta. Incluye tabla
  alternativa ("Ver como tabla"). Es SVG generado en el build, sin librerías.
- Portada: franja delgada "En curso · Tabla de posiciones <año>" (categoriasEnCurso en datos.ts)
  que aparece solo si el año actual tiene alguna categoría "En curso" y desaparece sola cuando
  todas pasan a "Cerrado". Decisión del usuario: NO poner la tabla (ni un resumen) en la portada,
  solo esa franja con enlace, para no alargarla.
- Pegar la hoja como VALORES (no fórmulas): al corregir el Excel por código, las fórmulas no se
  recalculan.

## Cronograma (eventos por venir)
- Hoja "Cronograma" del mismo Excel (columnas: Fecha, Nombre, Lugar, Horario, Observación). Son eventos, no solo
  torneos (Día de la Madre, Bonenkai...), por eso no hay columna de tipo. Horario: "9:00 - 15:00" o "Todo el día".
  leer_cronograma (transformar.py) y construir_cronograma (exportar_datos.py) generan web/src/data/cronograma.json
  (inicio/fin en HH:MM; avisos por lugar o horario vacío/no reconocido; fecha y nombre obligatorios).
  La hoja es opcional: si falta, se exporta un cronograma vacío con AVISO. También hay AVISO cuando no queda ningún
  evento desde hoy (hora de Lima): la franja y /cronograma/ saldrían vacías; actualizar la hoja y URL_CRONOGRAMA.
- Fuente: URL_CRONOGRAMA en datos.ts (cronograma de actividades del blog). Cada año tiene su propio link: cambiarla
  al salir el del año siguiente. Se muestra como "Fuente: ..." en la portada, en /cronograma/ y en "Sobre los datos".
- Portada: FranjaEventos.astro va SOLO en la portada, bajo "Datos actualizados hasta…" y sobre el hero (decisión del
  usuario): "Próximos eventos" a la izquierda (arriba en celular) y un carril horizontal con el primer evento destacado
  (borde achiote; "Hoy" si es hoy) y los siguientes asomando con degradado en el borde (nunca bajar la opacidad del
  texto). Se desliza con dedo, rueda o teclado; SIN desplazamiento automático (público mayor, WCAG 2.2.2). Al final,
  "Ver todos ›" a /cronograma/. Sin eventos vigentes la franja desaparece. En celular /cronograma/ solo se alcanza desde
  esa franja (el menú de escritorio tiene "Cronograma"). El hero vuelve a tener Último torneo (TarjetaUltimoTorneo.astro)
  a la derecha del título; debajo de la cinta va una banda delgada de una línea con Juega NaNa-ban (TarjetaJuego).
  La franja achiote de .tarjeta-portada es un ::before recto recortado por overflow:hidden (con border-top y esquinas
  redondeadas salía una cuña curva que parecía arco; no volver a eso). Intentos descartados: tarjeta de eventos y tres
  tarjetas en fila (quedaban desbalanceadas).
- Web: la franja de la portada y la página /cronograma/ (ProximosEventos.astro, todos los vigentes).
- Diseño de /cronograma/ (ProximosEventos.astro): una fila por evento a todo el ancho (fecha · nombre y lugar con logo ·
  botón a la derecha desde 720 px; en celular el botón va debajo), agrupados por mes con encabezado ("Noviembre 2026";
  mesAnio en datos.ts). Descartadas las dos columnas de tarjetas: el orden cronológico se leería en zigzag. Un mes sin
  eventos vigentes oculta también su encabezado (el script del navegador).
- Agregar a Google Calendar: cada evento de /cronograma/ lleva un enlace "Agregar a Google Calendar" (urlGoogleCalendar en
  datos.ts): evento de TODO EL DÍA (sin hora; fin exclusivo al día siguiente), con el lugar completo, y en la descripción
  la observación, "las fechas pueden cambiar" y el enlace del cronograma del blog. Solo Google (sin .ics), solo en
  /cronograma/ (no en la franja). Los lugares con nombre completo y dirección están en LUGARES de lib/lugares.ts (hoy AELU:
  Jr. Paracas 565, Pueblo Libre; AOP: Av. Asturias Mz 6 Lt 1, Ate Vitarte); usan el nombre completo para que "AOP" no se
  confunda con otra sigla. Un lugar que no esté ahí conserva el botón y recibe solo el texto del Excel; sin lugar no se
  envía ubicación. Sin "Cómo llegar" (el usuario no lo quiso). Una copia ya guardada no se actualiza si el evento cambia. Menú de escritorio "Cronograma"; NO está en la barra móvil (seis pestañas no caben a 360 px),
  allí se llega por la portada.
- Horarios: NO se muestran en la web (decisión del usuario: son aproximados). Siguen en el Excel y el JSON, pero un
  evento vale todo su día.
- Vencimiento: un evento se oculta al terminar su día (23:59, hora de Lima, UTC-5). El build filtra por la fecha de
  compilación y un script en el navegador vuelve a filtrar con la hora real y marca "Hoy". Si no queda ninguno, la
  sección de la portada desaparece sola. Los eventos pasados pueden quedarse en el Excel.
- Textos al público sin tecnicismos (ej. intro de /cronograma/: "Fechas de los próximos torneos y eventos del gateball.").
- Logos de lugar (opcionales): web/public/lugares/<slug>.svg|png|webp|jpg (aelu, aop...); lib/lugares.ts los busca en el
  build ("AELU (Estadio)" usa el de aelu). Lugar sin archivo = sin logo.

## Normalización de jugadores
- El programa PROPONE qué nombres son la misma persona; el usuario DECIDE.
- Separadores válidos en la celda "jugadores": coma, punto y coma, " y ", " e ".
- scripts/validar_nombres.py genera reports/validacion_nombres_<fecha>.xlsx con:
  posibles duplicados (automáticos y para revisión), problemas de formato
  (celdas vacías, espacios repetidos, separador suelto, nombre repetido en la
  misma celda, nombre de una sola palabra) y el listado de nombres únicos.
- Unir automáticamente solo diferencias de orden, tildes y mayúsculas.
- Tipeos y abreviaciones (Ychikawa/Ichikawa, Yoshi/Yoshiko): proponer para
  revisión, nunca unir sin confirmación.
- Apodos confirmados como regla (data/alias/apodos.csv: apodo, nombre_formal):
  hoy Alejo = Alejandro, Lucho = Luis y Lucha = Luisa. Si en los datos existen "Alejo Kamiyama" y
  "Alejandro Kamiyama" (mismo apellido, en cualquier orden) se unen solos, y el
  nombre formal gana como canónico. Un apodo sin su forma formal no se toca. Se
  agrega un apodo al CSV solo cuando el usuario lo confirma como regla general
  (ej. "Ale" NO está: puede ser Alejandra o Alejandro; "Ali Miyagusuku → Alicia"
  es un alias puntual en jugadores.csv).
- No agrupar familiares que solo comparten apellido (Hideko/Sachiko Tamashiro).
- Alertar diferencias de riesgo: Luis/Luisa, Juan/Juana, Julio/Julia, etc.
- Decisiones confirmadas por el usuario:
  - data/alias/equipos.csv: texto_original → equipo_canonico (mismo equipo; ej. Negreiros Kiseki →
    Negreiros; "Aikokai A (Perú)" → Aikokai A y "Aikokai B (Perú)" → Aikokai B: el "(Perú)" lo puso
    la lista del Panamericano). Prioridad sobre la unión automática; lo lee transformar.py.
    "Negreiros A" es otro equipo. Decisión del usuario: los demás equipos del Panamericano con el
    país entre paréntesis ("Okinawa (Perú)", "Goiania (Brasil)", "Paulista A (Brasil)", "Pirapo
    (Paraguay)", "Saga-A/B (Brasil)") se dejan tal cual, sin unir.
  - data/alias/jugadores.csv: texto_original → jugador_canonico (misma persona).
    Ej.: Shichan Guima → Juana Guima (el canónico es la variante más frecuente).
    Criterio al elegir el canónico: nombre formal/completo sobre apodo; si no hay
    diferencia, la variante más frecuente.
  - data/alias/no_unir.csv: nombre_1, nombre_2 confirmados como personas distintas.
  - data/alias/apodos.csv: reglas generales apodo → nombre formal (ver arriba).
  - data/alias/variantes_apellido.csv: grafías equivalentes de un apellido (hoy
    Tzukazan = Tzukasan = Tsukazan). Misma mecánica que los apodos: si existen
    "Mitsu Tsukazan" y "Mitsu Tzukazan" se unen solos; una variante sin su forma
    correcta no se toca (ej. un "Luis Tzukazan" sin "Luis Tsukazan" queda igual).
  - data/alias/separar_por_equipo.csv: nombre, prefijo_equipo, jugador_canonico. Separa homónimos
    (personas distintas con el mismo nombre) según el equipo: en las filas cuyo equipo empieza con el
    prefijo, ese nombre (en cualquier orden/tildes) se renombra al canónico. Hoy: "Kiyan Miyoko" en
    equipos AELU* → "Kiyan Miyoko (AELU)". Lo aplica transformar.py (aplicar_separaciones_por_equipo)
    sin tocar el Excel, antes de unir variantes. validar_nombres.py no lo aplica. Un nuevo homónimo
    se agrega como una fila más del CSV.
  - Los tres archivos de data/alias/ los lee scripts/validar_nombres.py (para no re-proponer lo ya
    decidido) y scripts/transformar.py (para resolver el nombre canónico). Si un
    nombre queda agrupado automáticamente con otro que a su vez tiene alias, se
    debe seguir la cadena hasta el destino final (bug ya corregido una vez: ver
    resolver_final en transformar.py).

## Normalización de equipos
- scripts/transformar.py une automáticamente solo diferencias de mayúsculas,
  tildes y espacios (ej. "La Capitana A" / "LA CAPITANA A" / " La Capitana A") y
  se queda con la variante más frecuente; cada unión se imprime como AVISO.
- "Lunes" y "Lunes 1", o "AELU 1" y "AELU 2", son equipos distintos: nunca se unen.
- La identidad de un equipo es NOMBRE + EXTRANJERO (columna Extranjero = "S" del
  Excel): "Sakura" extranjero y "Sakura" peruano son equipos distintos. Por eso la
  marca Extranjero debe ir en TODAS las filas de un equipo extranjero; una fila
  sin marcar crea un equipo local con el mismo nombre, que sí tendría ficha.

## Torneos
- Un torneo = nombre_torneo + fecha_torneo.
- Id de torneo legible y autogenerado: fecha + nombre (ej. 2019-06-01-copa-konomi),
  generado por scripts/transformar.py (la columna id_torneo del Excel no se usa).

## Esquema de datos (sql/schema.sql)
- torneos, equipos (único por nombre + extranjero), jugadores, resultados (una fila = un equipo/categoría de un
  torneo), resultado_jugadores (N:M, guarda también texto_original para
  trazabilidad). id_equipo es NULL en resultados sin equipo (premios individuales).

## Scripts (scripts/)
- validar_nombres.py: reporte de calidad de nombres de jugadores (revisión humana).
- jugadores_nuevos.py (también compara contra git HEAD, así que tras un commit del Excel solo ve lo posterior): compara el Excel con el de git HEAD (o con otro libro dado como
  argumento) y lista los jugadores que solo están en las filas nuevas, con nombres existentes
  parecidos (propone, no une). Correrlo antes de validar_nombres.py al añadir registros.
- transformar.py: Excel + alias → tablas normalizadas. Parte compartida.
- exportar_datos.py: tablas → JSON para la web (torneos, jugadores, equipos,
  busqueda, resumen). Valida integridad antes de escribir.
- actualizar.py: orquesta todo el flujo con un solo comando (ver Premisas).
- cargar_datos.py: tablas → Neon (opcional).

## Calidad de datos (estado al 2026-10-05)
- Corregidos por el usuario en el Excel: jugador "a" (era "Juana Gui,a" → Juana
  Guima, fila 772), equipo "Segundo Puesto", resultados sin puesto, repetidos en
  celda, punto en vez de coma (fila 741), URLs distintas en un mismo torneo.
- Pendiente de decidir: equipo "Kisey / Christian" (fila 1017, ¿nombre válido?) y
  nombres de una palabra sin apellido: Emilio (fila 45), Jorge (96), Francisco
  (713 y 743). Se dejan así mientras no se conozca el apellido.
- Informativo (no son errores): 37 resultados con equipo pero sin jugadores,
  38 torneos sin nombre_comun, 21 sin lugar.
- Los respaldos que se hacen antes de editar el Excel por código (data/raw/*.respaldo-*.xlsx) no se
  commitean: dejarlos fuera del `git add` y borrarlos cuando el usuario confirme el cambio.
- Para modificar el Excel por código: cerrarlo antes (Excel abierto bloquea el
  guardado en Windows), hacer copia de seguridad, mostrar el cambio al usuario y
  comparar celda por celda después. Los typos puntuales los corrige el usuario o,
  si lo pide, se hacen con esas garantías.

## Convenciones
- Código y comentarios en español.
- Scripts en scripts/, reportes generados en reports/, SQL en sql/, web en web/,
  material de diseño en docs/diseno/.