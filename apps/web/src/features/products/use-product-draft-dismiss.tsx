import { useRef, useState, type FocusEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';

export function useProductDraftDismiss(dirty: boolean, pending: boolean, onDiscard: () => void) {
  const [confirming, setConfirming] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const discarded = useRef(false);

  function requestClose() {
    if (pending) return;
    if (!dirty) {
      onDiscard();
      return;
    }
    if (confirming) return;
    discarded.current = false;
    setConfirming(true);
  }

  function rememberFocus(event: FocusEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLElement && event.currentTarget.contains(event.target)) {
      previousFocus.current = event.target;
    }
  }

  const confirmation = (
    <Dialog.Root open={confirming} onOpenChange={setConfirming}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay product-discard-overlay" />
        <Dialog.Content className="dialog-content product-discard-dialog" role="alertdialog" onCloseAutoFocus={event => {
          event.preventDefault();
          if (!discarded.current && previousFocus.current?.isConnected) previousFocus.current.focus();
        }}>
          <Dialog.Title>Bỏ thay đổi chưa lưu?</Dialog.Title>
          <Dialog.Description>Những thay đổi trong form này sẽ bị mất.</Dialog.Description>
          <div className="actions">
            <Dialog.Close asChild>
              <button type="button" className="button secondary">Tiếp tục chỉnh sửa</button>
            </Dialog.Close>
            <button type="button" className="button" onClick={() => {
              discarded.current = true;
              setConfirming(false);
              onDiscard();
            }}>Bỏ nháp</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );

  return { requestClose, confirmation, rememberFocus };
}
