# Documento de diseño · Pacto de Ceniza III: El Alba Rota (v0.3)

## 1. Concepto
Al final de la primera entrega, el Custodio liberó Vela Gris y el sol volvió a salir después de cien años. Pero sale
**gris y agrietado**: es el **Alba Rota**. La Niebla huyó a los campos y alguien, el **Cosechador de Albas**, está segando
la luz que queda para quedársela. El Custodio sale de la ciudad con **Aurel**, la campanera, y una banda de Ecos.
Recorre cinco capítulos, del Molino de las Horas hasta la Torre del Alba Rota.

Tono: gótico y melancólico, pero con esperanza. «No todos los amaneceres salen enteros. Este lo hemos pegado entre todos.»
Todo el contenido (nombres, textos, criaturas y arte) es original.

## 2. Evolución de la saga
| | Pacto de Ceniza (v0.1) | Pacto de Ceniza III (v0.3) |
|---|---|---|
| Combate | Automático, por Agilidad; las habilidades salen por azar. | **Táctico**: tú decides orden y acción, con Coro, Brasa, Himnos e intenciones visibles. |
| Exploración | Elegir puertas en pasos lineales. | **Mapa por capas** con niebla y Heraldos que te persiguen. |
| Captura | Vela con probabilidad fija. | **Rito del Pacto**: conversación según el temperamento, ofrendas y confianza. |
| Progresión | Ofrenda, fusión y templado. | Ofrenda, fusión con **senda Alba/Ceniza**, **reliquias** e **investigación**. |
| Meta | Arena y la Plaga Gris. | **Ciudad** que produce recursos, duelos, el **Eclipse**, pacto destacado semanal y Lonja. |
| Historia | Texto de zona. | **Escenas de diálogo** con prólogo, introducción y cierre de cada capítulo. |
| Ecos | 27 | **40** (13 nuevos), cada uno con oficio, estirpe y temperamento. |

## 3. Bucle de juego
1. **Campaña**: eliges un capítulo y se genera un mapa con nodos de combate, élite, cofre, aldea, santuario y faro. Al final está el **Bastión** con el jefe.
2. **Combate táctico** en cada nodo hostil.
3. **Rito del Pacto** con el Eco vencido (30 % de probabilidad tras un combate, 50 % tras una élite) o con el que se esconde en una aldea.
4. **Ciudad**: recoges la producción, mejoras edificios, investigas y forjas reliquias.
5. **Banda**: ofrendas, fusiones, reliquias y formación.
6. **Vuelta diaria**: ofrenda diaria, Pacto del Día gratis, duelos, Eclipse y regeneración de Aliento (1 cada 3 minutos).

## 4. Combate táctico
- **Banda**: el Custodio y 3 Ecos activos, más 2 de reserva. Cuando cae alguien, entra el siguiente de la reserva.
- **Cada ronda**:
  1. Se muestran las **intenciones** de los enemigos: atacar, canto, defender o cargar.
  2. El jugador ordena a sus unidades y les da una acción.
  3. Actúan los aliados en ese orden.
  4. Actúan los enemigos que sigan vivos y no estén atados.
- **Acciones**:
  - **Atacar**: +1 de Brasa, o +2 si mata.
  - **Canto**: cuesta Brasa y tiene efecto propio. Tipos: golpe, barrido, drenaje, cura, cura de grupo, escudo, furia, quemar, atar y provocar.
  - **Defender**: la mitad de daño y +1 de Brasa, pero rompe el Coro.
  - **Himno**: definitiva del Custodio; gasta la Brasa entera (10).
- **Coro**: dos acciones seguidas de afinidades que **resuenan** suben el Coro.
  - Resuenan la misma afinidad o la siguiente del ciclo Llama → Raíz → Marea → Llama. Sombra y Alba resuenan entre sí.
  - Cada nivel da ×(1 + 0,15). Máximo 5.
  - El Coro **se conserva entre rondas**: el orden de esta ronda prepara la siguiente.
- **Oficios** (triángulo): Campana > Cadena > Vela > Campana, con ×1,3 a favor y ×0,8 en contra.
- **Jefes**: cada 3 rondas cargan un canto que golpea ×1,6 en la ronda siguiente. **Atar** al jefe interrumpe la carga
  (después queda 2 rondas inmune a atar).
- **Estados**: atado (pierde la acción), quemado (daño durante varias rondas), escudo (se reduce a la mitad cada ronda), furia y provocar.
- **Ayudas de interfaz**:
  - «Sugerir» propone una jugada y «Auto» deja jugar a la IA.
  - Velocidad ×1, ×2 o ×4.
  - Previsión del Coro y de la Brasa antes de pulsar «¡Adelante!».

