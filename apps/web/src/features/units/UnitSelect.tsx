import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { goodsUnitsPath, unitsKey, type Unit } from './unit-catalog.js';

type UnitSelectProps = {
  loadUnits: () => Promise<Unit[]>;
  value: string;
  onChange: (id: string) => void;
  canManage: boolean;
};

export function UnitSelect({ loadUnits, value, onChange, canManage }: UnitSelectProps) {
  const units = useQuery({ queryKey: unitsKey, queryFn: loadUnits });
  return (
    <>
      <label className="field">
        Đơn vị cơ bản
        <select required value={value} onChange={event => onChange(event.target.value)} disabled={!units.data?.length}>
          <option value="">Chọn đơn vị tính</option>
          {units.data?.map(unit => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
        </select>
      </label>
      {units.isPending && <p role="status">Đang tải đơn vị tính…</p>}
      {units.isError && (
        <div>
          <p className="status-error" role="alert">{units.error.message}</p>
          <button type="button" className="button secondary" onClick={() => void units.refetch()}>Thử lại</button>
        </div>
      )}
      {units.data?.length === 0 && (
        <p role="status">{canManage
          ? <>Chưa có đơn vị tính. <Link to={goodsUnitsPath}>Thiết lập đơn vị tính</Link></>
          : 'Chưa có đơn vị tính. Liên hệ quản trị viên để tạo đơn vị.'}</p>
      )}
    </>
  );
}
