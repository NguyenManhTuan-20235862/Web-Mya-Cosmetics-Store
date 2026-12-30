import {useState} from 'react';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {PosReturn,type ReturnSource} from './PosReturn.js';
import {PosReturnPicker} from './PosReturnPicker.js';
import './pos.css';
import { askConfirm } from '../../app/confirm.js';

/** Màn trả hàng riêng cho tài khoản được trả hàng nhưng không có quyền mở trang Bán hàng. */
export function PosReturnDesk({target,admin,canPrint,canDelivery,close}:{target:ReturnSource|'pick'|'quick';admin:boolean;canPrint:boolean;canDelivery:boolean;close:()=>void}) {
  const [source,setSource]=useState<ReturnSource|'quick'|undefined>(target==='pick'||target==='quick'&&!admin?undefined:target);
  const [find,setFind]=useState<HTMLElement|null>(null),[locked,setLocked]=useState(false);
  if(!source)return <PosReturnPicker admin={admin} canDelivery={canDelivery} close={close} pick={setSource}/>;
  return <div className="pos">
    <header className="pos-top"><h1 className="sr-only">Trả hàng</h1><div ref={setFind} className="pos-slot"/>
      <div className="pos-tabs"><span className="pos-tab" data-active=""><button type="button" aria-pressed="true"><ListToolbarIcon name="undo"/>Trả hàng</button>
        <button type="button" className="pos-tab-close" disabled={locked} aria-label="Đóng trả hàng" onClick={()=>void askConfirm({title:'Đóng tab trả hàng này?',message:'Nội dung chưa ghi sẽ mất.',action:'Đóng tab',danger:true}).then(ok=>{if(ok)close();})}><ListToolbarIcon name="close"/></button></span></div></header>
    {locked&&<p role="status" className="work-notice pos-locked">Xác minh giao dịch hiện tại trước khi đóng.</p>}
    <section className="pos-cart" aria-label="Phiếu trả hàng"><PosReturn source={source} admin={admin} canPrint={canPrint} active find={find} lock={setLocked} onCompleted={()=>{}} onClose={close}/></section>
  </div>;
}
