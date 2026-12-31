// headless renders load the scene from this app
export const LOCAL = `http://127.0.0.1:${process.env.PORT ?? 4800}`;

export const err = (e: unknown, status = 400) =>
  Response.json({ error: String((e as Error)?.message ?? e) }, { status });
