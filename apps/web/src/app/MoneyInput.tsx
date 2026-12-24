import type { ChangeEvent, InputHTMLAttributes } from 'react';
import { formatVnd } from '../shared/vnd-format.js';

const digitsOf = (text: string) => text.replace(/[.\s]/gu, '');

/** Ô nhập tiền VND: hiện dấu chấm phân nhóm, nhưng `value` và `onValueChange` chỉ mang chữ số. */
export function MoneyInput({ value, onValueChange, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: string; onValueChange: (digits: string) => void;
}) {
  function change(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const typed = digitsOf(input.value);
    if (!/^\d{0,18}$/u.test(typed)) return;
    const digits = typed.replace(/^0+(?=\d)/u, '');
    // Giữ con trỏ đứng sau đúng số chữ số như lúc gõ, vì thêm hoặc bớt dấu chấm làm đổi vị trí.
    const removed = typed.length - digits.length;
    let left = Math.max(0, digitsOf(input.value.slice(0, input.selectionStart ?? input.value.length)).length - removed);
    const text = digits && formatVnd(digits, '');
    let caret = 0;
    while (left > 0 && caret < text.length) if (text[caret++] !== '.') left--;
    input.value = text;
    input.setSelectionRange(caret, caret);
    onValueChange(digits);
  }
  return <input {...props} type="text" inputMode="numeric" autoComplete="off" value={value && formatVnd(value, '')} onChange={change} />;
}
