import { grouped } from './permission-groups';

describe('grouped', () => {
  it('keeps every permission once, the unknown ones too', () => {
    const all = ['orders.view', 'vendors.list', 'vendor-payments.view', 'robots.drive'];
    expect(grouped(all)).toEqual([
      { title: 'menu.orders', permissions: ['orders.view'] },
      { title: 'staff.vendors', permissions: ['vendors.list', 'vendor-payments.view'] },
      { title: 'staff.others', permissions: ['robots.drive'] },
    ]);
  });
});
