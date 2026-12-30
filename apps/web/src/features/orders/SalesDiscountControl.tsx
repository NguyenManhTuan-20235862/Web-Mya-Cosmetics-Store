import {type ChangeEvent} from 'react';
import {MoneyInput} from '../../app/MoneyInput.js';

export type DiscountRule={kind:'AMOUNT'|'PERCENT';value:string};
export const noDiscount:DiscountRule={kind:'AMOUNT',value:'0'};
const max=999999999999999999n;
const denominator=100000000n;
function halfUp(n:bigint,d:bigint){return (2n*n+d)/(2n*d);}
function applied(base:bigint,rule:DiscountRule):bigint|undefined {
  if(rule.kind==='AMOUNT') {
    if(!/^(0|[1-9]\d{0,17})$/u.test(rule.value))return;
    const value=BigInt(rule.value);return value<=base?value:undefined;
  }
  if(!/^(0|[1-9]\d{0,2})(?:\.\d{1,6})?$/u.test(rule.value))return;
  const [whole='',fraction='']=rule.value.split('.');
  const p=BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
  return p<=denominator?halfUp(base*p,denominator):undefined;
}
export function discountTotals(lines:{unitPriceVnd:string|null;quantity:number;discount?:DiscountRule}[],document:DiscountRule) {
  let gross=0n,merchandise=0n;
  for(const line of lines) {
    if(line.unitPriceVnd===null||!Number.isInteger(line.quantity)||line.quantity<1)return;
    const subtotal=BigInt(line.unitPriceVnd)*BigInt(line.quantity);
    const value=applied(subtotal,line.discount??noDiscount);
    if(value===undefined)return;
    gross+=subtotal;merchandise+=subtotal-value;
  }
  const documentVnd=applied(merchandise,document);
  if(gross>max||documentVnd===undefined)return;
  return {gross,merchandise,documentVnd,net:merchandise-documentVnd};
}
export function returnedValue(netVnd:string,sold:number,remaining:number,quantity:number) {
  const net=BigInt(netVnd),prior=BigInt(sold-remaining),denom=BigInt(sold);
  return halfUp(net*(prior+BigInt(quantity)),denom)-halfUp(net*prior,denom);
}
export function DiscountControl({label,text=label,rule,disabled=false,segmented=false,onChange}:{label:string;text?:string;/** Chọn VND hoặc % bằng nút nằm ngay trong ô nhập. */segmented?:boolean;rule:DiscountRule;disabled?:boolean;onChange:(rule:DiscountRule)=>void}) {
  function edit(e:ChangeEvent<HTMLInputElement>) {
    const value=e.target.value;
    if(/^\d{0,3}(?:\.\d{0,6})?$/u.test(value))onChange({...rule,value});
  }
  const input=rule.kind==='AMOUNT'?<MoneyInput disabled={disabled} aria-label={label+' - giá trị'} value={rule.value} onValueChange={value=>onChange({...rule,value})}/>
    :<input disabled={disabled} aria-label={label+' - giá trị'} inputMode="decimal" value={rule.value} onChange={edit}/>;
  if(segmented)return <span className="pos-discount"><span>{text}</span><span className="pos-discount-box">{input}<span role="group" aria-label={label+' - loại'}>
    {(['AMOUNT','PERCENT'] as const).map(kind=><button key={kind} type="button" disabled={disabled} aria-pressed={rule.kind===kind}
      onClick={()=>{if(rule.kind!==kind)onChange({kind,value:'0'});}}>{kind==='AMOUNT'?'VND':'%'}</button>)}</span></span></span>;
  return <span className="discount-control"><label>{text} <select disabled={disabled} aria-label={label+' - lo\u1ea1i'} value={rule.kind} onChange={e=>onChange({kind:e.target.value as DiscountRule['kind'],value:'0'})}>
    <option value="AMOUNT">VND</option><option value="PERCENT">%</option></select></label>{' '}
    {input}</span>;
}
