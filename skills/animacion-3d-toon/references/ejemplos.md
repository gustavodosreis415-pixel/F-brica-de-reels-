# Qué copiar de cada ejemplo

Los tres son videos reales ya entregados (61–62 s, 1080×1920). El código está completo, pero los
datos pesados no están incluidos: se regeneran con los scripts de cada carpeta (ver su README).

## estados-grandes: globo con ranking (el más ordenado; empezá por acá)

Guía larga en `ejemplos/estados-grandes/GUIA.md`. Técnicas:
- **Globo desde Natural Earth**: `prep.py` simplifica, triangula con earcut y subdivide a 2°;
  `dir(lon, lat)` lleva a la esfera.
- **Regiones como losas con paredes** que se levantan (`class Piece`, `setLift`).
- **Bordes, ríos y grilla como cintas** (`ribbonGeo`): las líneas de WebGL miden 1 px.
- **Comparar tamaños sin deformar**: copia del país girada sobre la esfera con un cuaternión (`slerpTo`).
- **Tierra estática fusionada** en una malla con colores por vértice (rápido).
- Ciudades con marcador, arco entre dos puntos (`arcGeo`), utilería instanciada sobre la esfera
  (`propSet`/`showProps`: selva, pinos, rocas, coral, hielo, montañas).
- **Barras 3D** con bandera y valla de TOP 7 (`makeBars`/`updateBars`).
- Etiquetas que se esconden detrás del planeta (`labels`).
- Cámara `globeView` + `gv`, y `lonLerp` para cruzar el meridiano 180.

## itaipu-3d: escenas construidas a mano con personaje

Un solo `main.js` con 6 "sets" (valle con represa, sala de mapas, cañón, corte interno, sala de
turbinas, cataratas), cada uno con su `xxxReset()`. Técnicas:
- **Personaje articulado** `makeEngineer()` + `pose(C, {brow, mouth, armL, armR, headY, lean})`;
  la boca se mueve con `window.AMP` (`talk(f)`).
- **Agua que corre**: textura de rayas (`streakTex`) con offset según el tiempo; espuma con partículas.
- Compuertas, turbinas que giran (`hallSpin`), un muro que se agrieta y rompe (`gorgeState`).
- Corte transversal de una represa (`cutReset`, `cutWater`), y cielo de día o de lluvia (`setSky`).
- Utilería: `tree`, `pine`, `hill`, `cloud`, `tower`, `house`, `car`, `lineBetween`.
- Cámara punto a punto con fov (`cam(p0, p1, look0, look1, fov0, fov1)`).
- Rótulo de impacto con números grandes (`impact`).

## isla-faisanes: relieve real y zoom de continente a metros

Código en `web/main.js` (construcción) y `web/shots.js` (tomas y textos). Técnicas:
- **Relieve real gratis**: tiles Terrarium de AWS (`dem.py`) + foto satelital, en **capas** de
  distinto detalle (Europa, Pirineos, zona, isla) con agujeros debajo de las capas más finas, y
  exageración vertical según la distancia (`exFor`).
- **Zoom logarítmico** de 4.000 km a 50 m sin saltos (`zoomCam`, `camAt`).
- **Mapa antiguo que se borra** con un shader (`onBeforeCompile`, `oldK`).
- Río trazado sobre el relieve con un camino de costo mínimo (`river.py`).
- **Personas** `makePerson` + `pose`, una ceremonia, barcos, peces que saltan, confeti con los
  colores de una bandera.
- **Calendario** que pasa hojas (`makeCalendar`, `calFlip`) y **reloj** con agujas.
- Bandera que cambia de un país a otro con un giro (`flagSwitch`), frontera brillante que se
  dibuja (`borderDraw`).
- Textos: números gigantes en el centro (`big`) y texto final (`endText`).

Para reusar una técnica: copiá la función y sus dependencias (`M`, `mesh`, `cap`, `rng`) a la
sección CONTENIDO de la plantilla, y llamala desde `up()` de tus tomas. Acordate de apagarla en
`reset()`.
