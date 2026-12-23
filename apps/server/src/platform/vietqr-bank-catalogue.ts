// Current Store codes only; provider BIN directory https://www.vietqr.io/api-bank/demo
// NAPAS payload example https://www.vietqr.io/generate. No network requests.
const binsV1:Readonly<Record<string,string>>=Object.freeze({ACB:'970416',AGRIBANK:'970405',BIDV:'970418',MB:'970422',
  SACOMBANK:'970403',TECHCOMBANK:'970407',TPBANK:'970423',VPBANK:'970432',VCB:'970436',VIETINBANK:'970415'});
// V1 is frozen migration input. Add a new version when the supported catalogue changes.
export const vietQrBankCodesV1=Object.freeze(Object.keys(binsV1).sort());
const bins=binsV1;
export const vietQrBankCodes=vietQrBankCodesV1;
export const isVietQrBankCode=(code:string)=>Object.hasOwn(bins,code);
export const vietQrBankBin=(code:string)=>isVietQrBankCode(code)?bins[code]:undefined;
