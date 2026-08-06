import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { URL } from "node:url";

interface Book {
  id: number;
  title: string;
  author: string;
  publicationYear: number;
  available: boolean;
}

const PORT = Number(process.env.PORT ?? 3000);

const books: Book[] = [
  {
    id: 1,
    title: "Clean Code",
    author: "Robert C. Martin",
    publicationYear: 2008,
    available: true,
  },
  {
    id: 2,
    title: "The Pragmatic Programmer",
    author: "Andrew Hunt y David Thomas",
    publicationYear: 1999,
    available: false,
  },
];

function sendJson(
  response: ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) {
    return {};
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf-8"));
}

const MIN_PUBLICATION_YEAR = 1450;
const CURRENT_YEAR = new Date().getFullYear();

type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Genera un id único mayor que cualquiera existente, incluso tras eliminaciones.
function nextBookId(): number {
  return books.reduce((max, book) => Math.max(max, book.id), 0) + 1;
}

function validateNewBook(body: unknown): ValidationResult<Omit<Book, "id">> {
  if (!isPlainObject(body)) {
    return { ok: false, message: "El cuerpo debe ser un objeto JSON válido" };
  }
  if ("id" in body) {
    return {
      ok: false,
      message: "El campo id no debe enviarse; el servidor lo genera",
    };
  }

  const { title, author, publicationYear, available } = body;

  if (typeof title !== "string" || title.trim() === "") {
    return { ok: false, message: "El campo title es obligatorio" };
  }
  if (typeof author !== "string" || author.trim() === "") {
    return { ok: false, message: "El campo author es obligatorio" };
  }
  if (
    typeof publicationYear !== "number" ||
    !Number.isInteger(publicationYear) ||
    publicationYear < MIN_PUBLICATION_YEAR ||
    publicationYear > CURRENT_YEAR
  ) {
    return {
      ok: false,
      message: `El campo publicationYear debe ser un entero entre ${MIN_PUBLICATION_YEAR} y ${CURRENT_YEAR}`,
    };
  }
  if (typeof available !== "boolean") {
    return { ok: false, message: "El campo available debe ser un valor booleano" };
  }

  return {
    ok: true,
    value: {
      title: title.trim(),
      author: author.trim(),
      publicationYear,
      available,
    },
  };
}

const EDITABLE_FIELDS = [
  "title",
  "author",
  "publicationYear",
  "available",
] as const;

function validateBookPatch(
  body: unknown,
): ValidationResult<Partial<Omit<Book, "id">>> {
  if (!isPlainObject(body)) {
    return { ok: false, message: "El cuerpo debe ser un objeto JSON válido" };
  }
  if ("id" in body) {
    return { ok: false, message: "El campo id no se puede modificar" };
  }

  const keys = Object.keys(body);
  if (keys.length === 0) {
    return {
      ok: false,
      message: "Debe enviar al menos un campo permitido para actualizar",
    };
  }

  const allowed = new Set<string>(EDITABLE_FIELDS);
  const unknownKey = keys.find((key) => !allowed.has(key));
  if (unknownKey !== undefined) {
    return {
      ok: false,
      message: `El campo ${unknownKey} no está permitido en la actualización`,
    };
  }

  const updates: Partial<Omit<Book, "id">> = {};

  if ("title" in body) {
    const { title } = body;
    if (typeof title !== "string" || title.trim() === "") {
      return { ok: false, message: "El campo title no puede quedar vacío" };
    }
    updates.title = title.trim();
  }
  if ("author" in body) {
    const { author } = body;
    if (typeof author !== "string" || author.trim() === "") {
      return { ok: false, message: "El campo author no puede quedar vacío" };
    }
    updates.author = author.trim();
  }
  if ("publicationYear" in body) {
    const { publicationYear } = body;
    if (
      typeof publicationYear !== "number" ||
      !Number.isInteger(publicationYear) ||
      publicationYear < MIN_PUBLICATION_YEAR ||
      publicationYear > CURRENT_YEAR
    ) {
      return {
        ok: false,
        message: `El campo publicationYear debe ser un entero entre ${MIN_PUBLICATION_YEAR} y ${CURRENT_YEAR}`,
      };
    }
    updates.publicationYear = publicationYear;
  }
  if ("available" in body) {
    const { available } = body;
    if (typeof available !== "boolean") {
      return {
        ok: false,
        message: "El campo available debe ser un valor booleano",
      };
    }
    updates.available = available;
  }

  return { ok: true, value: updates };
}

async function handleCreateBook(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const body = await readJsonBody(request);
  const result = validateNewBook(body);
  if (!result.ok) {
    sendJson(response, 400, {
      error: "VALIDATION_ERROR",
      message: result.message,
    });
    return;
  }

  const book: Book = { id: nextBookId(), ...result.value };
  books.push(book);
  sendJson(response, 201, { data: book });
}

// Coincide con /api/books/<segmento> y captura el identificador crudo.
const BOOK_ID_ROUTE = /^\/api\/books\/([^/]+)$/;

