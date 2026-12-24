import { formatVnd } from './vnd-format.js';

/** Chữ hiện trong ô tiền: dấu chấm phân nhóm, dấu phẩy thập phân. Giá trị lạ thì giữ nguyên để người dùng thấy và sửa. */
export function moneyText(value: string) {
  const [, whole, point = '', fraction = ''] = /^(\d+)(?:([.,])(\d*))?$/u.exec(value) ?? [];
  return whole === undefined ? value : formatVnd(whole, '') + (point && ',') + fraction;
}

/**
 * Đọc chữ trong ô tiền thành giá trị chỉ có chữ số, thêm `.` và phần lẻ nếu ô cho nhập số lẻ. Trả null khi chữ không hợp lệ.
 * Dấu chấm luôn là phân nhóm; riêng số dán vào nguyên ô (`whole`) mà dấu chấm không chia nhóm ba, như `1500.5`, thì là số lẻ.
 */
export function readMoney(text: string, { digits = 18, decimals = 0, whole = false } = {}) {
  let typed = text.replace(/\s/gu, '');
  if (decimals && whole && /^\d+\.\d+$/u.test(typed) && !/^\d{1,3}\.\d{3}$/u.test(typed)) typed = typed.replace('.', ',');
  const [, left, comma, right = ''] = /^(\d*)(,)?(\d*)$/u.exec(typed.replaceAll('.', '')) ?? [];
  if (left === undefined || left.length > digits || right.length > decimals || (comma && !decimals)) return null;
  const amount = left.replace(/^0+(?=\d)/u, '');
  return comma ? (amount || '0') + '.' + right : amount;
}