## 5. Sistemas
| Sistema | Detalle |
|---|---|
| Custodio | 6 clases: Guardia de Ceniza, Hoja Errante, Erudita Velada, Verdugo, Peregrino y Cazadora. Cada una con afinidad, oficio, canto y Himno propios. |
| Ecos | 40 capturables: 12 C, 12 R, 9 E y 7 L. Hay 5 afinidades, 3 oficios, 4 temperamentos y varias estirpes. Nivel máximo según rareza: 20, 30, 40 o 50. 150 Ecos como máximo en la colección. |
| Campaña | 5 capítulos (nivel 1, 10, 20, 30 y 38), cada uno con su jefe. Moverse cuesta 1 de Aliento; entrar en el Bastión, 3. |
| Heraldos | Entre 1 y 3 por capítulo. Avanzan hacia ti por el camino más corto cada vez que te mueves. Si te alcanzan, te emboscan; si entras tú en su nodo, tienes la **iniciativa** (+3 de Brasa). Cada 8 movimientos se refuerzan. El Faro los detiene 3 pasos. |
| Estrellas | 3 por capítulo: vencer, vencer sin caídos y vencer en `columnas + 5` movimientos o menos. |
| Rito del Pacto | Dos preguntas según el temperamento del Eco: +30, +5 o −20 de confianza. Ofrendas: una Vela de Sebo da +20, o +35 investigada; el Sello de Sangre lo asegura. La confianza es la probabilidad de que acepte. Se une a la mitad de su nivel. |
| Ciudad | 8 edificios: Consistorio, Mercado, Fundición, Cerería, Biblioteca, Forja, Hospicio y Campanario. Producen Ceniza, Hierro, Cera y Saber, y los almacenes guardan hasta 8 horas. Ningún edificio supera el nivel del Consistorio. |
| Investigación | 12 nodos en 3 ramas (Guerra, Pacto y Ciudad). Se pagan con Saber. Ejemplos: +5 % por nivel de Coro, Brasa inicial, intuición en el Rito o Heraldos más lentos. |
| Reliquias | Arma, amuleto y sello, en 4 rarezas y con afijos. Los sellos épicos y legendarios dan Brasa inicial y los legendarios, Coro. Se forjan al azar o eligiendo el tipo y se mejoran hasta +10, con el límite que marque el nivel de la Forja. Desmontarlas devuelve Hierro. |
| Fusión | Un duplicado a nivel máximo, o Esencias, da +1★ (hasta 3). En la primera estrella se elige senda. **Alba**: más vida, defensa y sabiduría, y curas ×1,3. **Ceniza**: más ataque y agilidad, y daño de cantos ×1,3. |
| Pactos | Del Día (gratis), de Hueso (Ceniza), de Sangre y de Sangre ×10 (Ámbar). El del Eclipse es semanal: el Legendario destacado sale en la mitad de los Legendarios. Legendario garantizado cada 60 pactos de pago. Las probabilidades están a la vista. |
| Duelos | 3 rivales al día (1,1×, 1,25× y 1,4× de fuerza), con puntos y rango. El Campanario da más duelos. |
| Eclipse | El Sol Negro, con 12 000 de vida persistente. Cada asalto dura 5 rondas y cuesta 5 de Aliento. Hay premios al 25, 50, 75 y 100 %. Al caer vuelve más fuerte. |
| Tienda y Lonja | Velas, Sellos, Tónicos, Elixires y Esencias. La Lonja cambia Ceniza por Hierro, Cera o Saber. Los paquetes de Ámbar con dinero real son solo una maqueta. |
| Guardado | Automático en el dispositivo, con exportación e importación por código. |

## 6. Economía
- **Ceniza** (moneda blanda): combates, cofres, liberar Ecos, Mercado y ofrenda diaria. Se gasta en edificios, ofrendas, fusiones, Pactos de Hueso, la Lonja y la tienda.
- **Hierro, Cera y Saber**: los producen los edificios.
  - Hierro: obras y forja.
  - Cera: velas y obras.
  - Saber: investigación.
- **Ámbar** (moneda premium): primera victoria de cada capítulo (40 + 10 por capítulo), 10 por cada estrella nueva, subidas de nivel, ofrenda diaria, duelos y Eclipse. Se gasta en Pactos de Sangre y en la tienda.
- **Partida nueva**: 1200 de Ceniza, 200 de Hierro, 60 de Cera y 90 de Ámbar. También 3 Velas de Sebo, 1 Sello de Sangre y 1 Tónico.

## 7. Curva de dificultad (medida con `npm run sim`)
El bot juega 4 sesiones al día. Elige su camino en el mapa, ordena el combate con la IA de «Sugerir», sella pactos
cuando la confianza le parece suficiente, mejora la ciudad e investiga. Resultado con tres semillas:

| Capítulo | Nivel | Superado (día) | Nivel del jugador |
|---|---|---|---|
| 1. Los Caminos Grises | 1 | día 1 | 2–3 |
| 2. El Molino de las Horas | 10 | días 1–2 | 5–6 |
| 3. Las Salinas del Llanto | 20 | día 2 | 9–10 |
| 4. El Bosque de las Campanas Colgadas | 30 | días 4–6 | 14–17 |
| 5. La Torre del Alba Rota | 38 | días 7–14 | 19–25 |

Los tres primeros capítulos enganchan rápido. A partir del Bosque hace falta jugar bien: Coro, cortar las cargas del
jefe y reliquias mejoradas. Un jugador que planifica bien cada ronda progresa más rápido que el bot.

## 8. Decisiones abiertas
- **Arte definitivo**: ahora los retratos son SVG procedurales (con tinte de senda), y la ilustración final queda pendiente.
- **Música y efectos**: ahora hay sonidos sintetizados de prototipo.
- **Duelos y Eclipse online**: necesitan servidor (ver `hoja_de_ruta.md`).
- **Monetización** definitiva y precios.
- **Capítulos 6 y siguientes**: el final deja abierta la reconstrucción del mundo.
