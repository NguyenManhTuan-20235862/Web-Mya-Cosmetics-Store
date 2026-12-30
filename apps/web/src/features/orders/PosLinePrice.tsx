import {useId,useRef,useState} from 'react';
import {MoneyInput} from '../../app/MoneyInput.js';
import {formatVnd} from '../../shared/vnd-format.js';
import {DiscountControl,noDiscount} from './SalesDiscountControl.js';
import type {PosLine} from './PosPriceComparison.js';
import '../../app/filter-box.css';

/** Ô đơn giá của dòng hàng; người được sửa giá bấm vào để mở bảng đơn giá và giảm giá. */
export function PosLinePrice({line,effective,off,net,editable,fixedPrice=false,change}:{line:PosLine;effective:string|null;/** Số tiền giảm của cả dòng. */off:bigint;net:bigint|undefined;
  /** Phiếu đặt luôn lấy đơn giá theo bảng giá, chỉ giảm giá được. */fixedPrice?:boolean;editable:boolean;change:(next:Partial<PosLine>)=>void}) {
  const id=useId(),[open,setOpen]=useState(false);
  const trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
  const price=effective===null?'—':formatVnd(effective,'');
  const extra=<>{off>0n&&<small className="pos-line-off">−{formatVnd(off,'')}</small>}
    {line.overrideUnitPriceVnd!==undefined&&<small>Giá bảng {formatVnd(line.unitPriceVnd,'')}</small>}</>;
  if(!editable)return <span className="pos-line-price"><span>{price}</span>{extra}</span>;
  function place() {
    const box=panel.current,from=trigger.current?.getBoundingClientRect();
    if(!box?.offsetWidth||!from)return;
    const below=from.bottom+4;
    box.style.left=Math.max(8,Math.min(from.right-box.offsetWidth,innerWidth-8-box.offsetWidth))+'px';
    box.style.top=Math.max(8,below+box.offsetHeight>innerHeight-8?from.top-4-box.offsetHeight:below)+'px';
  }
  return <span className="pos-line-price">
    <button ref={trigger} type="button" popoverTarget={id} aria-haspopup="dialog" aria-expanded={open} aria-label={'Đơn giá, giảm giá '+line.sku+': '+price} title={fixedPrice?'Giảm giá dòng':'Sửa đơn giá, giảm giá'}>{price}</button>{extra}
    <div ref={panel} id={id} popover="auto" role="dialog" aria-label={'Đơn giá, giảm giá '+line.sku} className="filter-popover pos-price-panel"
      onBeforeToggle={event=>{const next=event.newState==='open';setOpen(next);if(next)requestAnimationFrame(place);}}
      onKeyDown={event=>{if(event.key==='Enter'&&event.target instanceof HTMLInputElement&&!event.nativeEvent.isComposing){event.preventDefault();panel.current?.hidePopover();trigger.current?.focus();}}}>
      {open&&<>
        {fixedPrice?<p className="pos-row"><span>Đơn giá</span><span>{price}</span></p>:<label className="pos-row">Đơn giá<MoneyInput aria-label={'Đơn giá bán '+line.sku} value={line.overrideUnitPriceVnd??line.unitPriceVnd??''} onValueChange={overrideUnitPriceVnd=>change({overrideUnitPriceVnd})}/></label>}
        {line.overrideUnitPriceVnd!==undefined&&<p className="pos-row work-hint"><span>Giá bảng: {formatVnd(line.unitPriceVnd)}</span><button type="button" className="text-link" onClick={()=>change({overrideUnitPriceVnd:undefined})}>Khôi phục giá bảng</button></p>}
        <DiscountControl segmented text="Giảm giá dòng" label={'Giảm giá dòng '+line.sku} rule={line.discount??noDiscount} onChange={discount=>change({discount})}/>
        <p className="pos-row pos-price-total"><span>Thành tiền ({line.quantity.toLocaleString('vi-VN')} {line.unitName})</span><strong>{net===undefined?'—':formatVnd(net,'')}</strong></p>
      </>}
    </div>
  </span>;
}
