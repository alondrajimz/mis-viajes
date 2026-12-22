# Mis viajes

Mapa y diario de viajes. App web instalable en el celular, sin servidor y sin internet: los viajes se guardan solo en el teléfono.

- `app.js`: fichas, diario, buscador, respaldo. `map.js`: el mapa.
- `data/`: se genera con `tools/build-map.js` (Natural Earth, dominio público; GeoNames, CC BY 4.0).
- Perfiles en `viajes.perfiles`; los viajes de cada uno en `viajes.v1` (el primero) o `viajes.v1.<id>`, con copia automática en IndexedDB.
- Viaje compartido: el mismo viaje, con el mismo id, está en los datos de cada perfil que fue; `putTrip` lo escribe en todos.
- Al cambiar `data/`, `vendor/`, `icons/` o la estructura de `index.html`, subir `VERSION` en `sw.js`.

## Familia (nube)

- Opcional. Con una cuenta (Firebase Authentication, correo y contraseña) y el código de la familia, todos los teléfonos comparten perfiles, viajes y fotos en Firestore.
- `cloud.js` compara el teléfono con lo último que confirmó el servidor y mezcla los cambios de ambos lados, así que funciona sin conexión.
- `firestore.rules` es la plantilla de las reglas. El código real solo se escribe en la consola de Firebase, nunca aquí.
- `vendor/firebase.js` se genera con `tools/firebase-entry.js`.
