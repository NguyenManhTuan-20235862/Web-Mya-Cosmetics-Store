import { z } from 'zod';

export const bookingStatus = z.enum(['DRAFT', 'OPEN', 'CANCELLED', 'COMPLETED']);
export const bookingListQuery = z.strictObject({
  sellerId:z.uuid().optional(),q: z.string().trim().max(100).optional(),
  status: z.union([bookingStatus, z.array(bookingStatus).min(1).max(4)]).transform(value => Array.isArray(value) ? value : [value]).optional(),
  from: z.iso.date().optional(), to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.enum(['10', '20', '50', '100']).default('20').transform(Number),
}).refine(input => !input.from || !input.to || input.from <= input.to, 'Ngày kết thúc phải từ ngày bắt đầu.');

export type BookingSearch = z.infer<typeof bookingListQuery>;
