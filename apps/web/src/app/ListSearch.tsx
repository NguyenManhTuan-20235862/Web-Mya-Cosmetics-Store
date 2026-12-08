import { useEffect, useId, useRef, useState } from 'react';
import { ListToolbarIcon } from './ListToolbarIcon.js';

type SearchField<Key extends string> = readonly [key: Key, label: string];

type ListSearchProps<Key extends string> = {
  label: string;
  panelLabel: string;
  fields: readonly [SearchField<Key>, ...SearchField<Key>[]];
  moreFields: readonly SearchField<Key>[];
  values: Record<Key, string>;
  onQuery: (value: string) => void;
  onSearch: (values: Record<Key, string>) => void;
};

export function ListSearch<Key extends string>({ label, panelLabel, fields, moreFields, values, onQuery, onSearch }: ListSearchProps<Key>) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [draft, setDraft] = useState(values);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const [primaryKey, placeholder] = fields[0];

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function closeAndFocusToggle() {
    setOpen(false);
    toggle.current?.focus();
  }

  return (
    <div className="list-search" ref={root} onKeyDown={event => {
      if (open && event.key === 'Escape') {
        event.preventDefault();
        closeAndFocusToggle();
      }
    }}>
      <label className="field list-search-field">
        <span className="sr-only">{label}</span>
        <ListToolbarIcon name="search" />
        <input type="search" maxLength={100} placeholder={placeholder} value={values[primaryKey]}
          onChange={event => { setOpen(false); onQuery(event.target.value); }} />
      </label>
      <button type="button" ref={toggle} className="list-advanced-toggle" aria-label="Tìm kiếm nâng cao"
        title="Tìm kiếm nâng cao" aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => {
          if (!open) {
            setDraft(values);
            setMore(moreFields.some(([key]) => Boolean(values[key])));
          }
          setOpen(!open);
        }}>
        <ListToolbarIcon name="sliders" />
      </button>
      {open && (
        <form id={panelId} aria-label={panelLabel} className="list-toolbar-popover" onSubmit={event => {
          event.preventDefault();
          onSearch(draft);
          closeAndFocusToggle();
        }}>
          <div className="list-advanced-fields">
            {(more ? [...fields, ...moreFields] : fields).map(([key, label], index) => (
              <label key={key} className="field">
                <span className="sr-only">{label}</span>
                <input type="text" placeholder={label} value={draft[key]} maxLength={100} autoFocus={index === 0}
                  onChange={event => setDraft({ ...draft, [key]: event.target.value })} />
              </label>
            ))}
          </div>
          <div className="list-advanced-footer">
            {moreFields.length > 0 && (
              <button type="button" className="button secondary" aria-expanded={more} onClick={() => setMore(!more)}>
                {more ? 'Thu gọn' : 'Mở rộng'}
              </button>
            )}
            <button type="submit" className="button">Tìm kiếm</button>
          </div>
        </form>
      )}
    </div>
  );
}
