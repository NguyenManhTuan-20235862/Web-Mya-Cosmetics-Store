import {expect,it} from 'vitest';
import {auditCutover} from '../../scripts/audit-cutover-data.mjs';

const row=(ref:string,sku:string|null,barcode:string|null,stock:string|null,cost:string|null,lots:unknown=null)=>({ref,sku,barcode,stock,cost,unit:'Hộp',lots});
const snapshotAt='2027-01-17T00:00:00+07:00';

it('reports normalized duplicate SKU and exact barcode while preserving negative stock, leading zeros, zero cost and expiry boundary',()=>{
  const report=auditCutover({referenceDate:'2027-01-17',sources:[
    {name:'Origin',snapshotAt,rows:[
      row('o1','SKU-A','0001','3','0',[{quantity:'2',expiryDate:'2027-01-16'},{quantity:'1',expiryDate:'2027-01-17'}]),
      row('o2',' sku-a ','0001','-1',null,[]),
      row('o3','SKU-B','1','2','50',[{quantity:'2',expiryDate:null}]),
      row('o4','SKU-C','Case','1','bad',[{quantity:'1',expiryDate:'2027-02-01'}]),
    ]},
    {name:'KiotViet',snapshotAt,rows:[
      row('k1','SKU-A','0001','1','20'),
      row('k2','SKU-B','001','-2','0'),
      row('k3','SKU-D','Case','0',null),
    ]},
  ]});
  const origin=report.sources[0];
  expect(origin.counts).toMatchObject({rows:4,invalidSku:1,negativeStock:1,costMissing:1,costInvalid:1,explicitZeroCost:1,
    expiredSkuRows:1,expiredPositiveUnits:'2',lotUnknownExpiryRows:1,lotStockMismatch:1});
  expect(origin.duplicateSkuGroups).toEqual([['o1','o2']]);
  expect(origin.duplicateBarcodeGroups).toEqual([['o1','o2']]);
  expect(report.cross).toMatchObject({sameSnapshotInstant:true,matchedUniqueSkuCandidate:1,originOnly:1,kiotVietOnly:1,
    counts:{stockDifferences:1,barcodeDifferences:1,crossBarcodeConflict:1,ambiguousSku:1,missingBothCosts:1},
    costCandidates:{kiotViet:1,origin:0,missing:1,ambiguous:2}});
});

it('never substitutes zero for missing stock/cost, marks missing snapshots and rejects PII fields and numeric input',()=>{
  const source={name:'Origin',snapshotAt,rows:[row('o5',null,null,null,null,null)]};
  const report=auditCutover({referenceDate:'2027-01-17',sources:[source]});
  expect(report.missingSources).toEqual(['KiotViet']);
  expect(report.cross).toBeNull();
  expect(report.sources[0]).toMatchObject({expiryCoverage:'none',counts:{missingSku:1,stockMissing:1,costMissing:1,explicitZeroCost:0,lotDataAbsent:1,expiredSkuRows:null,expiredPositiveUnits:null}});
  expect(()=>auditCutover({referenceDate:'2027-02-30',sources:[source]})).toThrow();
  expect(()=>auditCutover({referenceDate:'2027-01-17',sources:[{...source,rows:[{...source.rows[0],phone:'fixture'}]}]})).toThrow('Invalid fields');
  expect(()=>auditCutover({referenceDate:'2027-01-17',sources:[{...source,rows:[{...source.rows[0],stock:12}]}]})).toThrow('Expected text or null');
});

it('uses KiotViet first, explicit Origin fallback only for missing value and flags malformed or unresolved cost',()=>{
  const report=auditCutover({referenceDate:'2027-01-17',sources:[
    {name:'Origin',snapshotAt,rows:[row('o1','A','X','1','10'),row('o2','B','x','1','0'),row('o3','C',null,'1','bad'),row('o4','D',null,'0','10')]},
    {name:'KiotViet',snapshotAt,rows:[row('k1','A','X','1','25'),row('k2','B','x','1',null),row('k3','C',null,'1',null),row('k4','D',null,'0','bad')]},
  ]});
  expect(report.cross.costCandidates).toEqual({kiotViet:1,origin:1,missing:0,ambiguous:2});
  expect(report.sources[0].duplicateBarcodeRows).toBe(0);
});

it('blocks stock and cost comparison for different or missing units while retaining barcode checks',()=>{
  const report=auditCutover({referenceDate:'2027-01-17',sources:[
    {name:'Origin',snapshotAt,rows:[
      {...row('o1','A','1','12','2'),unit:'Thỏi'},
      {...row('o2','B','2','3','2'),unit:null},
      {...row('o3','C','3','5','2'),unit:' HỘP '.normalize('NFD')},
      {...row('o4','D','4','1','2'),unit:' '},
    ]},
    {name:'KiotViet',snapshotAt,rows:[row('k1','A','9','12','4'),row('k2','B','2','1',null),row('k3','C','3','2','0')]},
  ]});
  expect(report.cross).toMatchObject({unknownStockComparison:2,costCandidates:{kiotViet:1,origin:0,ambiguous:3,missing:0},
    refs:{unitMismatch:[{origin:'o1',kiotViet:'k1'}],unitMissing:[{origin:'o2',kiotViet:'k2'},{origin:'o4',kiotViet:null}],
      stockDifferences:[{origin:'o3',kiotViet:'k3'}],barcodeDifferences:[{origin:'o1',kiotViet:'k1'}]}});
});

it('lists opaque references for unique SKUs found in only one snapshot',()=>{
  const report=auditCutover({referenceDate:'2027-01-17',sources:[
    {name:'Origin',snapshotAt,rows:[row('o1','A','1','1','5')]},
    {name:'KiotViet',snapshotAt,rows:[row('k1','B','2','1','6')]},
  ]});
  expect(report.cross).toMatchObject({originOnly:1,kiotVietOnly:1,refs:{originOnly:['o1'],kiotVietOnly:['k1']}});
});

it('counts expired positive lots separately from rows and preserves unknown lot coverage',()=>{
  const report=auditCutover({referenceDate:'2027-01-17',sources:[
    {name:'Origin',snapshotAt,rows:[row('o1','A','1','13','5',[
      {quantity:'4',expiryDate:'2026-01-01'},{quantity:'8',expiryDate:'2027-01-16'},
      {quantity:'0',expiryDate:'2027-01-16'},{quantity:'1',expiryDate:'2027-01-17'},
    ])]},
    {name:'KiotViet',snapshotAt,rows:[row('k1','A','1','13','5')]},
  ]});
  expect(report.sources[0].counts).toMatchObject({expiredLotCount:2,expiredSkuRows:1,expiredPositiveUnits:'12'});
  expect(report.sources[1].counts.expiredLotCount).toBeNull();
});
