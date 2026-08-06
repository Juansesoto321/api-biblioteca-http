# Sustentación del proyecto

Explicación del flujo de una solicitud y de las decisiones de diseño.
Responde las preguntas de la sección 19 de la guía.

## Flujo de una solicitud HTTP

1. `createServer` recibe cada petición como `(request, response)`.
2. Se lee el método (`request.method`) y se construye una `URL` para obtener
   `pathname` y `searchParams`.
3. Un conjunto de condicionales (enrutamiento manual) compara método + ruta y
   delega en la función manejadora correspondiente.
4. En rutas con body (`POST`, `PATCH`) se lee el cuerpo con `readJsonBody()`,
   se valida campo por campo en tiempo de ejecución y se responde con `sendJson()`.
5. Cualquier error de parseo de JSON lanza `SyntaxError`, que el `try/catch`
   externo traduce a `400 INVALID_JSON`; un error inesperado produce `500`.

## Preguntas de sustentación

### 1. ¿Cuál es la diferencia entre un parámetro de ruta y un query parameter?

Un **parámetro de ruta** es parte de la jerarquía de la URL e identifica un
recurso concreto: en `/api/books/1`, el `1` es el `bookId`. Un **query
parameter** va después de `?` y modifica o filtra una consulta sin identificar un
recurso único: en `/api/books?author=martin`, `author` filtra la colección. En el
código, el id de ruta se extrae de `pathname` con la expresión regular
`BOOK_ID_ROUTE`, mientras que los filtros se leen de `searchParams`.

### 2. ¿Por qué GET /api/books/abc debe devolver 400 y no 404?

`400 Bad Request` significa que la **solicitud está mal formada**: `abc` no es un
identificador válido (debe ser un entero positivo), así que el servidor ni
siquiera puede buscar. `404 Not Found` se reserva para una petición bien formada
cuyo recurso no existe (p. ej. `/api/books/999`). Distinguir ambos casos comunica
correctamente *quién* tiene el problema: el cliente que envió un id inválido (400)
frente a un id válido que simplemente no está (404).

### 3. ¿Por qué POST devuelve 201?

`201 Created` indica que la solicitud tuvo éxito **y** que se creó un nuevo
recurso, devolviéndolo en `data`. Es más preciso que un `200 OK` genérico porque
informa explícitamente que hubo una creación.

### 4. ¿Por qué DELETE puede devolver 204?

`204 No Content` indica éxito sin cuerpo de respuesta: el libro se eliminó y no
queda nada representativo que devolver. Se responde con `writeHead(204)` seguido
de `end()` sin `body`.

### 5. ¿Qué ocurre con los datos cuando se reinicia el servidor?

Los libros viven en el arreglo `books` en memoria del proceso Node. Al reiniciar,
el proceso arranca de nuevo con los datos semilla y **se pierden todos los cambios**
hechos durante la ejecución (creaciones, actualizaciones, eliminaciones). No hay
persistencia porque esta versión no usa base de datos.

### 6. ¿Por qué TypeScript no reemplaza la validación del body?

TypeScript valida tipos en **tiempo de compilación**, pero el body de una petición
HTTP llega en **tiempo de ejecución** como texto arbitrario que el cliente controla.
El compilador no puede garantizar que ese JSON cumpla la interfaz `Book`. Por eso
el body se tipa como `unknown` y se valida manualmente cada campo antes de confiar
en él.

### 7. ¿Cómo evitó utilizar any durante la lectura del JSON?

`readJsonBody()` devuelve `unknown` en lugar de `any`. `unknown` obliga a
comprobar la forma del dato antes de usarlo: primero `isPlainObject()` (descarta
`null`, arrays y primitivos) y luego, campo por campo, `typeof` e
`Number.isInteger()`. Solo tras validar se construye un objeto tipado `Book`.

### 8. ¿Cómo generó un id único?

Con `nextBookId()`, que toma el mayor `id` existente en el arreglo con `reduce` y
le suma 1. Al basarse en el máximo (y no en `length`), sigue generando ids únicos
aunque se hayan eliminado libros intermedios. El cliente nunca envía el id: si lo
incluye en el POST, se rechaza con 400.

### 9. ¿Cómo diferencia una ruta inexistente de un libro inexistente?

Una **ruta inexistente** es una URL que no coincide con ningún patrón conocido:
cae al final del enrutador y responde `404 ROUTE_NOT_FOUND`. Un **libro
inexistente** es una ruta válida (`/api/books/:id` con id bien formado) cuyo
recurso no está en el arreglo: responde `404 BOOK_NOT_FOUND`. Mismo código HTTP,
pero distinto `error` en el JSON para que el cliente sepa la causa exacta.

### 10. ¿Qué ventajas obtuvo al dividir el trabajo en ramas y commits?

- Cada fase (listado, detalle, creación, actualización, eliminación) se desarrolló
  y probó de forma aislada en su rama `feature/*` sin romper `main`.
- `main` conserva siempre una versión compilable.
- El historial cuenta la construcción paso a paso, lo que facilita revisar,
  revertir un cambio puntual o entender por qué se hizo algo.
- Los mensajes en convención (`feat`, `docs`, `chore`) comunican la intención de
  cada cambio de un vistazo.
