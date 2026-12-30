const openers = new WeakMap<EventTarget, HTMLElement>();

/**
 * Gắn vào `Dialog.Content` của hộp thoại không có `Dialog.Trigger`: đóng hộp thì trả focus về nút đã mở.
 * Muốn focus sẵn một ô thì đặt `data-autofocus`, không dùng `autoFocus` vì ô đó sẽ bị nhớ nhầm là nút mở.
 */
export const returnFocus = {
  onOpenAutoFocus(event: Event) {
    const content = event.currentTarget as HTMLElement;
    if (document.activeElement instanceof HTMLElement) openers.set(content, document.activeElement);
    const first = content.querySelector<HTMLElement>('[data-autofocus]');
    if (first) { event.preventDefault(); first.focus(); }
  },
  onCloseAutoFocus(event: Event) {
    event.preventDefault();
    const opener = openers.get(event.currentTarget!);
    if (opener?.isConnected) opener.focus();
  },
};
