import { Service, computed, inject, resource, signal } from '@angular/core';
import { ParcelsApi } from './parcels.api';

const LAST = 'last-courier';

/** The couriers as people write them. A new one of the API shows its key until it stands here. */
const NAMES: Record<string, string> = {
  pathao: 'Pathao',
  steadfast: 'Steadfast',
  carrybee: 'Carrybee',
};
export const COURIERS = Object.keys(NAMES);
export const courierName = (key: string | null) => (key ? (NAMES[key] ?? key) : '');

/** The one that was used last if it still can be, then the first that can. */
export const usualCourier = (ready: readonly { key: string }[], last: string | null) =>
  (ready.find(x => x.key === last) ?? ready.at(0))?.key ?? null;

/** Which courier gets the next parcel. This browser keeps what was chosen last. */
@Service()
export class CourierChoice {
  private readonly api = inject(ParcelsApi);
  private readonly last = signal(localStorage.getItem(LAST));
  private readonly all = resource({ loader: () => this.api.choices() });

  /** Those that the shop has connected. */
  readonly ready = computed(() =>
    this.all.hasValue() ? this.all.value().filter(x => x.ready) : []
  );
  readonly isKnown = computed(() => this.all.hasValue());
  readonly key = computed(() => usualCourier(this.ready(), this.last()));
  readonly name = computed(() => courierName(this.key()));

  choose(key: string) {
    this.last.set(key);
    localStorage.setItem(LAST, key);
  }

  /** After a courier was connected or disconnected. */
  reload = () => this.all.reload();
}
