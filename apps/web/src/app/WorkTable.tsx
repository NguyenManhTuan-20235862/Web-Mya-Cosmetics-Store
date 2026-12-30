import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useId, useState, type ReactNode } from 'react';
import { api, type paths } from '@mya/api-client';
import { rowClick } from './row-click.js';
import { WorkColumns } from './WorkColumns.js';

type Directory = paths['/api/v1/sales-list-preferences/{directory}']['get']['parameters']['path']['directory'];
type Row = { id: string; code: string; starred?: boolean };
export type WorkColumn<Item> = { label: string; kind?: 'numeric' | 'code' | 'text'; cell: (row: Item) => ReactNode };
/** Cột màn hình vẽ được. Cột máy chủ có mà màn chưa có dữ liệu thì không đưa vào đây, nên không hiện trong hộp chọn. */
export type WorkColumnMap<Item> = Record<string, WorkColumn<Item>>;
const selectionLimit = 5000;

/** Cột đã lưu, đánh dấu sao và chọn dòng của một danh sách. Đổi `scope` (bộ lọc) thì bỏ các dòng đang chọn. */
export function useWorkList<Item extends Row>({ directory, defs, fallback, scope, listKey }: {
  directory: Directory; defs: WorkColumnMap<Item>; fallback: readonly string[]; scope: string; listKey: string;
}) {
  const cache = useQueryClient();
  const key = ['sales-list-preferences', directory];
  const path = { directory };
  const preference = useQuery({ queryKey: key, retry: false, queryFn: async ({ signal }) => {
    const r = await api.GET('/api/v1/sales-list-preferences/{directory}', { signal, params: { path } });
    if (!r.data) throw new Error('Không tải được cấu hình cột.');
    return r.data;
  } });
  const known = (columns: readonly string[]) => columns.filter(column => Object.hasOwn(defs, column));
  const saved = known(preference.data?.columns ?? []);
  const star = useMutation({
    mutationFn: async ({ id, starred }: { id: string; starred: boolean }) => {
      const r = await api.PUT('/api/v1/sales-list-preferences/{directory}/stars/{id}', { params: { path: { directory, id } }, body: { starred } });
      if (!r.data) throw new Error('Không đánh dấu được. Hãy thử lại.');
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: [listKey] }),
  });
  const [picked, setPicked] = useState<{ scope: string; ids: ReadonlySet<string> }>({ scope, ids: new Set() });
  const ids = picked.scope === scope ? picked.ids : new Set<string>();
  return {
    columns: saved.length ? saved : known(fallback),
    available: known(preference.data?.availableColumns ?? []),
    preference, star, ids,
    pick(changed: readonly string[], checked: boolean) {
      setPicked(previous => {
        const next = new Set(previous.scope === scope ? previous.ids : []);
        for (const id of changed) if (!checked) next.delete(id); else if (next.size < selectionLimit) next.add(id);
        return { scope, ids: next };
      });
    },
    clear() { setPicked({ scope, ids: new Set() }); },
    async saveColumns(columns: string[] | null) {
      const r = await api.PUT('/api/v1/sales-list-preferences/{directory}', { params: { path }, body: columns ? { columns } : { reset: true } });
      if (!r.data) throw new Error('Không lưu được cấu hình cột.');
      cache.setQueryData(key, r.data);
    },
  };
}
type WorkList = ReturnType<typeof useWorkList>;

export function WorkListColumns<Item>({ list, defs, title }: { list: WorkList; defs: WorkColumnMap<Item>; title: string }) {
  if (list.preference.isError) return <button type="button" className="button secondary" onClick={() => void list.preference.refetch()}>Tải lại cấu hình cột</button>;
  if (!list.available.length) return null;
  return <WorkColumns title={title} labels={Object.fromEntries(Object.entries(defs).map(([key, column]) => [key, column.label]))}
    available={list.available} columns={list.columns} onSave={list.saveColumns} />;
}

export function WorkListNotices({ list, itemLabel }: { list: WorkList; itemLabel: string }) {
  return <>
    {list.ids.size > 0 && <div className="work-notice" data-tone="selected"><span role="status">Đã chọn {list.ids.size} {itemLabel}</span>
      <button type="button" className="button secondary" onClick={list.clear}>Bỏ chọn ({list.ids.size})</button></div>}
    {list.star.error && <p className="work-notice" data-tone="error" role="alert">{list.star.error.message}</p>}
  </>;
}

