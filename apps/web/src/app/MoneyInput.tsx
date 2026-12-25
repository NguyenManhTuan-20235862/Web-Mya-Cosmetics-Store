import type { ChangeEvent, FocusEvent, InputHTMLAttributes } from 'react';
import { moneyText, readMoney } from '../shared/money-text.js';

const countOf = (text: string) => text.replace(/[.\s]/gu, '').length;

/**
 * Ô nhập tiền VND: hiện dấu chấm phân nhóm, nhưng `value` và `onValueChange` chỉ mang chữ số.
 * `decimals` cho nhập phần lẻ sau dấu phẩy; khi đó giá trị dùng dấu chấm thập phân, ví dụ `12500.75`.
 * `signed` cho nhập số âm, giữ dấu trừ ở đầu giá trị.
 */
export function MoneyInput({ value, onValueChange, maxDigits = 18, decimals = 0, signed = false, onBlur, inputMode, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: string; onValueChange: (amount: string) => void; maxDigits?: number; decimals?: number; signed?: boolean;
}) {
  const show = (amount: string) => signed && amount.startsWith('-') ? '-' + moneyText(amount.slice(1)) : moneyText(amount);
  function change(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const { inputType, data } = event.nativeEvent as InputEvent;
    const typed = input.value;
    const minus = signed && typed.trimStart().startsWith('-') ? '-' : '';
    const digits = readMoney(minus ? typed.replace('-', '') : typed, { digits: maxDigits, decimals, whole: !inputType || (inputType === 'insertFromPaste' && (data === typed || !value)) });
    if (digits === null) return;
    const amount = minus + digits;
    const text = show(amount);
    // Giữ con trỏ đứng sau đúng số ký tự như lúc gõ, vì thêm hoặc bớt dấu chấm làm đổi vị trí.
    let left = Math.max(0, countOf(typed.slice(0, input.selectionStart ?? typed.length)) + countOf(text) - countOf(typed));
    let caret = 0;
    while (left > 0 && caret < text.length) if (text[caret++] !== '.') left--;
    input.value = text;
    input.setSelectionRange(caret, caret);
    onValueChange(amount);
  }
  function blur(event: FocusEvent<HTMLInputElement>) {
    if (value.endsWith('.')) onValueChange(value.slice(0, -1));
    onBlur?.(event);
  }
  return <input {...props} type="text" inputMode={inputMode ?? (signed ? 'text' : decimals ? 'decimal' : 'numeric')} autoComplete="off" value={show(value)} onChange={change} onBlur={blur} />;
}
