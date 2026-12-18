import { z } from 'zod';

import { storeBrandSchema } from '../store-profile/store-brand.js';

const money = z.string().regex(/^\d+$/);
export const receiptSnapshotSchema = z.object({
  templateVersion: z.literal('receipt-v1'), storeBrand: storeBrandSchema.optional(),
  code: z.string(), supplier: z.string(), note: z.string(), completedAt: z.iso.datetime(),
  totalMinor: money, merchandiseMinor: money.optional(), discountMinor: money.optional(), paidMinor: money.optional(),
  cashVoucherCode: z.string().optional(),
  lines: z.array(z.object({ id: z.uuid().optional(), sku: z.string(), name: z.string(), quantity: z.number().int().positive(),
    unitPriceMinor: z.string().regex(/^\d+(?:\.\d{1,6})?$/u), lineTotalMinor: money,
    lineDiscountMinor: money.optional(), receiptDiscountMinor: money.optional(),
    unitName: z.string().optional(), unitFactor: z.number().int().positive().optional(), quantityBase: z.number().int().positive().optional() })),
});
