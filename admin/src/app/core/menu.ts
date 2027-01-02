import { Service, computed, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { IconName } from './icons';

export interface MenuItem {
  route: string;
  /** Key under `menu` in the language files. */
  name: string;
  icon: IconName;
  /** Shown to those who hold one of these. Empty: to everyone. */
  permissions: string[];
  /** Shown as well to those who hold all of these. */
  orAll?: string[];
  /** For who runs the system alone. */
  masterOnly?: true;
  /** One of the four places at the bottom of a phone. */
  onPhoneBar?: true;
}

const MENU: MenuItem[] = [
  { route: '/home', name: 'dashboard', icon: 'dashboard', permissions: [] },
  {
    route: '/pos',
    name: 'pos',
    icon: 'point_of_sale',
    permissions: ['pos.sell', 'pos.orders.view'],
    onPhoneBar: true,
  },
  {
    route: '/orders',
    name: 'orders',
    icon: 'receipt_long',
    permissions: ['orders.view'],
    onPhoneBar: true,
  },
  {
    route: '/products',
    name: 'products',
    icon: 'inventory_2',
    permissions: ['products.manage', 'categories.manage', 'brands.edit', 'products.price.approve'],
    onPhoneBar: true,
  },
  {
    route: '/warehouse',
    name: 'warehouse',
    icon: 'warehouse',
    permissions: [
      'bins.lookup',
      'purchase-orders.view',
      'transfers.view',
      'stock.scan',
      'cycle-counts.scan',
      'vendors.list',
    ],
    onPhoneBar: true,
  },
  {
    route: '/deliveries',
    name: 'deliveries',
    icon: 'local_shipping',
    permissions: ['orders.dispatch', 'deliveries.own'],
  },
  {
    route: '/parcels',
    name: 'parcels',
    icon: 'send',
    permissions: ['parcels.view', 'parcels.money'],
  },
  {
    route: '/support',
    name: 'support',
    icon: 'chat',
    permissions: ['support.answer', 'support.manage'],
  },
  {
    route: '/marketing',
    name: 'marketing',
    icon: 'campaign',
    permissions: ['vouchers.manage', 'combos.manage', 'campaigns.manage'],
  },
  {
    route: '/website',
    name: 'website',
    icon: 'web',
    permissions: ['website.manage', 'website.home.edit', 'website.banners.edit', 'blog.manage'],
  },
  {
    route: '/customers',
    name: 'customers',
    icon: 'people',
    permissions: ['customers.view'],
  },
  {
    route: '/accounts',
    name: 'accounts',
    icon: 'account_balance',
    permissions: ['accounting.receive', 'banks.manage', 'stores.edit', 'stores.vat.manage'],
    // Every member of the staff may see vendor payments at the start, and not everyone needs this.
    orAll: ['vendors.list', 'vendor-payments.view'],
  },
  {
    route: '/reports',
    name: 'reports',
    icon: 'bar_chart',
    permissions: ['reports.revenue', 'reports.stock'],
  },
  {
    route: '/staff',
    name: 'staff',
    icon: 'badge',
    permissions: ['users.manage'],
  },
  {
    route: '/master',
    name: 'master',
    icon: 'storefront',
    permissions: [],
    masterOnly: true,
  },
];

/** The modules that the user who is logged in may open. */
@Service()
export class MenuService {
  private readonly auth = inject(AuthService);

  readonly items = computed(() =>
    MENU.filter(
      x =>
        (this.auth.can(...x.permissions) || x.orAll?.every(y => this.auth.can(y))) &&
        (!x.masterOnly || this.auth.isMaster())
    )
  );
  /** Those who hold none of the four see what they have. */
  readonly phoneBar = computed(() => {
    const usual = this.items().filter(x => x.onPhoneBar);
    return usual.length ? usual : this.items().slice(0, 4);
  });
}
