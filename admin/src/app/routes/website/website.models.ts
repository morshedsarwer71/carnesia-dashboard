/** `GET website/places`: what a banner or text in each place may have. */
export interface Place {
  key: string;
  hasName: boolean;
  hasPicture: boolean;
  /** A second picture for computers. The first is then for phones. */
  hasWidePicture: boolean;
  hasLink: boolean;
  hasText: boolean;
  mayMove: boolean;
  target: Target;
  /** Visitors see one at a time. */
  showsOne: boolean;
  shown: number;
  total: number;
}

export type Target = 'None' | 'Campaign' | 'Brand' | 'Bunch' | 'Category';

export interface Entry {
  id: number;
  name: string | null;
  text: string | null;
  link: string | null;
  picture: string | null;
  widePicture: string | null;
  targetId: number | null;
  targetName: string | null;
  isShown: boolean;
}

export interface Choice {
  id: number;
  name: string;
}

export interface Tile {
  id: number;
  name: string;
  link: string | null;
  picture: string | null;
  isShown: boolean;
}

export interface Section {
  id: number;
  name: string;
  layout: string;
  targetId: number | null;
  targetName: string | null;
  isShown: boolean;
  onHome: boolean;
  tiles: Tile[];
}

export const SECTION_KINDS = [
  { key: 'products', permissions: ['website.manage', 'website.home.edit'] },
  { key: 'bunches', permissions: ['website.manage', 'website.home.edit'] },
  { key: 'campaigns', permissions: ['website.manage', 'website.banners.edit'] },
];
