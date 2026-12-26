/** Tên hiển thị cho danh sách chọn. Chỉ gắn mã ID khi hai người trùng tên;
 *  kéo dài tiền tố nếu bốn ký tự đầu trùng nhau. ID luôn giữ nguyên. */
export function distinctLabels(options: readonly { id: string; label: string }[]) {
  const groups = new Map<string, string[]>();
  for (const { id, label } of options) {
    const ids = groups.get(label) ?? [];
    ids.push(id);
    groups.set(label, ids);
  }
  const commonPrefix = (left: string, right: string | undefined) => {
    if (right === undefined) return 0;
    let length = 0;
    while (length < left.length && length < right.length && left[length] === right[length]) length++;
    return length;
  };
  const prefixes = new Map<string, Map<string, string>>();
  for (const [label, ids] of groups) {
    if (ids.length < 2) continue;
    const sorted = [...new Set(ids)].sort();
    const byId = new Map<string, string>();
    sorted.forEach((id, index) => {
      // In sorted order a colliding prefix is necessarily adjacent.
      const length = Math.max(4, commonPrefix(id, sorted[index - 1]) + 1, commonPrefix(id, sorted[index + 1]) + 1);
      byId.set(id, id.slice(0, length));
    });
    prefixes.set(label, byId);
  }
  return options.map(({ id, label }) => {
    const prefix = prefixes.get(label)?.get(id);
    return { id, label: prefix === undefined ? label : label + ' (' + prefix + ')' };
  });
}
