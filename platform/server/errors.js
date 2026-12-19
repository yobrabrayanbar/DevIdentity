export class HttpError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; }
}
export function validate(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(400, "Please check the highlighted fields.", result.error.flatten());
  return result.data;
}
export function errorHandler(error, req, res, next) {
  if (error.code === "23505") return res.status(409).json({ error: { message: "Email or username is already in use." } });
  if (error instanceof HttpError) return res.status(error.status).json({ error: { message: error.message, fields: error.fields } });
  if (error.type === "entity.parse.failed") return res.status(400).json({ error: { message: "Invalid JSON." } });
  if (error.status === 413) return res.status(413).json({ error: { message: "Request too large." } });
  console.error("Request failed:", error.message);
  res.status(500).json({ error: { message: "An unexpected error occurred." } });
}
