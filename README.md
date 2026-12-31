# canelatube-lite

API REST (AdonisJS 5 + TypeScript) que **romaniza letras de canciones**:

- Japonés → romaji (kuroshiro + kuromoji)
- Coreano → romanización revisada (es-hangul)
- Chino → pinyin (tiny-pinyin)
- Otros idiomas se devuelven sin cambios.

El idioma se detecta **por línea**. Soporta letras sincronizadas (LRC) y texto plano.

## Requisitos

- Node.js >= 18

## Variables de entorno

| Variable | Requerida | Descripción |
|---|---|---|
| `PORT` | Sí | Puerto del servidor (ej. `3333`) |
| `HOST` | Sí | Host de escucha (ej. `0.0.0.0`) |
| `NODE_ENV` | Sí | `development`, `production` o `test` |
| `APP_KEY` | Sí | Clave de la app (`node ace generate:key`) |
| `APP_NAME` | Sí | Nombre de la aplicación |
| `DRIVE_DISK` | Sí | Disco de Drive; solo `local` |
| `ANDROID_APP_KEY` | Sí | API key esperada en el header `x-api-key` |
| `LOG_LEVEL` | No | Nivel de logs (por defecto `info`) |

## Instalación y desarrollo

```bash
npm install
cp .env.example .env
node ace generate:key   # copia el valor generado a APP_KEY en .env
npm run dev
```

## Build y producción

```bash
npm run build
cd build
npm ci --omit=dev
node server.js
```

Recuerda definir las variables de entorno en el servidor (o copiar un `.env` a `build/`).

## Tests

```bash
npm test
```

## API

### `POST /api/v1/lyrics`

Headers:

- `Content-Type: application/json`
- `x-api-key`: obligatorio
- `Accept-Language`: `es` | `en` (por defecto `en`)

Body:

```json
{ "isSync": true, "lyrics": "[00:12.34]こんにちは" }
```

- `isSync` (boolean): `true` si `lyrics` es LRC.
- `lyrics` (string): máximo 20000 caracteres.

Con `isSync: true` se espera LRC: líneas con etiquetas de tiempo como `[00:12.34]` (se permiten varias por línea). Las etiquetas de metadatos como `[ar:...]` se devuelven sin cambios y las líneas sin etiquetas se ignoran. Con `isSync: false` es texto plano, convertido línea por línea.

Respuesta `200`:

```json
{ "statusCode": 0, "message": "...", "resultSet": { "lyrics": "..." } }
```

Errores: `{ "type", "title", "status", "detail", "more"? }`

| Status | type | Causa |
|---|---|---|
| 400 | `E_BAD_REQUEST` | LRC inválido u otra petición no válida |
| 400 | `E_INVALID_JSON` | El body no es JSON válido |
| 401 | `E_UNAUTHORIZED` | API key ausente o incorrecta |
| 404 | `E_NOT_FOUND` | La ruta no existe |
| 413 | `E_PAYLOAD_TOO_LARGE` | El body supera 256 KB |
| 422 | `E_FIELDS_REQUIRED` | Campos inválidos; `more: [{ code, field, message }]` |
| 500 | `E_INTERNAL_ERROR` | Error interno |

Todos los errores se responden siempre en JSON, aunque el cliente pida HTML.

Ejemplo:

```bash
curl -X POST http://localhost:3333/api/v1/lyrics \
  -H "Content-Type: application/json" \
  -H "x-api-key: change-me" \
  -H "Accept-Language: es" \
  -d '{"isSync": true, "lyrics": "[00:12.34]こんにちは"}'
```
