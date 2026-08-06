# Contratos de la API

Base URL: `http://localhost:3000`

Todas las respuestas (salvo `204 No Content`) usan
`Content-Type: application/json; charset=utf-8`.

## Formato general

- Éxito con colección: `{ "data": [...], "total": <n> }`
- Éxito con recurso: `{ "data": { ...libro } }`
- Error: `{ "error": "<CÓDIGO>", "message": "<detalle>" }`

---

## GET /api/health

Verifica que el servidor está disponible.

**200 OK**

```json
{ "status": "ok", "booksInMemory": 2, "timestamp": "2026-08-06T16:00:00.000Z" }
```

---

## GET /api/books

Lista los libros. Admite filtros opcionales combinables.

| Query        | Descripción                                        |
| ------------ | -------------------------------------------------- |
| `author`     | Búsqueda parcial, insensible a mayúsculas/minúsculas |
| `available`  | `true` o `false` (cualquier otro valor → 400)      |

**200 OK**

```json
{
  "data": [
    { "id": 1, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": true }
  ],
  "total": 1
}
```

Un resultado vacío también es `200` con `{ "data": [], "total": 0 }`.

**400 Bad Request** — `available` con un valor distinto de `true`/`false`:

```json
{ "error": "VALIDATION_ERROR", "message": "El filtro available solo acepta los valores true o false" }
```

---

## GET /api/books/:bookId

Consulta un libro por identificador.

- `bookId` debe ser un entero positivo (sin ceros a la izquierda, sin signo ni decimales).

| Situación                         | Código |
| --------------------------------- | ------ |
| Libro encontrado                  | 200    |
| `bookId` con formato inválido     | 400    |
| `bookId` válido pero inexistente  | 404    |

**200 OK**

```json
{ "data": { "id": 1, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": true } }
```

**404 Not Found**

```json
{ "error": "BOOK_NOT_FOUND", "message": "No existe un libro con el identificador solicitado" }
```

---

## POST /api/books

Crea un libro. El servidor genera el `id`; el cliente **no** debe enviarlo.

**Body requerido**

```json
{ "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": true }
```

Validaciones:

- `title` y `author`: string obligatorio, no vacío tras `trim()`.
- `publicationYear`: entero entre 1450 y el año actual.
- `available`: booleano.
- Enviar `id` → 400. Body que no sea objeto (null, array, número) → 400.

**201 Created**

```json
{ "data": { "id": 3, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": true } }
```

**400 Bad Request**

```json
{ "error": "VALIDATION_ERROR", "message": "El campo title es obligatorio" }
```

JSON mal formado:

```json
{ "error": "INVALID_JSON", "message": "El body contiene un JSON inválido" }
```

---

## PATCH /api/books/:bookId

Actualización parcial. El body puede traer uno o varios campos editables.

- Campos permitidos: `title`, `author`, `publicationYear`, `available`.
- Debe traer al menos un campo. No se permite modificar `id`.
- Solo se validan los campos recibidos; el resto conserva su valor.

**Body válido**

```json
{ "available": false }
```

| Situación                                     | Código |
| --------------------------------------------- | ------ |
| Actualizado                                   | 200    |
| `bookId` inválido / body vacío / campo no permitido / intento de cambiar `id` | 400 |
| Libro inexistente                             | 404    |

**200 OK**

```json
{ "data": { "id": 1, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": false } }
```

---

## DELETE /api/books/:bookId

Elimina un libro.

| Situación             | Código |
| --------------------- | ------ |
| Eliminado             | 204 (sin body) |
| `bookId` inválido     | 400    |
| Libro inexistente     | 404    |

`204 No Content` no devuelve cuerpo.

---

## Ruta desconocida

Cualquier otra ruta o método no soportado devuelve **404**:

```json
{ "error": "ROUTE_NOT_FOUND", "message": "La ruta solicitada no existe", "method": "GET", "path": "/otra" }
```
