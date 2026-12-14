/** An error whose message is safe and useful to show to a customer. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const isDuplicate = (err) => err?.code === 11000;

// Reads a text field, so objects can never reach a database query.
export function text(value, label, { max = 200, optional = false } = {}) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean && !optional) throw new HttpError(400, `${label} is required.`);
  if (clean.length > max) throw new HttpError(400, `${label} is too long.`);
  return clean;
}
