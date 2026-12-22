# Mis viajes

Mapa y diario de viajes. App web instalable en el celular, sin servidor y sin internet: los viajes se guardan solo en el teléfono.

- `app.js`: fichas, diario, buscador, respaldo. `map.js`: el mapa.
- `data/`: se genera con `tools/build-map.js` (Natural Earth, dominio público; GeoNames, CC BY 4.0).
- Al cambiar `data/`, `vendor/` o `icons/`, subir `VERSION` en `sw.js`.
