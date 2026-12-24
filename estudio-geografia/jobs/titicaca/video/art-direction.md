# Dirección de arte: Titicaca

Tiempos reales de `audio/alignment.json`. Todo es recreación ilustrada hecha por código; nada es foto ni archivo. Las tomas y la cámara están en `timeline-draft.json`.

## Look
- **Paleta:** tinta #04182B, azul profundo #0E3A46, agua #1F6F78, azul de mapa #0B4F7A, turquesa #35C6E8, luz #9FD6C8, oro #D9A62E con luces #FFE08A, rótulo oro #FFC93C, sombra de oro #8A4B08, roca #5D5A4E, andesita #74787A, rótulo inca #C9D6DF, limo #8C8260, totora #C9A86A, Altiplano #8C7A4E, verde orilla #5E7F45, amanecer #FF9A5A.
- **Materiales:** oro `MeshStandardMaterial` metalness 1, roughness 0,22–0,3, con mapa de entorno procedural (sin él se verá negro). Piedra roughness 0,95 con ruido en vértices y color. Contorno fino por casco invertido, #04182B, solo en objetos protagonistas.
- **Luz:** bajo el agua, direccional fría desde arriba, relleno azul y un foco cálido solo para el oro. Superficie: sol bajo #FFB878 más cielo azul. El oro es siempre lo más brillante del cuadro.
- **Tipografía:** Anton para rótulos, Archivo Black para subtítulos. Mayúsculas, borde #04182B de 8 px. Entrada en 5 cuadros; nunca letra por letra.
- **Zonas:** libre arriba 180, abajo 320, derecha 120 px. Rótulos entre y 200 y 600 (el 33 llega a y 820). Objetos clave entre y 450 y 1400. Subtítulo en y≈1560. Rótulos centrados en x 540: ancho máximo 820 px, para no pasar de x 950.

## Decorados (unidades: 1 = 1 m aprox.; oro ampliado para que se lea)
**A. Arrecife.** Plano 14×14, 160×160, con ruido; 25–35 rocas instanciadas; una roca alta a la izquierda que se repite en 01, 13 y 16. Superficie en y=6. Niebla exponencial #1F6F78 a #0E3A46. Rayos: 7 conos aditivos con ruido. Cáusticas: textura procedural proyectada, ciclo que cierre en 33,8333 s. 300 partículas, césped bajo de Chara (nada de corales, kelp ni totora aquí). Piezas sueltas entre piedras, nunca un montón. 2 o 3 peces oliva pequeños al fondo. Medallón maestro en (0,0.45,0).

**B. Mapa.** Contorno del lago e Isla del Sol: coordenadas de `visual-evidence.md` §6 (isla y Khoa, esquemáticas). Relieve de montañas por ruido, bajo en la orilla y alto hacia la cordillera al este: esquemático y rotulado. Lago a unas 8 unidades de largo, norte arriba al empezar. Isla del Sol con malla más fina, aro de luz al lado. Agua con brillo animado y nubes que dan sombra. x = lon × 0,961. Aro de Khoa al noroeste de la isla, igual en 04 y 12.

**C. Mesa.** Losa oscura curva, fondo con cáusticas tenues. 33 instancias contadas: 2 medallones, 9 placas llama-puma, 1 pectoral cuadrado, 1 banda, 1 placa en L y 19 hojitas perforadas (relleno esquemático hasta 33). Láminas finas, no lingotes. Número en `ExtrudeGeometry` con bisel. La toma 06 usa la misma losa con ranura de luz y silueta de cerros.

**D. Superficie.** Plano de agua con 4 ondas sumadas y Fresnel; isla y cordillera en 3 capas; cúpula de estrellas y sol. Botes: 2 haces principales y 2 bordes de totora, atados con cuerda, proa y popa levantadas; sin vela. Personas adultas de 7,5 cabezas: cráneo, cuello, hombros, codos, muñecas y mano de cinco dedos; túnica ancha sin mangas casi a la rodilla, bandas rojas #A32A24 y ocres #D49A2A; una con gorro de cuatro puntas. Rostros a tres cuartos o perfil. Poses arrodilladas y remando, movimiento desde cadera y hombros.

**E. Dios con rayos.** Disco de oro de radio 1; rostro frontal casi cuadrado, ojos redondos con banda que baja, boca rectangular; unos 16 rayos acabados en círculo o cabeza de puma, separados para que crezcan por turno. Diseño propio. Sirve también, en versión baja, para A y C.

**F. Orilla con llamas.** Reutiliza agua, cielo y cordillera de D; añade playa y totora. Dos crías en pie: cabeza a 1,2–1,3 m, cuello vertical, patas largas, orejas largas curvadas hacia dentro, lana corta #E6D8BC y #8A5E3B. Los huesos (8–12, limpios) van en A, toma 07.

**Caja inca (A y C):** bloque de andesita 36×27×16,5 cm con tapón redondo de piedra.

## Render por software
- Una sola escena activa por toma. Sin sombras dinámicas grandes: sombra de contacto falsa. Evitar transmisión física y desenfoque real; usar niebla y capas.
- Probar primero los cuadros 0, 75, 230, 440, 560, 650, 780 y 1014, y enviar la hoja al usuario antes del render completo.
- Render 1080×1920 con supersampling si el tiempo lo permite. Animación en función del cuadro, no del reloj.
- Comparar cuadro 1014 y 0: misma cámara, roca y luz. Las placas finales desaparecen en el corte.

## Sonido
Cada efecto suena como máximo dos veces. Sin música. Voz siempre por delante, sin alterarla.

## Límites
Formas y medidas salen de `visual-evidence.md`; si algo contradice este documento, manda la evidencia. Número de rayos, diámetro del medallón y forma del bote no están comprobados: no rotularlos.
