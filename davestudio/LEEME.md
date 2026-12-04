# DAVESTUDIO

App web instalable (PWA) con el Edificio DAVESTUDIO: entrada con Google, base de datos Firestore y
notificaciones push (Firebase Cloud Messaging). Se publica en Firebase Hosting.

- `public/`: la app. `index.html` se genera con `python3 build.py <edificio3d.html>` a partir del edificio de Claude.
- `public/puerta.js`: entrada con Google, adaptador de base de datos y avisos.
- `public/config.js`: datos públicos del proyecto de Firebase (se rellenan al crearlo).
- `firestore.rules`: solo entran las cuentas en `config/acceso.uids`.
- Publicar: `firebase deploy --only hosting,firestore:rules` con la cuenta de servicio.
