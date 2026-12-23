export function catalogSession(profile: string) {
  if (profile === 'ADMIN') return {enabledModules:['goods','stocktake'], role: 'ADMIN', permissions: [] };
  const permissions = ['product.view', 'product.saleprice.view'];
  if (profile === 'EDITOR') permissions.push('product.create', 'product.edit', 'price.edit', 'supplier.view', 'product.ledger.view');
  return {enabledModules:['goods','stocktake'], role: 'STAFF', permissions };
}
