import { Place, placeFits } from './place-input';

/** What the API knows as `StoreType`. */
export const STORE_TYPES = ['Showroom', 'DarkStore'] as const;
export type StoreType = (typeof STORE_TYPES)[number];

/** Where a store is, when it is open and what kind it is. Times are "09:00:00", or null. */
export interface StoreDetails extends Place {
  type: StoreType | null;
  opensAt: string | null;
  closesAt: string | null;
}

/** As a form holds them: times are "09:00" or empty. */
export interface StoreDetailsForm {
  type: StoreType | null;
  opensAt: string;
  closesAt: string;
  place: Place;
}

export const formOf = (store: StoreDetails | null): StoreDetailsForm => ({
  type: store?.type ?? null,
  opensAt: store?.opensAt?.slice(0, 5) ?? '',
  closesAt: store?.closesAt?.slice(0, 5) ?? '',
  place: { latitude: store?.latitude ?? null, longitude: store?.longitude ?? null },
});

const time = (text: string) => (text ? `${text.slice(0, 5)}:00` : null);

export const detailsOf = ({ type, opensAt, closesAt, place }: StoreDetailsForm): StoreDetails => ({
  type,
  opensAt: time(opensAt),
  closesAt: time(closesAt),
  ...place,
});

/** A key of the language files, or null when all fits. */
export const wrongDetails = ({ opensAt, closesAt, place }: StoreDetailsForm) =>
  !placeFits(place) ? 'store.place_half' : !opensAt !== !closesAt ? 'store.hours_half' : null;
