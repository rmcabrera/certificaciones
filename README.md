# CertiPrep — Simulador Multi-Dispositivo de Exámenes de Certificación

**Autor:** Roberto Cabrera (`roberto.cabrera@iteraprocess.com`) — Itera Process

Aplicación profesional **bilingüe (EN / ES)** y **multi-dispositivo** (Android APK, Tablet, Web y PWA instalable) construida con **React + TypeScript + Vite + Tailwind CSS + Capacitor 7** para practicar exámenes de certificación sin repetir preguntas entre simulaciones.

---

## Características principales

- **Cambio de idioma en vivo (`EN | ES`):** Todas las **983 preguntas únicas** de AWS `SAA-C03` (enunciados, alternativas y explicaciones) están disponibles en **Inglés y Español** offline. Puedes alternar el idioma en cualquier momento dentro de una simulación activa o en la revisión de resultados sin perder tu progreso, respuestas, marcas ni temporizador.
- **Motor de Ciclos sin Repetición (0% overlap):** Toma el banco completo de preguntas, las baraja con Fisher-Yates y las particiona en simulaciones disjuntas de 65 preguntas (**15 simulaciones completas de 65 = 975 preguntas + 1 simulación adicional de 8 preguntas**, cubriendo el 100% del banco). Al terminar un ciclo puedes iniciar uno nuevo conservando tu historial.
- **Multi-dispositivo (Móvil, Tablet y Web PWA):**
  - **Móvil:** Navegación inferior, barra superior compacta, visor ampliable de diagramas y soporte para botón atrás de Android.
  - **Tablet y Web Escritorio:** Barra lateral persistente, vista dividida (*split-pane*) en el simulador con el mapa de 65 preguntas siempre visible y atajos de teclado (`←` / `→` navegar, `F` marcar, `L` cambiar idioma `EN/ES`).
  - **PWA Instalable:** Manifiesto e íconos listos para instalar desde Chrome/Edge/Safari o desplegar en **GitHub Pages**.
- **Navegación Multi-Nube (`Nubes → Exámenes → Simulaciones`):** Pantalla de inicio por proveedor de nube (**AWS**, **Azure**, **Google Cloud**, **Oracle Cloud** y proveedores personalizados), mostrando los exámenes cargados por cada nube con importación directa de nuevos bancos `.json` (persistidos en **IndexedDB**).
- **Sincronización Automática Multi-Dispositivo (GitHub Gist Privado):** Conecta un token Classic (`scope: gist`) una sola vez en cada dispositivo y tus simulaciones en progreso, ciclos e historial se sincronizan automáticamente en segundo plano entre Web, Android APK y Windows EXE.
- **Modo Oscuro y Modo Claro (`Oscuro | Claro`):** Alterna el tema visual en cualquier pantalla (incluyendo durante una simulación o revisión), con preferencia guardada localmente y barra de estado sincronizada en Android.

---

## Descargas e Instalación por Dispositivo

| Plataforma | Archivo / Acceso | Notas |
| --- | --- | --- |
| **Android (Móvil / Tablet)** | `downloads/CertiPrep-v1.4.0.apk` o **GitHub Releases** | Habilita *"Instalar aplicaciones de orígenes desconocidos"* si Android lo solicita. |
| **Windows (Escritorio)** | `CertiPrep-Setup-1.4.0.exe` / `CertiPrep-Portable-1.4.0.exe` en **GitHub Releases** (o `releases/` local) | Versión instalable o portable sin instalación. |
| **Web / PWA (iOS, macOS, Linux, Navegador)** | **GitHub Pages** (`https://rmcabrera.github.io/certificaciones/`) | Instalable como PWA desde Chrome/Edge/Safari (*Agregar a pantalla de inicio*). |

### Uso en Repositorio Privado
- **GitHub Actions y GitHub Releases** (donde se generan automáticamente la **APK** y los **EXE**) funcionan sin costo en repositorios privados (2,000 min/mes en plan gratuito).
- **GitHub Pages** en plan gratuito solo publica desde repositorios públicos (en privados requiere GitHub Pro). Si mantienes el repo privado y quieres la web online gratis, conecta el mismo repositorio privado a **Vercel**, **Netlify** o **Cloudflare Pages** (`npm run build` -> carpeta `dist/`).

---

## Cómo agregar y traducir un nuevo banco de preguntas

1. Extrae un PDF a JSON:
   ```bash
   python scripts/parse_pdf_to_bank.py \
     --pdf RUTA/A/TU_EXAMEN.pdf \
     --out src/data/certifications/dva-c02.json \
     --images-dir public/assets/questions/dva-c02 \
     --images-prefix assets/questions/dva-c02 \
     --id aws-dva-c02 \
     --code DVA-C02 \
     --name "AWS Certified Developer – Associate"
   ```
2. (Opcional) Genera el paquete de traducción al español:
   ```bash
   python scripts/translate_bank.py \
     --input src/data/certifications/dva-c02.json \
     --output src/data/certifications/dva-c02.es.json
   ```

---

## Desarrollo local

```bash
npm install
npm test          # Pruebas unitarias (Vitest)
npm run dev       # Servidor web local
npm run build     # Verificación TypeScript + build de producción (dist/)
npx cap sync android
```
