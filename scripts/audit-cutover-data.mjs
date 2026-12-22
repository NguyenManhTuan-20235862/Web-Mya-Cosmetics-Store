import {readFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const MAX_ROWS=100_000;
const MAX_BYTES=50*1024*1024;
const SKU=/^[A-Z0-9][A-Z0-9._-]{0,63}$/u;
const refPattern=/^[A-Za-z0-9._:-]{1,100}$/u;
const quantityPattern=/^-?\d{1,12}$/u;
const costPattern=/^\d{1,12}(?:\.\d{1,6})?$/u;
const datePattern=/^\d{4}-\d{2}-\d{2}$/u;
const timestampPattern=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/u;
const validDate=value=>typeof value==='string'&&datePattern.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const validTimestamp=value=>typeof value==='string'&&timestampPattern.test(value)&&validDate(value.slice(0,10))&&Number.isFinite(Date.parse(value));
const isObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function exact(value,keys,label){
  if(!isObject(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))throw Error('Invalid fields: '+label);
}
const scalar=(value,label)=>{
  if(value!==null&&(typeof value!=='string'||value.length>256))throw Error('Expected text or null: '+label);
};
function quantity(value){
  if(typeof value!=='string'||!quantityPattern.test(value))return null;
  const n=BigInt(value);return n>=-2147483648n&&n<=2147483647n?n:null;
}
function costState(value){
  if(value===null||value.trim()==='')return 'missing';
  if(!costPattern.test(value))return 'invalid';
  return /^0+(?:\.0+)?$/u.test(value)?'zero':'known';
}
function add(map,key,record){if(key!==null){const rows=map.get(key);if(rows)rows.push(record);else map.set(key,[record]);}}
function normalizeSku(value){return value===null||value.trim()===''?null:value.trim().toUpperCase();}
function normalizeBarcode(value){return value===null||value.trim()===''?null:value.trim();}
function duplicates(map){return [...map.values()].filter(rows=>rows.length>1).map(rows=>rows.map(r=>r.ref).sort());}
function checkSource(source,cutoverDate){
  exact(source,['name','snapshotAt','rows'],'source');
  if(!['Origin','KiotViet'].includes(source.name)||!validTimestamp(source.snapshotAt)||!Array.isArray(source.rows)||source.rows.length>MAX_ROWS)throw Error('Invalid source envelope');
  const counts={rows:source.rows.length,missingSku:0,invalidSku:0,missingBarcode:0,invalidBarcode:0,barcodeWhitespace:0,stockMissing:0,stockInvalid:0,negativeStock:0,
    costMissing:0,costInvalid:0,explicitZeroCost:0,unitMissing:0,expiredSkuRows:0,expiredLotCount:0,expiredPositiveUnits:'0',lotDataAbsent:0,lotUnknownExpiryRows:0,lotInvalidQuantityRows:0,lotStockMismatch:0};
  const flagged=[];const sku=new Map(),barcodes=new Map(),refs=new Set();
  let expiredTotal=0n;
  for(const [i,row] of source.rows.entries()){
    exact(row,['ref','sku','barcode','stock','cost','unit','lots'],'source row '+(i+1));
    if(typeof row.ref!=='string'||!refPattern.test(row.ref)||refs.has(row.ref))throw Error('Invalid or repeated opaque row reference');
    refs.add(row.ref);
    for(const key of ['sku','barcode','stock','cost','unit'])scalar(row[key],key);
    const issues=[];
    const flag=key=>{counts[key]++;issues.push(key);};
    const skuKey=normalizeSku(row.sku),barcodeKey=normalizeBarcode(row.barcode);
    if(skuKey===null)flag('missingSku');else if(!SKU.test(row.sku))flag('invalidSku');
    if(barcodeKey===null)flag('missingBarcode');
    else {
      if(barcodeKey.length>64||/[\x00-\x1f\x7f]/u.test(barcodeKey))flag('invalidBarcode');
      if(row.barcode!==barcodeKey)flag('barcodeWhitespace');
    }
    const stock=quantity(row.stock);
    if(row.stock===null||row.stock.trim()==='')flag('stockMissing');
    else if(stock===null)flag('stockInvalid');else if(stock<0n)flag('negativeStock');
    const cost=costState(row.cost);
    if(cost==='missing')flag('costMissing');else if(cost==='invalid')flag('costInvalid');else if(cost==='zero')counts.explicitZeroCost++;
    const unit=row.unit?.trim().normalize('NFC').toLowerCase()||null;
    if(unit===null)flag('unitMissing');
    if(row.lots===null){counts.lotDataAbsent++;if(source.name==='Origin')issues.push('lotDataAbsent');}
    else{
      if(!Array.isArray(row.lots)||row.lots.length>10_000)throw Error('Invalid lot list');
      let lotTotal=0n,expired=0n,invalidQuantity=false,unknownExpiry=false;
      for(const lot of row.lots){
        exact(lot,['quantity','expiryDate'],'lot');scalar(lot.quantity,'lot quantity');scalar(lot.expiryDate,'lot expiry');
        const q=quantity(lot.quantity);
        if(q===null||q<0n){invalidQuantity=true;continue;}
        lotTotal+=q;
        if(q>0n&&!validDate(lot.expiryDate)){unknownExpiry=true;continue;}
        if(q>0n&&lot.expiryDate<cutoverDate){counts.expiredLotCount++;expired+=q;}
      }
      if(invalidQuantity)flag('lotInvalidQuantityRows');
      if(unknownExpiry)flag('lotUnknownExpiryRows');
      if(!invalidQuantity&&stock!==null&&lotTotal!==stock)flag('lotStockMismatch');
      if(expired>0n){flag('expiredSkuRows');expiredTotal+=expired;}
    }
    const record={ref:row.ref,skuKey,barcodeKey,unit,stock,cost};
    add(sku,skuKey,record);add(barcodes,barcodeKey,record);
    if(issues.length)flagged.push({ref:row.ref,issues});
  }
  const lotRowsObserved=counts.rows-counts.lotDataAbsent;
  const expiryCoverage=lotRowsObserved===0?'none':
    (counts.lotDataAbsent||counts.lotUnknownExpiryRows||counts.lotInvalidQuantityRows||counts.lotStockMismatch?'partial':'complete');
  counts.expiredPositiveUnits=lotRowsObserved===0?null:expiredTotal.toString();
  if(lotRowsObserved===0){counts.expiredSkuRows=null;counts.expiredLotCount=null;}
  const duplicateSkuGroups=duplicates(sku),duplicateBarcodeGroups=duplicates(barcodes);
  return {report:{name:source.name,snapshotAt:source.snapshotAt,expiryCoverage,lotRowsObserved,counts,
    duplicateSkuGroups,duplicateSkuRows:duplicateSkuGroups.flat().length,
    duplicateBarcodeGroups,duplicateBarcodeRows:duplicateBarcodeGroups.flat().length,flagged},sku,barcodes};
}

export function auditCutover(input){
  exact(input,['referenceDate','sources'],'audit envelope');
  if(!validDate(input.referenceDate)||!Array.isArray(input.sources)||input.sources.length<1||input.sources.length>2)throw Error('Supply a reference date and one or two authorized snapshots');
  const sources=new Map();
  for(const source of input.sources){
    const checked=checkSource(source,input.referenceDate);
    if(sources.has(source.name))throw Error('Repeated source');
    sources.set(source.name,checked);
  }
  const origin=sources.get('Origin'),kv=sources.get('KiotViet');
  const missingSources=['Origin','KiotViet'].filter(s=>!sources.has(s));
  let cross=null;
  if(origin&&kv){
    const refs={originOnly:[],kiotVietOnly:[],unitMissing:[],unitMismatch:[],stockDifferences:[],barcodeDifferences:[],crossBarcodeConflict:[],ambiguousSku:[],missingBothCosts:[]};
    const costCandidates={kiotViet:0,origin:0,missing:0,ambiguous:0};
    let matched=0,unknownStockComparison=0;
    for(const key of new Set([...origin.sku.keys(),...kv.sku.keys()])){
      const a=origin.sku.get(key)??[],b=kv.sku.get(key)??[];
      if(a.length>1||b.length>1){refs.ambiguousSku.push({origin:a.map(x=>x.ref),kiotViet:b.map(x=>x.ref)});costCandidates.ambiguous++;continue;}
      const x=a[0],y=b[0];
      const pair={origin:x?.ref??null,kiotViet:y?.ref??null};
      if(x&&y){
        matched++;
        if(x.barcodeKey!==y.barcodeKey)refs.barcodeDifferences.push(pair);
      }else if(x)refs.originOnly.push(x.ref);
      else refs.kiotVietOnly.push(y.ref);

      // A SKU match alone cannot establish a common quantity or cost basis.
      const missingUnit=x?.unit===null||y?.unit===null;
      if(missingUnit||(x&&y&&x.unit!==y.unit)){
        (missingUnit?refs.unitMissing:refs.unitMismatch).push(pair);
        if(x&&y)unknownStockComparison++;
        costCandidates.ambiguous++;
        continue;
      }
      if(x&&y){
        if(x.stock===null||y.stock===null)unknownStockComparison++;
        else if(x.stock!==y.stock)refs.stockDifferences.push(pair);
      }
      // A malformed cost is NOT missing and must not fall back silently. Zero is explicit.
      const known=v=>v==='known'||v==='zero';
      if(known(y?.cost))costCandidates.kiotViet++;
      else if(y?.cost==='invalid')costCandidates.ambiguous++;
      else if(known(x?.cost))costCandidates.origin++;
      else if(x?.cost==='invalid')costCandidates.ambiguous++;
      else {costCandidates.missing++;refs.missingBothCosts.push(pair);}
    }
    for(const [barcode,a] of origin.barcodes){
      const b=kv.barcodes.get(barcode);
      if(b&&new Set([...a,...b].map(r=>r.skuKey)).size>1)refs.crossBarcodeConflict.push({origin:a.map(r=>r.ref),kiotViet:b.map(r=>r.ref)});
    }
    cross={sameSnapshotInstant:Date.parse(origin.report.snapshotAt)===Date.parse(kv.report.snapshotAt),matchedUniqueSkuCandidate:matched,originOnly:refs.originOnly.length,kiotVietOnly:refs.kiotVietOnly.length,
      unknownStockComparison,costCandidates,counts:Object.fromEntries(Object.entries(refs).map(([k,v])=>[k,v.length])),refs};
  }
  return {mode:'read-only advisory audit; no writes/merge/import',referenceDate:input.referenceDate,missingSources,
    sources:[...sources.values()].map(s=>s.report),cross,
    releaseGate:'requires owner-reviewed snapshots, conflicts and expired-lot disposition; no automatic opening quantities or costs'};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [flag,file,...rest]=process.argv.slice(2);
  if(flag!=='--input'||!file||rest.length)throw Error('Usage: node scripts/audit-cutover-data.mjs --input <authorized-normalized.json>');
  const metadata=await stat(file);
  if(!metadata.isFile()||metadata.size>MAX_BYTES)throw Error('Input must be an explicitly supplied JSON file at most 50 MiB');
  const text=await readFile(file,'utf8');
  if(Buffer.byteLength(text)>MAX_BYTES)throw Error('Input exceeds 50 MiB');
  console.log(JSON.stringify(auditCutover(JSON.parse(text.replace(/^\uFEFF/u,''))),null,2));
}
