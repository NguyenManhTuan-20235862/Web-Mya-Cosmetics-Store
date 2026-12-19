import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';

type Booking = components['schemas']['BookingListItem'];

export function BookingEditor({ booking, onDone, onClose }: {
  booking: Booking & { version: number }; onDone: () => Promise<void>; onClose: () => void;
}) {
  const [note, setNote] = useState(booking.note);
  const [requestId] = useState(() => crypto.randomUUID());
  const [version] = useState(booking.version);
  const [lines, setLines] = useState(() => booking.lines.map(line => ({ ...line, input: String(line.quantity) })));
  const save = useMutation({
    mutationFn: async () => {
      const result = await api.PATCH('/api/v1/bookings/{id}', { params: { path: { id: booking.id } },
        body: { requestId, expectedVersion: version, note, lines: lines.map(line => ({ productId: line.productId, quantity: Number(line.input) })) } });
      if (!result.data) throw new Error(result.error?.detail ?? 'Không xác nhận được kết quả. Gửi lại cùng nội dung trước khi chỉnh thêm.');
      return result.data;
    },
    onSuccess: onDone,
  });
  const valid = lines.every(line => /^d+$/u.test(line.input) && Number(line.input) > 0 && Number(line.input) <= 1_000_000);
  return <form className="form-fields" aria-label={'Sửa phiếu ' + booking.code} onSubmit={event => {
    event.preventDefault(); if (valid && !save.isPending) save.mutate();
  }}>
    <p>Chỉ sửa số lượng và ghi chú, giữ giá trên phiếu. Không giữ hay trừ tồn.</p>
    <fieldset disabled={save.isPending || save.isError}><legend>Dòng hàng trên phiếu</legend>
      {lines.map(line => <label className="field" key={line.productId}>Số lượng sửa {line.sku}
        <input type="number" min={1} max={1_000_000} required value={line.input}
          onChange={event => setLines(previous => previous.map(row => row.productId === line.productId ? { ...row, input: event.target.value } : row))} />
      </label>)}
      <label className="field">Ghi chú sửa<textarea value={note} maxLength={500} onChange={event => setNote(event.target.value)} /></label>
    </fieldset>
    {save.error && <p role="alert">{save.error.message}</p>}
    <div className="actions">
      <button className="button" disabled={!valid || save.isPending}>{save.isError ? 'Gửi lại cùng nội dung' : 'Lưu thay đổi'}</button>
      <button type="button" className="button secondary" onClick={onClose} disabled={save.isPending}>Đóng chỉnh sửa</button>
    </div>
  </form>;
}
