import { z } from "zod";

export type FieldErrors = Record<string, string[] | undefined>;

/**
 * Run a Zod schema and return errors in the same shape the API sends back ({ field: [messages] }),
 * so a form shows the same messages whether the check ran in the browser or on the server.
 * The server still validates everything: this only saves a round trip.
 */
export function validate<S extends z.ZodType>(
  schema: S,
  data: unknown,
): { ok: true; data: z.output<S> } | { ok: false; errors: FieldErrors; first: string } {
  const result = schema.safeParse(data);
  if (result.success) return { ok: true, data: result.data };
  const errors: FieldErrors = z.flattenError(result.error).fieldErrors;
  return { ok: false, errors, first: result.error.issues[0]?.message ?? "Please check the form" };
}
