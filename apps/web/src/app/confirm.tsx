import * as Dialog from '@radix-ui/react-dialog';
import { useSyncExternalStore } from 'react';
import { returnFocus } from './return-focus.js';

type Question = { title: string; message?: string; action: string; danger?: boolean };
type Pending = Question & { answer: (accepted: boolean) => void };

let pending: Pending | null = null;
const listeners = new Set<() => void>();
function show(next: Pending | null) { pending = next; for (const listener of listeners) listener(); }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** Hỏi trước khi làm việc khó lấy lại. Trả về `true` khi người dùng bấm nút hành động. */
export function askConfirm(question: Question): Promise<boolean> {
  pending?.answer(false);
  return new Promise(resolve => {
    const own: Pending = { ...question, answer: accepted => { if (pending === own) show(null); resolve(accepted); } };
    show(own);
  });
}

let passing = false;
/** Giữ lại cú bấm liên kết khi còn nội dung chưa lưu; đồng ý thì đi tiếp đúng liên kết đó. `question` null là chỉ chặn. */
export function holdLink(event: MouseEvent, link: HTMLAnchorElement, question: Question | null) {
  if (passing) return;
  event.preventDefault(); event.stopPropagation();
  if (!question) return;
  void askConfirm(question).then(accepted => {
    if (!accepted) return;
    // Liên kết trong menu nổi đã đóng thì không bấm lại được, đi thẳng tới địa chỉ.
    if (!link.isConnected) { window.location.assign(link.href); return; }
    passing = true;
    try { link.click(); } finally { passing = false; }
  });
}

/** Đặt một lần ở gốc ứng dụng. */
export function ConfirmHost() {
  const question = useSyncExternalStore(subscribe, () => pending);
  return <Dialog.Root open={!!question} onOpenChange={open => { if (!open) question?.answer(false); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      {question && <Dialog.Content {...returnFocus} role="alertdialog" className="dialog-content confirm-dialog" {...(!question.message && { 'aria-describedby': undefined })}>
        <Dialog.Title>{question.title}</Dialog.Title>
        {question.message && <Dialog.Description className="dialog-description">{question.message}</Dialog.Description>}
        <div className="dialog-foot">
          <button type="button" className="button secondary" onClick={() => question.answer(false)}>Bỏ qua</button>
          <button type="button" className={'button' + (question.danger ? ' danger' : '')} onClick={() => question.answer(true)}>{question.action}</button>
        </div>
      </Dialog.Content>}
    </Dialog.Portal>
  </Dialog.Root>;
}
