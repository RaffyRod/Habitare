/**
 * Maps non-domain Fastify/http errors to a stable API payload.
 * Keeps 429 rate-limit as RATE_LIMIT (never disguise as 500 INTERNAL).
 */
export function mapHttpError(error: {
  statusCode?: number;
  message?: string;
}): {
  statusCode: number;
  body: { error: string; message: string };
} {
  const statusCode =
    typeof error.statusCode === "number" ? error.statusCode : 500;

  if (statusCode >= 400 && statusCode < 500) {
    return {
      statusCode,
      body: {
        error: statusCode === 429 ? "RATE_LIMIT" : "HTTP_ERROR",
        message:
          statusCode === 429
            ? "Demasiadas solicitudes. Espera un momento e inténtalo de nuevo."
            : error.message || "Solicitud inválida",
      },
    };
  }

  return {
    statusCode: 500,
    body: {
      error: "INTERNAL",
      message: "Error interno",
    },
  };
}
