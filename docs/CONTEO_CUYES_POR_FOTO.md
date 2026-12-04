# Conteo de cuyes por foto (piloto)

En **Cuyes → Inventario por poza**, un Galponero con acceso a una poza activa puede abrir **Conteo por foto**. La primera preparación requiere conexión. Después, el navegador puede analizar fotos con el paquete descargado, o contar por toques sin el modelo. En modo avión, el acceso a la poza requiere que la PWA y los datos del dispositivo ya estén preparados.

Las marcas y la foto son temporales; se descartan al cerrar la herramienta o cambiar de poza. **La foto no sale del teléfono** y el resultado no guarda un conteo ni escribe en el Kardex. El conteo mensual sigue requiriendo la distribución por lote, categoría y calidad, así como conexión para guardar.

## Modelo para prueba local

En un entorno de Python separado del backend, instala `ultralytics`, `onnx`, `onnxslim` y `onnxruntime`. El exportador usa el peso `yolov8s-worldv2.pt`, fija la clase `guinea pig` y comprueba que el ONNX acepte `[1, 3, 640, 640]` y devuelva `[1, 5, 8400]`. Ejecuta el exportador desde una carpeta de trabajo temporal para que los pesos intermedios no queden en el repositorio:

```text
python /ruta/a/SITRAP/scripts/export_cuy_count_model.py \
  --output /ruta/a/SITRAP/frontend/public/models/cuyes/worldv2-640-v1.onnx
```

El ONNX queda fuera de Git. Sin él, la herramienta conserva el conteo por toques y avisa al intentar la preparación de IA. Usa `npm run build` para probar la PWA, porque la configuración de desarrollo no instala el Service Worker.

## Validación antes de publicar

- Comprobar precisión del conteo en fotos representativas: adultas, gazapos, poza vacía, poca iluminación y animales agrupados. Comparar el número sugerido con un conteo manual independiente y medir el tiempo de revisión.
- Descargar el paquete, cerrar y reabrir la PWA en modo avión, y probar varias fotos seguidas en Android de gama baja/media y en iPhone. Si el navegador elimina la caché, queda disponible el conteo por marcas.
- Confirmar la licencia y condiciones de redistribución de los pesos antes de servirlos desde AWS. Caddy solo serviría los archivos estáticos; no se necesita GPU, API de inferencia ni acceso a PostgreSQL. Los archivos `.onnx` y `.wasm` pesados se guardan bajo demanda, separados del precache de Workbox.
- Si cambia el modelo o su contrato, usar una URL y una caché versionadas. El postprocesado actual espera cajas de detección, no máscaras.
