export function catalogSession(profile: string) {
  if (profile === 'ADMIN') return { role: 'ADMIN', permissions: [] };
  const permissions = ['product.view', 'product.saleprice.view'];
  if (profile === 'EDITOR') permissions.push('product.create', 'product.edit', 'price.edit', 'supplier.view', 'product.ledger.view');
  return { role: 'STAFF', permissions };
}
