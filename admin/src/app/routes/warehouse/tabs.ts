export const TABS = [
  { path: 'stock', name: 'stock.title', permission: 'bins.lookup' },
  { path: 'bins', name: 'bin.title', permission: 'bins.lookup' },
  { path: 'purchases', name: 'purchase.title', permission: 'purchase-orders.view' },
  { path: 'transfers', name: 'transfer.title', permission: 'transfers.view' },
  { path: 'pieces', name: 'piece.title', permission: 'stock.scan' },
  { path: 'counts', name: 'count.title', permission: 'cycle-counts.scan' },
  {
    path: 'vendor-returns',
    name: 'vendor_return.title',
    permission: 'purchase-orders.view',
  },
  { path: 'vendors', name: 'vendor.title', permission: 'vendors.list' },
];
