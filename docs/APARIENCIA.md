# Apariencia del frontend

El selector **Tema de apariencia**, en el encabezado, ofrece Claro, Oscuro y
Sistema. Sistema es el valor inicial y sigue los cambios del dispositivo.
La preferencia explícita se guarda por origen de la PWA en `sitrap:theme`, no
por cuenta. Cerrar sesión no la elimina.

- `frontend/public/appearance.css`: paletas, colores de producto, estados,
  gráficos y fondos. Se carga desde el encabezado HTML.
- `frontend/public/appearance.js`: arranque previo a React, persistencia,
  sincronización con el dispositivo y actualización de `theme-color`. Ambos
  recursos forman parte de los archivos precargados por la PWA.
- `frontend/src/styles.css`: componentes compartidos y dos capas CSS de fondo
  exclusivas de `/acceso`. Solo animan transformación y opacidad; se detienen
  con `prefers-reduced-motion` o `data-reduce-motion="true"`.
- `frontend/src/reports/`: los ejes, rejillas, series, tooltips y esquemas de
  Dirección y Leche usan la misma paleta, sin cambiar sus datos ni escalas.

Maíz tiene colores reservados, pero este cambio no incorpora un módulo nuevo.
Los SVG originales de marca e ilustración permanecen intactos.

En modo oscuro, el fondo general va de `#0E1932` a `#121F3D`, los paneles son
`#18274A` y el acento verde de acción, foco y éxito usa `#0AE98A`. La navegación
seleccionada conserva su indicador verde sobre el fondo suave `#123328`.
Los estados hover y pulsado usan variaciones del mismo verde. Las superficies
elevadas (`#1F3159`) distinguen tooltips, diálogos y botones secundarios.
El aviso de demostración conserva su tratamiento de advertencia.

El borde `#7C92BD` se conserva sobre los paneles y controles normales.
Sobre la selección neutra `#304679` se usa `#8A9FC6` (3.45:1; el borde
normal daría 2.94:1). El texto atenuado `#9AA9C9` se reserva para fondos
más oscuros; sobre la selección neutra se usa texto secundario o principal.
Sobre el azul sólido de información `#1863DC` se empareja `#F5F8FF`
(5.12:1), no el texto oscuro.

Verificación desde `frontend`: `npm test`, `npm run build` y
`npm run test:e2e`. `e2e/appearance.spec.ts` comprueba contraste de pares de
tokens, aplicación antes de cargar React, persistencia, navegación, y reducción
de movimiento. Los recorridos reales de Cuyes y Dirección verifican los colores
aplicados con el backend de prueba.
