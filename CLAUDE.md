# Rostros Perfectos AXM — reglas del proyecto

- Código, archivos, identificadores y commits en inglés; explicaciones a Sebastian en español.
- Nunca `git push`, merge ni PR. Ramas `feat/…`, `fix/…` desde `develop`.
- Gestor de paquetes: pnpm (nunca npm).
- Toda acción con petición muestra carga en el botón (`<Button loading>`); listas y números con skeletons; nada de `<select>` nativo.
- Entradas y salidas de contenido animadas con Motion; respetar "reducir movimiento" (`MotionConfig reducedMotion="user"` en el root).
- Servicios privados (`is_public = 0`): jamás en rutas públicas, sitemap ni JSON-LD.
- Fotos clínicas y firmas: solo en R2 `private/`, servidas por el panel con sesión.
- Dinero en pesos enteros (COP); fechas en milisegundos UTC, lógica de día en America/Bogota.
- Ver DESIGN.md para el sistema visual.
