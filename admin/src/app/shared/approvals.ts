import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, computed, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { AuthService } from '@core/auth.service';
import { firstValueFrom } from 'rxjs';

/** The steps that a merchant may leave without an approval, in the order of the work. */
export const STEPS = [
  'products',
  'prices',
  'purchases',
  'deliveries',
  'transfers',
  'orders',
  'returns',
] as const;
export type ApprovalStep = (typeof STEPS)[number];
/** True: happens by itself. */
export type AutomaticSteps = Record<ApprovalStep, boolean>;

/** The shelf of a store where goods go that nobody puts away by hand. */
export interface ArrivalShelf {
  storeId: number;
  storeName: string;
  binId: number | null;
  binName: string | null;
  isChosen: boolean;
}

const API = '/api/v1/admin';
const SETTINGS = `${API}/approval-settings`;

/** What happens without an approval in this shop. The API decides; the pages only say it. */
@Service()
export class Approvals {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private readonly data = httpResource<AutomaticSteps>(() =>
    this.auth.user()
      ? { url: SETTINGS, context: new HttpContext().set(SHOWS_OWN_ERROR, true) }
      : undefined
  );
  /** Empty until it is read, so that the pages speak of an approval at first. */
  readonly automatic = computed<Partial<AutomaticSteps>>(() =>
    this.data.hasValue() ? this.data.value() : {}
  );

  read = () => firstValueFrom(this.http.get<AutomaticSteps>(SETTINGS));
  async save(steps: AutomaticSteps) {
    this.data.set(await firstValueFrom(this.http.put<AutomaticSteps>(SETTINGS, steps)));
  }

  shelves = () => firstValueFrom(this.http.get<ArrivalShelf[]>(`${API}/arrival-shelves`));
  chooseShelf = (storeId: number, binId: number) =>
    firstValueFrom(
      this.http.put(`${API}/arrival-shelves/${storeId}/${binId}`, null, { responseType: 'text' })
    );
}
