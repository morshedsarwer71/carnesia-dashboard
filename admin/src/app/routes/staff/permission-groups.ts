/** The key of a permission under `may` in the language files. */
export const textKey = (permission: string) => 'may.' + permission.replace(/[.-]/g, '_');

/** The permissions as the menu divides the work, by the beginning of their names. Each belongs to the first that fits. */
const GROUPS: [title: string, beginnings: string[]][] = [
  ['menu.orders', ['orders.', 'addresses.', 'returns.']],
  ['menu.pos', ['pos.']],
  ['menu.products', ['products.', 'product-shades.', 'categories.', 'brands.']],
  [
    'menu.warehouse',
    ['bins.', 'stock.', 'labels.', 'purchase-orders.', 'transfers.', 'restock.', 'cycle-counts.'],
  ],
  ['staff.vendors', ['vendors.', 'vendor-payments.']],
  ['menu.deliveries', ['deliveries.', 'zones.', 'divisions.']],
  ['menu.parcels', ['parcels.']],
  ['menu.support', ['support.']],
  ['menu.customers', ['customers.']],
  ['menu.marketing', ['vouchers.', 'combos.', 'campaigns.']],
  ['menu.website', ['website.', 'blog.']],
  ['menu.accounts', ['accounting.', 'banks.', 'payment-methods.', 'stores.']],
  ['menu.reports', ['reports.', 'changes.']],
  ['menu.staff', ['users.', 'employees.', 'lists.']],
];

export interface PermissionGroup {
  title: string;
  permissions: string[];
}

/** What the API adds later and no group knows comes at the end, so that nothing is hidden. */
export function grouped(permissions: string[]): PermissionGroup[] {
  const groups = [...GROUPS, ['staff.others', ['']] as (typeof GROUPS)[number]].map(
    ([title, beginnings]) => ({ title, beginnings, permissions: [] as string[] })
  );
  for (const one of permissions)
    groups.find(x => x.beginnings.some(b => one.startsWith(b)))!.permissions.push(one);
  return groups
    .filter(x => x.permissions.length)
    .map(({ title, permissions }) => ({ title, permissions }));
}
