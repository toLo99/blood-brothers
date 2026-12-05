# Publicar Pacto de Ceniza III: El Alba Rota

El juego es una web estática (`npm run build` → `dist/`). Hay tres formas de distribuirlo, que se pueden combinar.

## 1. Web instalable (PWA): disponible ya
- Web pública: **https://tolo99.github.io/blood-brothers/**. La portada está en la raíz y el juego en `/jugar/`.
  - La publica GitHub Pages con el workflow `.github/workflows/web.yml` en cada cambio de `main`.
  - Activación (una sola vez): *Settings → Pages → Build and deployment → Source: GitHub Actions*.
  - GitHub Pages es gratis en repositorios públicos. En uno privado necesita un plan de pago de GitHub.
  - Para otro hosting (Netlify, Cloudflare Pages o Vercel): `npm run sitio` y sube la carpeta `sitio/`.
- En el móvil: abrir el enlace → «Añadir a pantalla de inicio».
  - Funciona a pantalla completa y sin conexión gracias al service worker (`public/sw.js`, caché `pacto-iii-v1`).
  - Sube el nombre de la caché en cada versión publicada para que los móviles descarguen la nueva.
- La partida se guarda en el dispositivo con una clave propia del III, así que no pisa partidas de la primera entrega.
- Ventaja: sin comisiones de tienda ni revisión. Inconveniente: menos visibilidad y no hay compras integradas de Google ni Apple.

## 2. Android (Google Play) con Capacitor
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Pacto de Ceniza III" com.TUEMPRESA.pactodeceniza3 --web-dir dist
npm run build && npx cap add android && npx cap sync
npx cap open android        # abre Android Studio → Build → Generate Signed Bundle (.aab)
```
Requisitos de Google Play:
- Cuenta de desarrollador (pago único de 25 USD).
- Ficha: icono de 512 px, gráfico destacado de 1024×500, al menos 2 capturas, descripción y política de privacidad (URL pública).
  - `node scripts/e2e.cjs` genera capturas de móvil de todas las pantallas que sirven de borrador.
- Clasificación de contenido (cuestionario IARC) y formulario de seguridad de datos.
- Las cuentas personales nuevas deben pasar una prueba cerrada con testers antes de producción. Consulta en Play Console los requisitos vigentes.
- Las compras de Ámbar deben usar **Google Play Billing** (plugin de Capacitor o RevenueCat).

## 3. iOS (App Store) con Capacitor
```bash
npm install @capacitor/ios && npx cap add ios && npx cap sync && npx cap open ios   # requiere un Mac con Xcode
```
- Apple Developer Program: 99 USD al año.
- Las compras de Ámbar deben usar **In-App Purchase** de Apple.
- Las probabilidades de los pactos deben mostrarse antes de comprar (el juego ya las muestra).

## 4. Obligaciones legales a revisar antes de lanzar
- **Probabilidades de gacha**: ya se muestran en la pantalla de Pactos, también las del pacto destacado y las garantías.
- **Loot boxes**: Bélgica las restringe y otros países tienen normas propias. Decide en qué mercados lanzar o si el Ámbar de pago puede usarse en pactos.
  - El Rito del Pacto (gratuito, por juego) y el Pacto del Día dan una vía de colección sin pagar.
- **Protección de datos (RGPD)**: ahora la partida se guarda solo en el dispositivo. Si se añaden cuentas, analítica o anuncios, hacen falta una política de privacidad y consentimiento.
- **Menores**: si el juego puede atraer a menores, revisa la normativa (COPPA en EE. UU., código de diseño apropiado para la edad en Reino Unido) y los límites de gasto.
- **Nombre y marca**: comprueba que «Pacto de Ceniza» no está registrado en tu clase (OEPM/EUIPO) antes de invertir en la marca.
  - Si registras la marca de la saga, cubre también los subtítulos.

Esto es una guía práctica, no asesoramiento legal: antes de monetizar, consúltalo con un profesional.
