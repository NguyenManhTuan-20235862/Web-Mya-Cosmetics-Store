import type { ReactNode } from 'react';

/** Cách tính số liệu, mở ra khi cần để dải chỉ số không phải mang chú thích dài. */
export function Explain({ about, children }: { about: string; children: ReactNode }) {
  return <details className="dashboard-explain">
    <summary>Cách tính<span className="sr-only"> {about}</span></summary>
    <p>{children}</p>
  </details>;
}