// Un id válido es un entero positivo sin ceros a la izquierda ni signos.
function parseBookId(segment: string): number | null {
  if (!/^[1-9]\d*$/.test(segment)) {
    return null;
  }
  const id = Number(segment);
  return Number.isInteger(id) ? id : null;
}

function handleGetBook(response: ServerResponse, rawId: string): void {
  const id = parseBookId(rawId);
  if (id === null) {
    sendJson(response, 400, {
      error: "VALIDATION_ERROR",
      message: "El identificador debe ser un número entero positivo",
    });
    return;
  }

  const book = books.find((item) => item.id === id);
  if (!book) {
    sendJson(response, 404, {
      error: "BOOK_NOT_FOUND",
      message: "No existe un libro con el identificador solicitado",
    });
    return;
  }

  sendJson(response, 200, { data: book });
}

async function handleUpdateBook(
  request: IncomingMessage,
  response: ServerResponse,
  rawId: string,
): Promise<void> {
  const id = parseBookId(rawId);
  if (id === null) {
    sendJson(response, 400, {
      error: "VALIDATION_ERROR",
      message: "El identificador debe ser un número entero positivo",
    });
    return;
  }

  const book = books.find((item) => item.id === id);
  if (!book) {
    sendJson(response, 404, {
      error: "BOOK_NOT_FOUND",
      message: "No existe un libro con el identificador solicitado",
    });
    return;
  }

  const body = await readJsonBody(request);
  const result = validateBookPatch(body);
  if (!result.ok) {
    sendJson(response, 400, {
      error: "VALIDATION_ERROR",
      message: result.message,
    });
    return;
  }

  Object.assign(book, result.value);
  sendJson(response, 200, { data: book });
}

function handleDeleteBook(response: ServerResponse, rawId: string): void {
  const id = parseBookId(rawId);
  if (id === null) {
    sendJson(response, 400, {
      error: "VALIDATION_ERROR",
      message: "El identificador debe ser un número entero positivo",
    });
    return;
  }

  const index = books.findIndex((item) => item.id === id);
  if (index === -1) {
    sendJson(response, 404, {
      error: "BOOK_NOT_FOUND",
      message: "No existe un libro con el identificador solicitado",
    });
    return;
  }

  books.splice(index, 1);
  response.writeHead(204);
  response.end();
}

function handleListBooks(
  response: ServerResponse,
  searchParams: URLSearchParams,
): void {
  let result = [...books];

  const author = searchParams.get("author");
  if (author !== null) {
    const needle = author.trim().toLowerCase();
    result = result.filter((book) =>
      book.author.toLowerCase().includes(needle),
    );
  }

  const availableParam = searchParams.get("available");
  if (availableParam !== null) {
    if (availableParam !== "true" && availableParam !== "false") {
      sendJson(response, 400, {
        error: "VALIDATION_ERROR",
        message: "El filtro available solo acepta los valores true o false",
      });
      return;
    }
    const wantAvailable = availableParam === "true";
    result = result.filter((book) => book.available === wantAvailable);
  }

  sendJson(response, 200, { data: result, total: result.length });
}

const server = createServer(async (request, response) => {
  try {
    const method = request.method ?? "GET";
    const requestUrl = new URL(
      request.url ?? "/",
      `http://${request.headers.host ?? "localhost"}`,
    );
    const { pathname, searchParams } = requestUrl;

    if (method === "GET" && pathname === "/api/health") {
      sendJson(response, 200, {
        status: "ok",
        booksInMemory: books.length,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // GET /api/books  ->  listado con filtros opcionales author y available
    if (method === "GET" && pathname === "/api/books") {
      handleListBooks(response, searchParams);
      return;
    }

    // POST /api/books  ->  crear un libro
    if (method === "POST" && pathname === "/api/books") {
      await handleCreateBook(request, response);
      return;
    }

    const bookIdMatch = BOOK_ID_ROUTE.exec(pathname);
    const rawId = bookIdMatch?.[1] ?? "";

    // GET /api/books/:bookId  ->  detalle de un libro
    if (method === "GET" && bookIdMatch) {
      handleGetBook(response, rawId);
      return;
    }

    // PATCH /api/books/:bookId  ->  actualización parcial
    if (method === "PATCH" && bookIdMatch) {
      await handleUpdateBook(request, response, rawId);
      return;
    }

    // DELETE /api/books/:bookId  ->  eliminar un libro
    if (method === "DELETE" && bookIdMatch) {
      handleDeleteBook(response, rawId);
      return;
    }

    // TODO: implementar el resto de endpoints de libros.
    sendJson(response, 404, {
      error: "ROUTE_NOT_FOUND",
      message: "La ruta solicitada no existe",
      method,
      path: pathname,
    });
  } catch (error: unknown) {
    if (error instanceof SyntaxError) {
      sendJson(response, 400, {
        error: "INVALID_JSON",
        message: "El body contiene un JSON inválido",
      });
      return;
    }
    console.error("Error inesperado:", error);
    sendJson(response, 500, {
      error: "INTERNAL_SERVER_ERROR",
      message: "Ocurrió un error interno",
    });
  }
});

server.listen(PORT, () => {
  console.log(`Servidor disponible en http://localhost:${PORT}`);
});
