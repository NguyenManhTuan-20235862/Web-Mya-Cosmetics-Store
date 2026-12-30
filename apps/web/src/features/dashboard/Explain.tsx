import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';

/** Cách tính số liệu: một dòng chữ nhỏ, bấm vào thì mở hộp giải thích. */
export function ExplainDialog({ about, children }: { about: string; children: ReactNode }) {
  return <Dialog.Root>
    <Dialog.Trigger className="dashboard-explain-trigger">
      Cách tính<span className="sr-only"> {about}</span>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay dashboard-explain-overlay" />
      <Dialog.Content className="dialog-content dashboard-explain-dialog">
        <Dialog.Title>Cách tính {about}</Dialog.Title>
        <Dialog.Description>{children}</Dialog.Description>
        <div className="dashboard-explain-actions">
          <Dialog.Close className="button secondary">Đóng</Dialog.Close>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
