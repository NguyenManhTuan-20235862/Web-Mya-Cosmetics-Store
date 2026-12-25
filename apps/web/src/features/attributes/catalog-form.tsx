import { useEffect, useRef, useState } from 'react';

export const normalizeCatalogName = (value: string) => value.normalize('NFC').trim().replace(/\s+/gu, ' ');
export const catalogNameKey = (value: string) => normalizeCatalogName(value).toLocaleLowerCase('vi');
export const validCatalogName = (value: string) => !!value && [...value].length <= 100 && !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(value);

export function useDraftDismiss() {
  const [confirming, setConfirming] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  function reset() { setConfirming(false); returnFocus.current = null; }
  function request(dirty: boolean, close: () => void) {
    if (!dirty) { reset(); close(); }
    else if (!confirming) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConfirming(true);
    }
  }
  function keep() {
    const control = returnFocus.current;
    reset();
    requestAnimationFrame(() => { if (control?.isConnected) control.focus(); });
  }
  return { confirming, request, reset, keep };
}

export function useSubmitOnce() {
  const active = useRef(false);
  return (save: () => Promise<unknown>) => {
    if (active.current) return;
    active.current = true;
    void save().catch(() => { /* The mutation displays the server error inline. */ })
      .finally(() => { active.current = false; });
  };
}

export function DiscardNotice({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => { keep.current?.focus(); }, []);
  return <div className="card discard-notice">
    <p role="alert">Bạn có thay đổi chưa lưu. Bỏ thay đổi này?</p>
    <div className="actions">
      <button ref={keep} type="button" className="button secondary" onClick={onKeep}>Tiếp tục chỉnh</button>
      <button type="button" className="button danger" onClick={onDiscard}>Bỏ thay đổi</button>
    </div>
  </div>;
}
