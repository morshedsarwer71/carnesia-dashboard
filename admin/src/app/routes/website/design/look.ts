import { Target } from '../website.models';

/** `SiteLook` of the API: everything a shop decides about its website, apart from products, banners, pages and the blog. */
export interface SiteLook {
  name: string;
  title: string | null;
  description: string | null;
  slogan: string | null;
  founded: string | null;
  logo: string | null;
  icon: string | null;
  phone: string | null;
  phoneHours: string | null;
  whatsApp: string | null;
  email: string | null;
  address: string | null;
  social: SiteLink[];
  outlets: Outlet[];
  brandColor: string;
  saleColor: string;
  accentColor: string;
  textColor: string;
  pageColor: string;
  softColor: string;
  headerColor: string;
  footerColor: string;
  font: string;
  headingFont: string;
  corners: string;
  hasTopBar: boolean;
  menuCategories: number;
  menu: SiteLink[];
  searchHint: string | null;
  footerCategories: boolean;
  footerColumns: LinkGroup[];
  paymentPicture: string | null;
  hasWishlist: boolean;
  hasReviews: boolean;
  hasCombos: boolean;
  hasBlog: boolean;
  blogTitle: string | null;
  hasChat: boolean;
  hasWhatsAppOrder: boolean;
  productNotes: Note[];
  blocks: Block[];
  googleAnalytics: string | null;
  metaPixel: string | null;
}

export interface SiteLink {
  name: string;
  link: string;
}

export interface LinkGroup {
  title: string;
  links: SiteLink[];
}

export interface Note {
  sign: string;
  text: string;
}

export interface Outlet {
  name: string;
  city: string;
  address: string;
  addressBangla: string | null;
  closedOn: string | null;
  map: string | null;
  phone: string | null;
}

export interface BlockItem {
  title: string;
  text: string | null;
  picture: string | null;
}

export interface Block {
  id: string;
  kind: string;
  isShown: boolean;
  title: string | null;
  count: number | null;
  source: Target;
  sourceId: number | null;
  picture: string | null;
  link: string | null;
  text: string | null;
  items: BlockItem[];
}

export interface Design {
  /** The draft, or what visitors see when nothing waits. */
  look: SiteLook;
  hasDraft: boolean;
  publishedAt: string | null;
  publishedBy: string | null;
  address: string | null;
  previewKey: string | null;
}

/** What each part of the home page can have. Those that are `once` fill themselves from another page of the panel. */
export interface BlockKind {
  kind: string;
  once?: true;
  title?: true;
  count?: number;
  /** Where its contents are changed. */
  from?: string;
  has?: 'products' | 'items' | 'picture' | 'text';
}

export const BLOCK_KINDS: BlockKind[] = [
  { kind: 'Strip', once: true, from: '/website/banners/moving' },
  { kind: 'Slides', once: true, from: '/website/banners/slides' },
  { kind: 'Categories', once: true, title: true, from: '/website/banners/top-categories' },
  { kind: 'Campaigns', once: true, count: 3, from: '/marketing/campaigns' },
  { kind: 'BunchSections', once: true, from: '/website/sections' },
  { kind: 'NewProducts', once: true, title: true, count: 10 },
  { kind: 'Combos', once: true, title: true, count: 4, from: '/marketing/combos' },
  { kind: 'OfferBanner', once: true, from: '/website/banners/product-page' },
  { kind: 'Brands', once: true, title: true, count: 12 },
  { kind: 'ProductSections', once: true, from: '/website/sections' },
  { kind: 'Deals', once: true, title: true, count: 10 },
  { kind: 'WideBanner', once: true, from: '/website/banners/wide' },
  { kind: 'Posts', once: true, title: true, count: 3, from: '/website/blog' },
  { kind: 'Products', title: true, count: 10, has: 'products' },
  { kind: 'Promises', title: true, has: 'items' },
  { kind: 'Picture', title: true, has: 'picture' },
  { kind: 'Text', title: true, has: 'text' },
  { kind: 'Questions', title: true, has: 'items' },
];

export const kindOf = (kind: string) => BLOCK_KINDS.find(x => x.kind === kind)!;

export const SIGNS = ['Shield', 'Truck', 'Wallet', 'Return', 'Gift', 'Star', 'Clock', 'Phone'];

export type Colors = Pick<
  SiteLook,
  | 'brandColor'
  | 'saleColor'
  | 'accentColor'
  | 'textColor'
  | 'pageColor'
  | 'softColor'
  | 'headerColor'
  | 'footerColor'
