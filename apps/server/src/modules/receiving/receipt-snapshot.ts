import { z } from 'zod';

const money = z.string().regex(/^\d+$/);
export const receiptSnapshotSchema = z.object({
  templateVersion: z.literal('receipt-v1'),
  code: z.string(), supplier: z.string(), note: z.string(), completedAt: z.iso.datetime(),
  totalMinor: money,
  lines: z.array(z.object({ sku: z.string(), name: z.string(), quantity: z.number().int().positive(), unitPriceMinor: money, lineTotalMinor: money })),
});
