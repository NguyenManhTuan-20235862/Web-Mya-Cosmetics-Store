import {MoneyInput} from '../../app/MoneyInput.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

/** Blank tender means the cashier received exactly the amount due. */
export function cashDifference(due:bigint|null,given:string){
  if(due===null||due<0n||!/^(?:[0-9]{1,18})?$/u.test(given))return null;
  const tender=given===''?due:BigInt(given);
  return {shortfall:tender<due?due-tender:0n,change:tender>=due?tender-due:0n};
}

export function BookingTender({due,given,disabled,onChange}:{due:bigint|null;given:string;disabled:boolean;onChange:(cash:string)=>void}){
  const difference=cashDifference(due,given);
  return <>
    <label className="field">Tiền khách đưa (₫)
      <MoneyInput value={given} disabled={disabled} placeholder="Để trống nếu đưa đủ" onValueChange={onChange}/>
    </label>
    {difference&&<p role="status" className={difference.shortfall>0n?'booking-money-shortfall':undefined}>
      {difference.shortfall>0n?'Còn thiếu '+formatVnd(String(difference.shortfall)):'Tiền thừa: '+formatVnd(String(difference.change))}
    </p>}
  </>;
}
