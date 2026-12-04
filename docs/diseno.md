# Documento de diseño (borrador v0)

> Todo lo de aquí es una propuesta inicial para discutir. Los nombres son provisionales.

## 1. Concepto
**Título provisional:** *Pacto de Ceniza*

Una ciudad amurallada vive bajo una noche que no termina. Los **Custodios**
son humanos que han sellado pactos con **Ecos**: espíritus nacidos de los
recuerdos olvidados de la ciudad. Cada Eco es una carta coleccionable.
El jugador es un Custodio novato que tiene que recuperar los distritos que ha
devorado la Niebla.

Tono: gótico y melancólico, con arte ilustrado. Sin vampiros, para tener
identidad propia (por decidir).

## 2. Bucle de juego
1. **Expedición:** se gasta *Aliento* (energía) para avanzar por un distrito; salen combates, botín y Ecos.
2. **Combate:** formación de 5 Ecos y combate por turnos semiautomático con habilidades.
3. **Progresión:** subir de nivel, despertar (evolución) y fusionar Ecos repetidos.
4. **Social:** unirse a una *Cofradía* para raids y para la clasificación semanal.
5. **Vuelta** al día siguiente: recompensas diarias y recuperación del Aliento.

## 3. Sistemas
| Sistema | Descripción | Prioridad |
|---|---|---|
| Colección de Ecos | Rarezas (Común → Mítico), 4 afinidades elementales en ciclo | MVP |
| Combate por turnos | Formación de 5 Ecos (delante y detrás), habilidades activas y pasivas | MVP |
| Despertar / fusión | Evolución con materiales; fusión de duplicados | MVP |
| Expediciones | Mapas por distrito con energía | MVP |
| Invocación | Banners con probabilidades públicas | MVP |
| Raids de Cofradía | Jefe con vida compartida y evento de tiempo limitado | Fase 2 |
| PvP asíncrono | Ataque a la formación defensiva de otros jugadores, por temporadas | Fase 2 |
| Cofradías | Chat, donaciones y tienda propia | Fase 2 |

## 4. Economía (borrador)
- **Monedas:** Ceniza (blanda, se gana jugando) y Ámbar (premium).
- **Energía:** Aliento, 1 punto cada 5 min, con tope según nivel.
- **Gacha:** probabilidades visibles, garantía (pity) y nada de pay-to-win en el PvP clasificatorio (por decidir).

## 5. Arquitectura técnica (propuesta)
- **Cliente:** por decidir (Unity, Godot o web con Phaser y Capacitor).
- **Servidor:** autoritativo para combate, gacha y economía, para evitar trampas.
- **Datos:** definición de Ecos y habilidades en ficheros de datos (JSON/YAML), no en código.

## 6. Legal y publicación
- Probabilidades de gacha visibles (lo exigen Apple, Google y varios países).
- Revisar la normativa de loot boxes en los mercados objetivo (por ejemplo, Bélgica).
- Política de privacidad y RGPD si hay cuentas online.
- Registrar el nombre definitivo después de comprobar que nadie lo usa.

## 7. Decisiones pendientes
- [ ] Temática definitiva (¿se mantiene *Pacto de Ceniza*?)
- [ ] Plataformas: Android, iOS, web
- [ ] Motor del cliente
- [ ] ¿Online desde el MVP o primero un prototipo offline?
- [ ] Modelo de monetización
- [ ] ¿Quién hace el arte?
