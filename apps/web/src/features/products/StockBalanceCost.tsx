import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';

const integer = new Intl.NumberFormat('vi-VN');
function formatCost(value: string) {
  const [whole, fraction] = value.split('.');
  const tail = fraction?.replace(/0+$/u, '') ?? '';
  return integer.format(BigInt(whole!)) + (tail ? ',' + tail : '') + ' ₫';
}

export function StockBalanceCost({ id }: { id: string }) {
  const cost = useQuery({
    queryKey: ['stock-balance-cost', id],
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/products/{id}/stock-balance-cost', { params: { path: { id } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được giá vốn.');
      return data.averageCost;
    },
    retry: false,
  });
  return <div><dt>Giá vốn bình quân</dt><dd>
    {cost.isPending ? <span role="status">Đang tải giá vốn…</span> : cost.error
      ? <><span role="alert">{cost.error.message}</span> <button type="button" className="text-link" onClick={() => void cost.refetch()}>Thử lại</button></>
      : cost.data === null ? 'Chưa có giá vốn' : formatCost(cost.data)}
  </dd></div>;
}
