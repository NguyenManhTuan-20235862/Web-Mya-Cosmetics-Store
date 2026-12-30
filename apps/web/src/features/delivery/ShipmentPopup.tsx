import * as Dialog from '@radix-ui/react-dialog';
import type {ReactNode} from 'react';
import {returnFocus} from '../../app/return-focus.js';

/** Hộp thoại của trang Vận đơn. Nội dung tự đặt hàng nút `dialog-foot` ở cuối. */
export function ShipmentPopup({title,size='',close,children}:{title:string;size?:'dialog-wide'|'dialog-table'|'';close:()=>void;children:ReactNode}) {
  return <Dialog.Root open onOpenChange={open=>{if(!open)close();}}><Dialog.Portal><Dialog.Overlay className="dialog-overlay"/>
    <Dialog.Content {...returnFocus} className={'dialog-content shipment-popup '+size} aria-describedby={undefined}><Dialog.Title>{title}</Dialog.Title>{children}</Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
