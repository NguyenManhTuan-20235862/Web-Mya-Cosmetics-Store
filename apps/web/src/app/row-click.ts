import type { MouseEvent } from 'react';

/** Bấm chỗ nào trên hàng cũng mở chi tiết, trừ nút, ô chọn, hộp thoại mở từ hàng và lúc đang bôi chữ. */
export function rowClick(open: () => void) {
  return (event: MouseEvent<HTMLTableRowElement>) => {
    if (!(event.target instanceof Element) || !event.currentTarget.contains(event.target)) return;
    if (event.target.closest('button, input, label, a') || getSelection()?.toString()) return;
    open();
  };
}
