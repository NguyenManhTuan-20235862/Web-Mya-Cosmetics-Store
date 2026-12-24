/** Tên hiển thị cho danh sách chọn. Chỉ gắn vài ký tự mã khi hai người trùng tên. */
export function distinctLabels(options: readonly { id: string; label: string }[]) {
  const counts = new Map<string, number>();
  for (const { label } of options) counts.set(label, (counts.get(label) ?? 0) + 1);
  return options.map(({ id, label }) => ({ id, label: counts.get(label)! > 1 ? label + ' (' + id.slice(0, 4) + ')' : label }));
}
