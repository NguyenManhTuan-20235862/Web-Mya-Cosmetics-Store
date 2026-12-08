import { z } from 'zod';

export class Problem extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
export function parse<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.map(String).join('.');
    throw new Problem(422, 'INVALID_INPUT', field ? `${field}: ${issue?.message}` : 'Dữ liệu không hợp lệ');
  }
  return result.data;
}
