import qrcode from 'qrcode-generator';

// Current Store codes only; provider BIN directory https://www.vietqr.io/api-bank/demo
// NAPAS payload example https://www.vietqr.io/generate. No network requests.
const binsV1:Readonly<Record<string,string>>=Object.freeze({ACB:'970416',AGRIBANK:'970405',BIDV:'970418',MB:'970422',
  SACOMBANK:'970403',TECHCOMBANK:'970407',TPBANK:'970423',VPBANK:'970432',VCB:'970436',VIETINBANK:'970415'});
// V1 is frozen migration input. Add a new version when the supported catalogue changes.
export const vietQrBankCodesV1=Object.freeze(Object.keys(binsV1).sort());
const bins=binsV1;
export const vietQrBankCodes=vietQrBankCodesV1;
export const isVietQrBankCode=(code:string)=>Object.hasOwn(bins,code);
const tlv=(tag:string,value:string)=>{
  if(value.length>99)throw new Error('VietQR field exceeds 99 ASCII bytes');
  return tag+String(value.length).padStart(2,'0')+value;
};
export function vietQrCrc(value:string) {
  let crc=0xffff;
  for(const c of Buffer.from(value,'ascii')){
    crc^=c<<8;
    for(let bit=0;bit<8;bit++)crc=((crc&0x8000)?(crc<<1)^0x1021:crc<<1)&0xffff;
  }
  return crc.toString(16).padStart(4,'0').toUpperCase();
}
export function vietQrPayload(bank:{bankCode:string;account:string;amount:string},code:string) {
  const bin=Object.hasOwn(bins,bank.bankCode)?bins[bank.bankCode]:undefined;
  if(!bin||!/^\d{4,19}$/u.test(bank.account)||!/^\d{1,13}$/u.test(bank.amount)||
    BigInt(bank.amount)<=0n||! /^[A-Za-z0-9 -]{1,25}$/u.test(code))return null;
  const recipient=tlv('00',bin)+tlv('01',bank.account);
  const transfer=tlv('00','A000000727')+tlv('01',recipient)+tlv('02','QRIBFTTA');
  const prefix='000201010212'+tlv('38',transfer)+'5303704'+tlv('54',String(BigInt(bank.amount)))+'5802VN'+tlv('62',tlv('08',code))+'6304';
  return prefix+vietQrCrc(prefix);
}
export function vietQrDataUrl(payload:string) {
  const qr=qrcode(0,'M');
  qr.addData(payload,'Byte');qr.make();
  return qr.createDataURL(4,16);
}
