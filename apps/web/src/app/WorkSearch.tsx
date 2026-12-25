import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ListToolbarIcon } from './ListToolbarIcon.js';

export type WorkSearchField = { name: string; label: string; value: string };

/** Ô tìm trên thanh công cụ. `onSearch` nhận `q` và các ô nâng cao đang mở. */
export function WorkSearch({ label, placeholder, value, onChange, fields = [], onSearch }: {
  label: string; placeholder: string; value: string; onChange: (value: string) => void;
  fields?: WorkSearchField[]; onSearch: (values: Record<string, string>) => void;
}) {
  const [open, setOpen] = useState(false);
  // Unsaved advanced terms survive close/reopen, but not an external change of applied terms.
  const [draft, setDraft] = useState<{ basedOn: string; terms: Record<string, string> }>();
  const basedOn = JSON.stringify(fields.map(field => [field.name, field.value]));
  if (draft && draft.basedOn !== basedOn) setDraft(undefined);
  const terms = draft?.basedOn === basedOn ? draft.terms : {};
  const box = useRef<HTMLFormElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useId();
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);
  function close() { setOpen(false); toggle.current?.focus(); }
  return <form ref={box} className="list-search" role="search" data-advanced={fields.length > 0 || undefined}
    onKeyDown={event => { if (open && event.key === 'Escape') { event.preventDefault(); close(); } }}
    onSubmit={event => {
      event.preventDefault();
      onSearch(Object.fromEntries([...new FormData(event.currentTarget)].map(([name, text]) => [name, String(text)])));
      if (open) { setDraft(undefined); close(); }
    }}>
    <label className="field list-search-field"><span className="sr-only">{label}</span>
      <ListToolbarIcon name="search" />
      <input type="search" name="q" aria-label={label} maxLength={100} placeholder={placeholder} value={value}
        onChange={event => onChange(event.target.value)} />
    </label>
    {fields.length > 0 && <button ref={toggle} className="list-advanced-toggle" type="button" aria-label="Tìm nâng cao" title="Tìm nâng cao"
      aria-expanded={open} aria-controls={open ? panel : undefined} onClick={() => setOpen(value => !value)}><ListToolbarIcon name="sliders" /></button>}
    {open && <div className="list-toolbar-popover" id={panel}>
      <div className="list-advanced-fields">{fields.map((field, index) => <label className="field" key={field.name}>{field.label}
        <input name={field.name} maxLength={100} value={terms[field.name] ?? field.value} autoFocus={index === 0}
          onChange={event => { const text = event.target.value; setDraft({ basedOn, terms: { ...terms, [field.name]: text } }); }} /></label>)}</div>
      <div className="list-advanced-footer"><button type="submit" className="button">Tìm kiếm</button></div>
    </div>}
  </form>;
}

export function WorkFilterButton({ open, count, controls, onToggle }: {
  open: boolean; count: number; controls: string; onToggle: () => void;
}) {
  return <button type="button" className="button secondary" aria-expanded={open} aria-controls={controls} onClick={onToggle}>
    <ListToolbarIcon name="filter" /> Bộ lọc{count > 0 && <span className="work-count">{count}</span>}
  </button>;
}

export function WorkRetry({ children, onRetry }: { children: ReactNode; onRetry: () => void }) {
  return <div className="work-state"><p className="status-error" role="alert">{children}</p>
    <button type="button" className="button secondary" onClick={onRetry}>Thử lại</button></div>;
}
