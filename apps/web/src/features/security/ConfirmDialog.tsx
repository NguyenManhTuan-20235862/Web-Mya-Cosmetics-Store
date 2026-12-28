import type {ReactNode,RefObject} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import './security-settings.css';

/** Hộp hỏi lại của các thao tác bảo mật. Bấm xác nhận chạy ngay trong cú bấm để trình duyệt cho mở cửa sổ nhập mật khẩu. */
export function ConfirmDialog({open,title,children,confirm,danger=false,returnTo,onConfirm,onClose}:{
  open:boolean;title:string;children:ReactNode;confirm:string;danger?:boolean;
  returnTo:RefObject<HTMLButtonElement|null>;onConfirm:()=>void;onClose:()=>void;
}){
  return <Dialog.Root open={open} onOpenChange={next=>{if(!next)onClose();}}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay confirm-overlay"/>
      <Dialog.Content className="dialog-content confirm-dialog" onCloseAutoFocus={event=>{event.preventDefault();returnTo.current?.focus();}}>
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Description>{children}</Dialog.Description>
        <div className="dialog-foot">
          <Dialog.Close asChild><button type="button" className="button secondary">Quay lại</button></Dialog.Close>
          <button type="button" className={danger?'button danger':'button'} onClick={()=>{onClose();onConfirm();}}>{confirm}</button>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
