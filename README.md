# API HTTP de Biblioteca

API construida con **Node.js y TypeScript** (sin Express y sin base de datos) para
gestionar libros en memoria. Usa únicamente el módulo nativo `node:http`.

## Requisitos

- Node.js LTS (>= 20)
- npm

## Instalación

```bash
npm install
```

## Desarrollo

```bash
npm run dev
```

Levanta el servidor con recarga automática en `http://localhost:3000`.

## Verificación y compilación

```bash
npm run check
```

Ejecuta `typecheck` (tipos sin emitir) y `build` (compila `src` hacia `dist`).

## Producción local

```bash
npm run build
npm start
```

## Endpoints

| Método | Ruta                          | Propósito                          | Éxito |
| ------ | ----------------------------- | ---------------------------------- | ----- |
| GET    | `/api/health`                 | Verificar que el servidor responde | 200   |
| GET    | `/api/books`                  | Listar todos los libros            | 200   |
| GET    | `/api/books?author=...`       | Filtrar por autor (parcial)        | 200   |
| GET    | `/api/books?available=true`   | Filtrar por disponibilidad         | 200   |
| GET    | `/api/books/:bookId`          | Consultar un libro por id          | 200   |
| POST   | `/api/books`                  | Crear un libro                     | 201   |
| PATCH  | `/api/books/:bookId`          | Actualizar parcialmente un libro   | 200   |
| DELETE | `/api/books/:bookId`          | Eliminar un libro                  | 204   |

Los filtros `author` y `available` se pueden combinar. `available` solo acepta
`true` o `false`. Detalle completo de contratos en [`docs/endpoints.md`](docs/endpoints.md).

### Códigos de estado

| Código | Situación                                                        |
| ------ | ---------------------------------------------------------------- |
| 200    | Consulta o actualización correcta                                |
| 201    | Libro creado                                                     |
| 204    | Libro eliminado (sin body)                                       |
| 400    | JSON inválido, id inválido, filtros inválidos o campos erróneos  |
| 404    | Libro o ruta inexistente                                         |
| 500    | Error interno no controlado                                      |

## Ejemplos

> En PowerShell use `curl.exe` para evitar el alias de `curl`.

**GET** — listar y filtrar:

```bash
curl.exe -i http://localhost:3000/api/books
curl.exe -i "http://localhost:3000/api/books?author=martin&available=true"
```

**POST** — crear:

```bash
curl.exe -i -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d "{\"title\":\"Refactoring\",\"author\":\"Martin Fowler\",\"publicationYear\":1999,\"available\":true}"
```

**PATCH** — actualización parcial:

```bash
curl.exe -i -X PATCH http://localhost:3000/api/books/1 -H "Content-Type: application/json" -d "{\"available\":false}"
```

**DELETE** — eliminar:

```bash
curl.exe -i -X DELETE http://localhost:3000/api/books/1
```

## Modelo de datos

```ts
interface Book {
  id: number;
  title: string;
  author: string;
  publicationYear: number;
  available: boolean;
}
```

Reglas: `id` entero positivo y único (lo genera el servidor); `title` y `author`
obligatorios y no vacíos tras `trim()`; `publicationYear` entero entre 1450 y el
año actual; `available` booleano.

## Limitaciones

Los datos se almacenan en un arreglo en memoria y **se pierden al reiniciar el
servidor**. No hay persistencia ni base de datos: es una primera versión con fines
didácticos previa al uso de Express.

## Autor

Juan Sebastián Soto.
