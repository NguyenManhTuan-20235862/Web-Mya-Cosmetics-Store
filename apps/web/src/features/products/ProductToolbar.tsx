import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { ProductCreateDialog } from './ProductCreateDialog.js';
import type { ProductCatalog } from './product-catalog.js';

const sampleActions = [
  { label: 'Import file', icon: 'import', iconOnly: false },
  { label: 'Xuất file', icon: 'export', iconOnly: false },
  { label: 'Hiển thị cột', icon: 'columns', iconOnly: true },
  { label: 'Cài đặt', icon: 'settings', iconOnly: true },
  { label: 'Trợ giúp', icon: 'help', iconOnly: true },
] as const;

type ProductToolbarProps = {
  catalog: ProductCatalog;
  canWrite: boolean;
  canManageUnits: boolean;
  query: string;
  onSearch: (query: string) => void;
  filterId: string;
  showFilters: boolean;
  onToggleFilters: () => void;
  onCreated: () => void;
  columnsAction: ReactNode;
};

export function ProductToolbar({
  catalog, canWrite, canManageUnits, query, onSearch, filterId, showFilters, onToggleFilters, onCreated, columnsAction,
}: ProductToolbarProps) {
  const preview = Boolean(catalog.previewFacets);
  const [panel, setPanel] = useState<'search' | 'create' | null>(null);
  const [draft, setDraft] = useState('');
  const toolbar = useRef<HTMLDivElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const searchPanelId = useId();
  const createPanelId = useId();
  const searchLabel = preview ? 'Theo mã, tên hàng' : 'Tìm theo mã, tên hoặc mã vạch';

  useEffect(() => {
    if (!panel) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !toolbar.current?.contains(event.target)) setPanel(null);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [panel]);

  return (
    <div className="list-toolbar" data-preview={preview} ref={toolbar} onKeyDown={event => {
      if (event.key !== 'Escape' || !panel) return;
      event.preventDefault();
      setPanel(null);
      (panel === 'search' ? searchButton : createButton).current?.focus();
    }}>
      <div className="list-search">
        <label className="field list-search-field">
          <span className="sr-only">{searchLabel}</span>
          {preview && <ListToolbarIcon name="search" />}
          <input type="search" placeholder={searchLabel} maxLength={100} value={query}
            onChange={event => {
              setPanel(null);
              onSearch(event.target.value);
            }} />
        </label>
        {preview && (
          <>
            <button type="button" ref={searchButton} className="list-advanced-toggle"
              aria-label="Tìm kiếm nâng cao" title="Tìm kiếm nâng cao"
              aria-controls={panel === 'search' ? searchPanelId : undefined} aria-expanded={panel === 'search'}
              onClick={() => {
                setDraft(query);
                setPanel(panel === 'search' ? null : 'search');
              }}>
              <ListToolbarIcon name="sliders" />
            </button>
            {panel === 'search' && (
              <form id={searchPanelId} aria-label="Tìm kiếm nâng cao" className="list-toolbar-popover" onSubmit={event => {
                event.preventDefault();
                onSearch(draft.trim());
                setPanel(null);
                searchButton.current?.focus();
              }}>
                <div className="list-advanced-fields">
                  <label className="field">
                    <span className="sr-only">{searchLabel}</span>
                    <input type="text" placeholder={searchLabel} maxLength={100} value={draft} autoFocus
                      onChange={event => setDraft(event.target.value)} />
                  </label>
                  <label className="field">
                    <span className="sr-only">Theo ghi chú, mô tả đặt hàng</span>
                    <input type="text" placeholder="Theo ghi chú, mô tả đặt hàng"
                      title="Bản xem thử chưa có dữ liệu ghi chú hoặc mô tả đặt hàng." disabled />
                  </label>
                </div>
                <div className="list-advanced-footer">
                  <button type="submit" className="button">Tìm kiếm</button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
      <button type="button" className="button secondary list-filter-toggle" aria-controls={filterId}
        aria-expanded={showFilters} onClick={onToggleFilters}>Bộ lọc</button>
      {preview ? (
        <div className="list-toolbar-actions" role="group" aria-label="Thao tác hàng hóa">
          {canWrite && (
            <div className="product-create-menu">
              <button type="button" className="button" ref={createButton} aria-expanded={panel === 'create'}
                aria-controls={createPanelId} onClick={() => setPanel(panel === 'create' ? null : 'create')}>
                <ListToolbarIcon name="plus" /> Tạo mới <ListToolbarIcon name="chevron" />
              </button>
              <div id={createPanelId} className="list-toolbar-popover product-create-options" hidden={panel !== 'create'}>
                <ProductCreateDialog catalog={catalog} canManageUnits={canManageUnits} onCreated={onCreated} launcher={{
                  button: <button type="button" className="button secondary" onClick={() => setPanel(null)}>Tạo hàng hóa</button>,
                  restoreFocus: () => createButton.current?.focus(),
                }} />
              </div>
            </div>
          )}
          {sampleActions.map(({ label, icon, iconOnly }) => (
            <button type="button" className={iconOnly ? 'button secondary list-toolbar-icon-button' : 'button secondary'}
              key={icon} aria-label={iconOnly ? label : undefined} title={label + ' (bản xem thử)'} disabled>
              <ListToolbarIcon name={icon} />{!iconOnly && label}
            </button>
          ))}
        </div>
      ) : (
        <>
          {columnsAction}
          {canWrite && <ProductCreateDialog catalog={catalog} canManageUnits={canManageUnits} onCreated={onCreated} />}
        </>
      )}
    </div>
  );
}
