# CertiPrep — Simulador Móvil de Exámenes de Certificación

**Autor:** Roberto Cabrera (`roberto.cabrera@iteraprocess.com`) — Itera Process

Aplicación móvil offline (Android APK) construida con **React + TypeScript + Vite + Tailwind CSS + Capacitor 7** para practicar exámenes de certificación sin repetir preguntas entre simulaciones.

---

## Características principales

- **Motor de Ciclos sin Repetición (0% overlap):** Toma el banco completo de preguntas (por ejemplo, 966 preguntas de AWS `SAA-C03`), las baraja con Fisher-Yates y las particiona en simulaciones disjuntas de 65 preguntas (15 simulaciones cubriendo el 100% del banco). Al terminar un ciclo, puedes iniciar un nuevo ciclo rebarajado conservando tu historial.
- **Multi-certificación:** Selecciona el tipo de examen desde la pestaña **Certificaciones**. Puedes agregar nuevos bancos de preguntas:
  - **En la app (en tu celular):** Botón **Importar** -> selecciona un archivo `.json` con el formato estándar.
  - **En el repositorio:** Coloca un nuevo `.json` en `src/data/certifications/` y se registra automáticamente.
- **Dos modos de práctica:**
  - **Modo Examen Real:** Temporizador (130 min proporcionales), marcado de preguntas, mapa de navegación y calificación al finalizar (incluye puntaje escalado tipo AWS 100–1000).
  - **Modo Estudio:** Verificación inmediata por pregunta con explicación detallada.
- **100% Offline:** Persistencia local mediante **IndexedDB** (soporta múltiples bancos grandes sin límites de `localStorage`) e imágenes embebidas localmente.

---

## Cómo instalar la APK en Android

1. Descarga el archivo `.apk` desde `releases/CertiPrep-AWS-v1.0.0.apk` (local) o desde el artefacto generado por **GitHub Actions** (`Build Android APK`).
2. Transfiérelo a tu teléfono Android y ábrelo.
3. Si Android lo solicita, habilita **"Instalar aplicaciones de orígenes desconocidos"** para tu navegador o gestor de archivos.

---

## Cómo agregar un nuevo banco de preguntas desde PDF

Usa el script incluido `scripts/parse_pdf_to_bank.py` (requiere Python 3.12+ y `pymupdf`):

```bash
python scripts/parse_pdf_to_bank.py \
  --pdf RUTA/A/TU_EXAMEN.pdf \
  --out src/data/certifications/dva-c02.json \
  --images-dir public/assets/questions/dva-c02 \
  --images-prefix assets/questions/dva-c02 \
  --id aws-dva-c02 \
  --code DVA-C02 \
  --name "AWS Certified Developer – Associate" \
  --provider AWS \
  --level Associate \
  --questions-per-exam 65 \
  --duration 130 \
  --passing-score 72
```

Luego puedes importar ese `.json` directamente desde el celular o hacer `npm run build` y regenerar la APK.

---

## Desarrollo local

```bash
npm install
npm test          # Ejecuta pruebas unitarias (Vitest)
npm run dev       # Servidor de desarrollo web
npm run build     # Verificación TypeScript + build de producción
npx cap sync android
```