/** Bảng danh sách theo cột đã lưu. Dưới 48rem mỗi dòng thành một thẻ có nhãn cột nên không phải vuốt ngang. */
export function WorkTable<Item extends Row>({ list, defs, rows, selectable, opened, onOpen, detail, totals, totalLabel = 'Tổng theo bộ lọc', lead, starred, onStarred }: {
  list: WorkList; defs: WorkColumnMap<Item>; rows: readonly Item[]; selectable: boolean;
  opened: string | undefined; onOpen: (id: string | undefined) => void; detail: (row: Item) => ReactNode;
  totals?: Partial<Record<string, string>> | undefined; totalLabel?: ReactNode;
  /** Cột làm tiêu đề thẻ trên điện thoại, ví dụ tên người; bỏ trống thì lấy mã. */
  lead?: string;
  /** Có `onStarred` thì ngôi sao trên tiêu đề bật tắt bộ lọc dòng đánh dấu. */
  starred?: boolean; onStarred?: (starred: boolean) => void;
}) {
  const section = useId();
  const { columns, ids } = list;
  const toggle = columns.includes('code') ? 'code' : columns[0];
  const leading = selectable ? 2 : 1;
  const allPicked = rows.length > 0 && rows.every(row => ids.has(row.id));
  const somePicked = rows.some(row => ids.has(row.id));
  const sums = totals ?? {};
  const firstSum = columns.findIndex(column => sums[column] !== undefined);
  const classOf = (column: string) => {
    const kind = defs[column]!.kind;
    return kind && (kind === 'numeric' ? kind : 'work-' + kind);
  };
  return <table className="work-table" data-cards="">
    <thead><tr>
      {selectable && <th scope="col" className="work-check"><input type="checkbox" aria-label="Chọn cả trang" disabled={!rows.length} checked={allPicked}
        ref={node => { if (node) node.indeterminate = somePicked && !allPicked; }} onChange={() => list.pick(rows.map(row => row.id), !allPicked)} /></th>}
      <th scope="col" className="work-star">{onStarred ? <button type="button" aria-label="Chỉ dòng đánh dấu" title="Chỉ dòng đánh dấu" aria-pressed={!!starred}
        onClick={() => onStarred(!starred)}>{starred ? '★' : '☆'}</button> : <span className="sr-only">Đánh dấu</span>}</th>
      {columns.map(column => <th scope="col" key={column} className={classOf(column)}>{defs[column]!.label}</th>)}
    </tr>
    {totals && rows.length > 0 && firstSum >= 0 && <tr className="work-total">
      <td colSpan={leading + firstSum}>{totalLabel}</td>
      {columns.slice(firstSum).map(column => <td key={column} className={classOf(column)} data-label={sums[column] === undefined ? undefined : defs[column]!.label}>{sums[column]}</td>)}
    </tr>}</thead>
    <tbody>{rows.map(row => {
      const open = opened === row.id;
      return <Fragment key={row.id}>
        <tr data-open={open || undefined} data-row="" onClick={rowClick(() => onOpen(open ? undefined : row.id))}>
          {selectable && <td className="work-check"><input type="checkbox" aria-label={'Chọn ' + row.code} checked={ids.has(row.id)}
            disabled={!ids.has(row.id) && ids.size >= selectionLimit} onChange={event => list.pick([row.id], event.target.checked)} /></td>}
          <td className="work-star"><button type="button" aria-pressed={!!row.starred} aria-label={(row.starred ? 'Bỏ đánh dấu ' : 'Đánh dấu ') + row.code}
            disabled={list.star.isPending} onClick={() => list.star.mutate({ id: row.id, starred: !row.starred })}>{row.starred ? '★' : '☆'}</button></td>
          {columns.map(column => column === toggle ? <th key={column} scope="row" className={classOf(column)}>
            <button type="button" className="work-row-button" aria-expanded={open} aria-controls={open ? section + row.id : undefined}
              aria-label={column === 'code' ? undefined : 'Xem ' + row.code} onClick={() => onOpen(open ? undefined : row.id)}>{defs[column]!.cell(row)}</button>
          </th> : <td key={column} className={column === lead ? classOf(column) + ' work-lead' : classOf(column)} data-label={defs[column]!.label}>{defs[column]!.cell(row)}</td>)}
        </tr>
        {open && <tr><td colSpan={columns.length + leading} className="work-detail-cell" id={section + row.id}>{detail(row)}</td></tr>}
      </Fragment>;
    })}</tbody>
  </table>;
}

/** Người bán, người tạo cho ô lọc nhiều lựa chọn. */
export const peopleOptions = (people: readonly { id: string; name: string; active: boolean }[] | undefined) =>
  (people ?? []).map(person => ({ id: person.id, label: person.name + (person.active ? '' : ' (đã ngừng)') }));
