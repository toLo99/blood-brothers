# Documento de diseño · Pacto de Ceniza (v0.1)

## 1. Concepto
La ciudad de **Vela Gris** vive en una noche que no termina desde que sonó su última campana. La **Niebla** devora los
barrios y los recuerdos de sus habitantes se convierten en **Ecos**. El jugador es un **Custodio**: entra en la Niebla,
vence a los Ecos, sella pactos con ellos y libera la ciudad barrio a barrio hasta el Corazón de la Niebla.

Tono gótico y melancólico. Todo el contenido (nombres, textos, criaturas y arte) es original.

## 2. Bucle de juego
1. **Expedición**: cada paso cuesta 1 de **Aliento** (el paso del guardián, 3). Eliges entre 2 o 3 puertas con pistas
   (⚔ hostil, ▣ cofre, ✚ refugio, ❔ desconocido). La vida de la banda se conserva entre pasos.
2. **Combate automático** por turnos ordenados por Agilidad. Las habilidades se activan por probabilidad (que sube con la Sabiduría).
3. **Captura**: tras una victoria (30 %) o al encontrar un Eco errante, se le ofrece una vela (Sebo: 45 % ajustado por rareza; Plata: 100 %).
4. **Progresión**: ofrenda (sacrificar Ecos para subir de nivel), fusión (duplicado a nivel máximo → +1★) y templado (cristales).
5. **Vuelta diaria**: ofrenda diaria, 5 desafíos de Arena y regeneración de Aliento (1 cada 3 min). Subir de nivel lo rellena.

## 3. Sistemas implementados
| Sistema | Detalle |
|---|---|
| Custodio | 6 clases (Guardia, Hoja, Erudita, Verdugo, Peregrino, Cazadora). Lucha siempre y crece con el nivel del jugador. |
| Banda | Custodio + 3 Ecos activos + 3 reservas, que entran por orden cuando cae alguien. El primero de la fila recibe el doble de golpes. |
| Ecos | 27 capturables en 4 rarezas (C/R/E/L) y 5 afinidades, más 9 guardianes y jefes. Nivel máximo por rareza: 20/30/40/50, +10 por estrella. |
| Afinidades | Llama > Raíz > Marea > Llama (×1,5 / ×0,75). Sombra y Alba se hieren mutuamente (×1,35). |
| Habilidades | Golpe, barrido, drenaje, cura, cura de grupo, escudo de grupo y furia. |
| Zonas | 8 zonas con nivel creciente; el guardián de cada una desbloquea la siguiente (+50 Ámbar y una Vela de Plata la primera vez). |
| Pactos | Hueso (Ceniza), Sangre (Ámbar), Sangre ×10 (un Épico asegurado). Legendario garantizado cada 60 Pactos de Sangre. Probabilidades visibles. |
| Forja | Ofrenda (+50 % de XP con la misma afinidad), fusión, templado (máx. 20 cristales por atributo), liberar (Ecos a cambio de Ceniza) y proteger. |
| Arena | 3 rivales por día (asequible, igualado, arriesgado), puntos y clasificación. Ahora los rivales los genera el juego, sin servidor. |
| La Plaga Gris | Jefe con vida persistente; cada asalto dura 6 rondas y cuesta 5 de Aliento. Premios en el 25/50/75/100 %. Al caer, vuelve más fuerte. |
| Tienda | Velas, tónicos, elixires y cristales por Ceniza o Ámbar. Los paquetes de Ámbar con dinero real son solo maqueta. |
| Guardado | Automático en el dispositivo, con exportación e importación por código. |

## 4. Economía
- **Ceniza** (moneda blanda): combates, bolsas, liberar Ecos y ofrenda diaria. Se gasta en ofrendas, fusiones, Pactos de Hueso y la tienda.
- **Ámbar** (moneda premium): guardianes, subidas de nivel (+5), ofrenda diaria (+20), Arena, Plaga y cofres. Se gasta en Pactos de Sangre y la tienda.
- Partida nueva: 1000 de Ceniza, 90 de Ámbar, 3 Velas de Sebo, 1 de Plata y 1 Tónico, con 3 Ecos comunes.

## 5. Curva de dificultad (medida con `npm run sim`)
Un bot que juega sin pensar mucho (puertas al azar, formación automática y ofrendas de los Ecos más flojos) libera las
8 zonas en unas **80–200 expediciones**, según la clase. Las tres primeras zonas caen enseguida, y a partir de la
Torre de los Relojes hace falta mejorar la banda.

## 6. Decisiones abiertas
- Arte definitivo: ahora los retratos son SVG procedurales y la ilustración final queda pendiente.
- Música y efectos: ahora hay sonidos sintetizados de prototipo.
- Arena y Plaga online: necesitan servidor (ver `hoja_de_ruta.md`).
- Monetización definitiva y precios.
