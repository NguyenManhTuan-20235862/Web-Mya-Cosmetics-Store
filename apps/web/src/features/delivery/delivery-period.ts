export const periods={TODAY:'Hôm nay',YESTERDAY:'Hôm qua',LAST_7:'7 ngày qua',THIS_MONTH:'Tháng này',LAST_MONTH:'Tháng trước',CUSTOM:'Tùy chọn'} as const;
export type DeliveryPeriod=keyof typeof periods;
export function deliveryPeriod(period:Exclude<DeliveryPeriod,'CUSTOM'>,now=Date.now()) {
  const today=new Date(now+7*3600000);
  const date=(d:Date)=>d.toISOString().slice(0,10);
  const to=date(today);
  const daysAgo=(n:number)=>date(new Date(today.getTime()-n*86400000));
  switch(period){
    case 'TODAY':return {from:to,to};
    case 'YESTERDAY':return {from:daysAgo(1),to:daysAgo(1)};
    case 'LAST_7':return {from:daysAgo(6),to};
    case 'THIS_MONTH':return {from:to.slice(0,7)+'-01',to};
    case 'LAST_MONTH':return {from:date(new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth()-1,1))),
      to:date(new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),0)))};
  }
}