>;

const set = (brandColor: string, softColor: string, more: Partial<Colors> = {}): Colors => ({
  brandColor,
  softColor,
  saleColor: '#c8401f',
  accentColor: '#0579a8',
  textColor: '#232629',
  pageColor: '#ffffff',
  headerColor: '#ffffff',
  footerColor: softColor,
  ...more,
});

/** Colours that go together, to begin with. */
export const COLOR_SETS: { name: string; colors: Colors }[] = [
  { name: 'forest', colors: set('#0f6b5c', '#f4f8f6') },
  { name: 'rose', colors: set('#d6157f', '#faf7fa', { textColor: '#2a2230' }) },
  { name: 'ocean', colors: set('#1456c8', '#f3f6fc', { accentColor: '#0e7f74' }) },
  { name: 'sun', colors: set('#b45309', '#fdf8f0', { saleColor: '#b3261e' }) },
  { name: 'grape', colors: set('#6d3bd1', '#f7f5fc') },
  { name: 'black', colors: set('#1c1c1e', '#f5f5f4', { accentColor: '#8a6d1f' }) },
  {
    name: 'brick',
    colors: set('#b3261e', '#faf6f4', { saleColor: '#0f6b5c', footerColor: '#2b1f1d' }),
  },
  {
    name: 'night',
    colors: set('#f2b84b', '#1d2430', {
      saleColor: '#ff8a65',
      accentColor: '#6ec6e8',
      textColor: '#eef1f5',
      pageColor: '#131821',
      headerColor: '#131821',
      footerColor: '#0c1017',
    }),
  },
];

const light = (color: string) => {
  const part = [1, 3, 5].map(at => {
    const value = parseInt(color.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * part[0] + 0.7152 * part[1] + 0.0722 * part[2];
};

/** How well one colour can be read on the other, from 1 to 21, as WCAG counts it. */
export const contrast = (one: string, other: string) => {
  const [a, b] = [light(one), light(other)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

/** Black or white, whichever can be read better on the colour. The website chooses the same way. */
export const on = (color: string) =>
  contrast('#ffffff', color) >= Math.min(4.5, contrast('#111111', color)) ? '#ffffff' : '#111111';

/** Colours that are hard to tell apart, as keys of the language files. */
export function hardToRead(look: Colors): string[] {
  const wrong: string[] = [];
  if (
    Math.min(contrast(look.textColor, look.pageColor), contrast(look.textColor, look.softColor)) <
    4.5
  )
    wrong.push('design.weak_text');
  if (contrast(look.brandColor, look.pageColor) < 3) wrong.push('design.weak_brand');
  return wrong;
}

/** What the API would refuse, as a key of the language files, or nothing. */
export function missingIn(look: SiteLook): string {
  const links = [look.menu, look.social, ...look.footerColumns.map(x => x.links)].flat();
  if (!look.name.trim()) return 'design.needs_name';
  if (links.some(x => !x.name.trim() || !x.link.trim())) return 'design.needs_links';
  if (look.footerColumns.some(x => !x.title.trim())) return 'design.needs_titles';
  if (look.productNotes.some(x => !x.text.trim())) return 'design.needs_notes';
  for (const block of look.blocks) {
    const { has } = kindOf(block.kind);
    if (has === 'products' && !block.sourceId) return 'design.needs_source';
    if (has === 'picture' && !block.picture) return 'design.needs_picture';
    if (has === 'items' && block.items.some(x => !x.title.trim())) return 'design.needs_items';
  }
  return '';
}

/** The API takes an empty field as null only: an empty phone number would not fit its pattern. */
export function withoutEmpty<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutEmpty) as T;
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, x]) => [key, withoutEmpty(x)])) as T;
  return typeof value === 'string' && !value.trim() ? (null as T) : value;
}

export const moved = <T>(list: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= list.length) return list;
  const rest = list.filter((_, i) => i !== from);
  return [...rest.slice(0, to), list[from], ...rest.slice(to)];
};

/** Where a page of text stands on the website. */
export const addressOfPage = (page: { slug: string; isPolicy: boolean }) =>
  page.isPolicy
    ? `/policies#${page.slug}`
    : page.slug === 'about-us'
      ? '/about-us'
      : `/pages/${page.slug}`;

/** Pages that every website has. */
export const FIXED_PAGES = [
  '/new-arrivals',
  '/offers',
  '/brands',
  '/categories',
  '/bogo-combo',
  '/blog',
  '/stores',
  '/contact-us',
  '/policies',
];
