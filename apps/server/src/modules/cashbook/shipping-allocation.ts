// Allocation convention, not a separate actual cash transaction.
export type ShippingAllocation='proportional'|'shipping-first';
// DEC-153-002: owner confirmed proportional cumulative allocation; keep alternate for comparison.
export const dashboardShippingAllocation:ShippingAllocation='proportional';
export function recognizedGoods(cumulative:bigint,goods:bigint,shipping:bigint,policy:ShippingAllocation){
 const positive=cumulative>0n?cumulative:0n,total=goods+shipping;
 if(total===0n)return 0n;
 const result=policy==='shipping-first'?positive>shipping?positive-shipping:0n:(2n*positive*goods+total)/(2n*total);
 return result>goods?goods:result;
}
