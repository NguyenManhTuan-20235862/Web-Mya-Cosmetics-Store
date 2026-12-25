import { useState, type Ref } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { CustomerEditor } from '../customers/CustomerEditor.js';
import './booking-customer.css';

type Customer = components['schemas']['CustomerDirectoryItem'];
export type BookingSelection = { customer: Pick<Customer, 'id' | 'code' | 'name' | 'primaryPhone'>; shippingAddressId?: string };

export function BookingCustomerSummary({ customer, canViewCustomers, canReadContact }: {
  customer: components['schemas']['BookingListItem']['customer']; canViewCustomers: boolean; canReadContact: boolean;
}) {
  if (customer === null) return <div><dt>Khách hàng</dt><dd>Khách lẻ</dd></div>;
  if (!canViewCustomers || !customer) return <div><dt>Khách hàng</dt><dd>Thông tin khách hàng được ẩn</dd></div>;
  const address = canReadContact && customer.shippingAddress;
  return <>
    <div><dt>Khách hàng</dt><dd>{customer.code} · {customer.name}</dd></div>
    {canReadContact && customer.primaryPhone && <div><dt>Điện thoại</dt><dd>{customer.primaryPhone}</dd></div>}
    {address && <div className="booking-address"><dt>Giao đến</dt><dd>{address.recipient} · {address.phone} · {address.addressLine}, {address.ward}, {address.province}</dd></div>}
  </>;
}

export function BookingCustomerPicker({ accountId, canReadContact, selection, onChange, busy, canCreateCustomer=false, searchRef }: {
  accountId: string; canReadContact: boolean; selection: BookingSelection | undefined;
  onChange: (next: BookingSelection | undefined) => void; busy: boolean; canCreateCustomer?: boolean; searchRef?: Ref<HTMLInputElement>;
}) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [quickOpen,setQuickOpen] = useState(false);
  const customers = useQuery({
    queryKey: ['booking-customers', accountId, canReadContact, term],
    enabled: Boolean(term), gcTime: 0, retry: false,
    queryFn: async ({ signal }) => {
      const { data } = await api.POST('/api/v1/customers/search', {
        body: { q: term, status: 'active', page: 1, pageSize: 20 }, signal,
      });
      if (!data) throw new Error('Không tìm được khách hàng. Vui lòng thử lại.');
      return data.items.filter(item => item.active);
    },
  });
  const customer = selection?.customer;
  const addresses = useQuery({
    queryKey: ['booking-addresses', accountId, customer?.id],
    enabled: canReadContact && !!customer, gcTime: 0, retry: false,
    refetchOnWindowFocus: false, refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      if (!customer) return [];
      const { data } = await api.GET('/api/v1/customers/{id}/addresses', { params: { path: { id: customer.id } }, signal });
      if (!data) throw new Error('Không tải được địa chỉ nhận hàng.');
      return data.items.filter(item => item.purpose === 'SHIPPING' && item.active);
    },
  });
  if (customer) {
    const selected = addresses.data?.find(row => row.id === selection.shippingAddressId);
    return <div className="booking-customer">
      <div className="booking-chosen">
        <strong>{customer.code} · {customer.name}{canReadContact && customer.primaryPhone && ' · ' + customer.primaryPhone}</strong>
        <button type="button" className="text-link" disabled={busy} onClick={() => onChange(undefined)}>Chuyển về khách lẻ</button>
      </div>
      {canReadContact && <>
        {addresses.isPending ? <p role="status">Đang tải địa chỉ…</p> : addresses.isError ?
          <p role="alert">{addresses.error.message} <button type="button" className="button secondary" disabled={busy}
            onClick={() => void addresses.refetch()}>Thử lại</button></p> :
          addresses.data.length ? <label className="field">Địa chỉ nhận hàng
            <select value={selection.shippingAddressId ?? ''} disabled={busy}
              onChange={event => onChange({ customer, ...(event.target.value && { shippingAddressId: event.target.value }) })}>
              <option value="">Không chọn địa chỉ</option>
              {addresses.data.map(item => <option key={item.id} value={item.id}>
                {item.label}{item.isDefault ? ' (Mặc định)' : ''} · {item.addressLine}
              </option>)}
            </select>
          </label> : <p>Chưa có địa chỉ nhận hàng đang sử dụng.</p>}
        {selected && <p>{selected.recipient} · {selected.phone} · {selected.addressLine}, {selected.ward}, {selected.province}</p>}
      </>}
    </div>;
  }
  return <div className="booking-customer">
    <p className="booking-chosen"><span>Khách hàng:</span> <strong>Khách lẻ</strong></p>
    <form className="booking-find" onSubmit={event => {
      event.preventDefault();
      if (term && term === search.trim()) void customers.refetch();
      else setTerm(search.trim());
    }}>
      <label className="field">{canReadContact ? 'Mã, tên hoặc điện thoại khách hàng' : 'Mã hoặc tên khách hàng'}
        <input ref={searchRef} aria-keyshortcuts={searchRef ? "F4" : undefined} title={searchRef ? "F4: Tìm khách" : undefined} type="search" autoComplete="off" maxLength={100} disabled={busy} value={search}
          onChange={event => { setSearch(event.target.value); setTerm(''); }} />
      </label>
      <button className="button secondary" disabled={busy || !search.trim() || customers.isFetching}>Tìm khách</button>
      {canCreateCustomer && <button type="button" className="button secondary" disabled={busy} onClick={()=>setQuickOpen(true)}>Thêm khách</button>}
    </form>
    {quickOpen && canCreateCustomer && <CustomerEditor quick canEditAddress={false}
      initialQuery={term === search.trim() && customers.data?.length === 0 && !customers.isFetching ? term : ''}
      onClose={()=>setQuickOpen(false)} onSaved={(_id, item)=>{setQuickOpen(false);setTerm('');setSearch('');onChange({customer:item});}} />}
    {term && (customers.isFetching ? <p role="status">Đang tìm khách hàng…</p> :
      customers.isError ? <p role="alert">{customers.error.message}</p> :
        customers.data?.length ? <ul aria-label="Khách đang hoạt động">
          {customers.data.map(item => <li key={item.id}>
            <button type="button" className="text-link" disabled={busy} onClick={() => {
              setTerm(''); setSearch(''); onChange({ customer: item });
            }}>Chọn {item.code} · {item.name}{canReadContact && item.primaryPhone && ' · ' + item.primaryPhone}</button>
          </li>)}
        </ul> : <p role="status">Không có khách đang hoạt động phù hợp.</p>)}
  </div>;
}
