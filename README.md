# Youcast Player

Reproductor de MP3 pensado para móviles, inspirado en la sencillez de Apple Podcasts. Abre tus audios desde Archivos y escucha con su carátula original, controles grandes y saltos configurables. Funciona también en ordenador.

## Usarlo en el móvil

1. Abre la web y pulsa **Añadir MP3**.
2. Elige uno o varios audios desde Archivos, Descargas o tu proveedor de archivos del móvil.
3. Toca una carátula o la pestaña **Reproductor** para abrir la pantalla de escucha.
4. En **Ajustes**, elige por separado cuánto retroceder y cuánto avanzar: 5, 10, 15, 30, 45 o 60 segundos.

Controles: reproducción y pausa, detener y volver al inicio, línea de tiempo táctil, velocidad de 0,75× a 2×, memoria de escucha y reproducción del siguiente audio. Incluye modos claro y oscuro. El control de volumen del navegador depende del sistema; en iPhone puedes usar los botones físicos.

En Safari para iPhone, utiliza **Compartir → Añadir a pantalla de inicio**. En Chrome para Android, usa **Añadir a pantalla de inicio / Instalar aplicación**. La aplicación se abre sin la barra del navegador cuando el sistema lo permite.

## De Youcast en el Mac al móvil

En la aplicación de conversión QZN Youcast, usa **Cambiar…** para elegir una carpeta fija para tus MP3. Para escucharlos en el móvil, haz que esos archivos estén disponibles en Archivos (por ejemplo mediante iCloud Drive, una transferencia o el proveedor que utilices), y selecciónalos en el reproductor.

GitHub aloja únicamente el reproductor. No transfiere automáticamente los MP3 del Mac al móvil y no se publican tus audios. En navegadores de escritorio compatibles puedes abrir una carpeta completa y pulsar actualizar para incorporar nuevos MP3. El acceso a carpetas completas en móvil depende del navegador; siempre está disponible la selección de MP3 individuales.

## Almacenamiento y privacidad

- El audio se reproduce localmente, sin enviarlo a un servidor.
- Los archivos seleccionados desde Archivos se conservan en IndexedDB, dentro de este navegador. Se pueden volver a escuchar sin seleccionarlos mientras el navegador conserve esos datos.
- En navegadores compatibles, las carpetas se guardan mediante una referencia local, con permiso de solo lectura. El navegador puede solicitar que reconectes la carpeta.
- Las preferencias y la posición se guardan en localStorage; no se sincronizan entre móviles o navegadores.
- Si el almacenamiento está lleno o deshabilitado, la app avisa y permite escuchar durante la sesión. Los navegadores pueden eliminar datos locales por falta de espacio. Conserva tus MP3 originales.
- El service worker guarda los archivos de la interfaz para abrirla sin conexión después de la primera visita. Los audios no se guardan en la caché del service worker.
- **Quitar de la biblioteca** elimina solo la copia o referencia de este navegador; no elimina el MP3 original.

La carátula, el título y el autor se leen de las etiquetas ID3v2 del MP3. Si no tiene carátula, se muestra una imagen neutra; el título usa el nombre del archivo. Compatible con los MP3 generados por QZN Youcast.

## Publicación en GitHub Pages

Este proyecto es estático y no necesita compilación, dependencias ni claves.

1. Sube estos archivos a la raíz del repositorio.
2. En **Settings → Pages**, selecciona **Deploy from a branch**, rama **main**, carpeta **/ (root)**, y guarda.
3. Abre el enlace que indique GitHub Pages.

Las rutas son relativas para funcionar en un subdirectorio de GitHub Pages. `.nojekyll` evita el procesamiento con Jekyll. No subas tus MP3 al repositorio.

## Desarrollo y comprobaciones

```sh
npm start
# Abre http://127.0.0.1:4173
npm test
```

Las pruebas comprueban etiquetas ID3v2.3/2.4, Unicode, carátulas, archivos truncados, ajustes y límites de saltos. En el entorno de creación también se ha probado un MP3 real generado por Youcast y la interfaz en una pantalla móvil de 390 × 844: importación, reproducción, salto, detener, cambio de ajustes y persistencia tras recargar.

La revisión móvil se realiza en un navegador con tamaño de móvil; no sustituye una prueba física en iOS o Android. Los controles de pantalla bloqueada usan Media Session cuando está disponible; su comportamiento en segundo plano lo determina el navegador y el sistema.
