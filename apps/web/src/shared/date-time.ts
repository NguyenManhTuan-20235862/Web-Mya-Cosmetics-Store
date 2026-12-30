const parts = { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' } as const;
const clock = { ...parts, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
/** Trình duyệt viết giờ trước ngày; cả web hiện ngày trước, giờ sau. */
const dayFirst = (format: Intl.DateTimeFormat) => ({ format: (value: Date) => format.format(value).replace(/^(\S+) (\S+)$/u, '$2 $1') });

/** 28/12/2026 */
export const dateVn = new Intl.DateTimeFormat('vi-VN', parts);
/** 28/12/2026 14:40 */
export const dateTimeVn = dayFirst(new Intl.DateTimeFormat('vi-VN', clock));
/** 28/12/2026 14:40:05 */
export const dateTimeSecondsVn = dayFirst(new Intl.DateTimeFormat('vi-VN', { ...clock, second: '2-digit' }));
