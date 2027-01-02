import { DatePipe } from '@angular/common';
import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { STORE_TYPES, detailsOf, formOf, wrongDetails } from '@shared/store-details';
import { firstValueFrom } from 'rxjs';
import { AccountsApi, Store } from './accounts.api';

/** The stores of the merchant, and which of them put VAT on their bills. */
@Component({
  selector: 'app-store-list',
  imports: [
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    TranslatePipe,
    LoadProblem,
  ],
  template: `
    @if (mayEdit) {
      <div class="toolbar">
        <span class="fill"></span>
        <button matButton="filled" type="button" (click)="edit(null)">
          <mat-icon svgIcon="add" />
          {{ 'store.add' | translate }}
        </button>
      </div>
    }
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="stores.reload()" />
    } @else {
      <div class="stores">
        @for (store of stores.value(); track store.id) {
          <section class="card">
            <div class="top">
              <h2>{{ store.name }}</h2>
              @if (mayEdit) {
                <button matButton type="button" (click)="edit(store)">
                  {{ 'courier.change' | translate }}
                </button>
              }
            </div>
            @if (store.isCentral) {
              <p class="muted">{{ 'store.central' | translate }}</p>
            }
            <p>
              {{ store.address }}
              <br />
              <a [href]="'tel:' + store.phone">{{ store.phone }}</a>
            </p>
            @if (store.type || store.opensAt) {
              <p>
                @if (store.type) {
                  {{ 'store.type_' + store.type | translate }}
                }
                @if (store.opensAt) {
                  <span class="muted">
                    {{ 'store.hours' | translate }}: {{ clock(store.opensAt) }} –
                    {{ clock(store.closesAt) }}
                  </span>
                }
              </p>
            }
            @if (store.latitude !== null) {
              <a
                target="_blank"
                rel="noopener"
                [href]="'https://www.google.com/maps?q=' + store.latitude + ',' + store.longitude"
              >
                {{ 'store.on_map' | translate }}
              </a>
            }
            @if (store.vatNumber) {
              <p class="muted">{{ 'store.vat_number' | translate }}: {{ store.vatNumber }}</p>
            }
            <mat-slide-toggle
              #vat
              [checked]="store.chargesVat"
              [disabled]="!mayVat"
              (change)="chargeVat(store, $event.checked, vat)"
            >
              {{ 'store.vat' | translate }}
            </mat-slide-toggle>
          </section>
        } @empty {
          <p class="muted" role="status">{{ 'loading' | translate }}</p>
        }
      </div>
    }
    @if (mayVat && changes.hasValue() && changes.value().length) {
      <section class="card">
        <h2>{{ 'store.vat_changes' | translate }}</h2>
        <div>
          @for (change of changes.value(); track $index) {
            <div class="piece">
              <span>
                {{ change.storeName }}:
                {{ (change.isOn ? 'store.vat_on' : 'store.vat_off') | translate }}
              </span>
              <span class="muted">
                {{ change.changedBy }}, {{ change.changedAt | date: 'dd/MM/yyyy, h:mm a' }}
              </span>
            </div>
          }
        </div>
      </section>
    }
  `,
  styleUrl: '../../shared/details.scss',
  styles: `
    .stores {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
      gap: var(--gap);
    }

    .card {
      align-content: start;
    }

    a {
      color: inherit;
    }
  `,
})
export class StoreList {
  private readonly api = inject(AccountsApi);
  private readonly auth = inject(AuthService);
  private readonly records = inject(Records);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  protected readonly mayEdit = this.auth.can('stores.edit');
  protected readonly mayVat = this.auth.can('stores.vat.manage');
  protected readonly stores = resource({ loader: () => this.api.stores() });
  protected readonly problem = problemOfResource(this.stores);
  protected readonly changes = resource({
    params: () => (this.mayVat ? {} : undefined),
    loader: () => this.api.vatChanges(),
  });

  protected clock = (time: string | null) => {
    const [hour, minute] = (time ?? '').split(':');
    return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? 'AM' : 'PM'}`;
  };

  protected async edit(store: Store | null) {
    const saved = await this.records.edit({
      title: store ? 'store.edit' : 'store.add',
      fields: [
        { key: 'name', label: 'store.name', required: true, maxLength: 100 },
        { key: 'initial', label: 'vendor.initial', maxLength: 10 },
        { key: 'phone', label: 'order.phone', required: true, maxLength: 20 },
        { key: 'vatNumber', label: 'store.vat_number', maxLength: 50 },
        {
          key: 'type',
          label: 'store.type',
          kind: 'choice',
          choices: [
            { value: null, label: 'store.type_none' },
            ...STORE_TYPES.map(x => ({ value: x, label: 'store.type_' + x })),
          ],
        },
        { key: 'opensAt', label: 'store.opens_at', kind: 'time' },
        { key: 'closesAt', label: 'store.closes_at', kind: 'time' },
        { key: 'address', label: 'store.address', kind: 'long', required: true, maxLength: 300 },
        { key: 'place', label: 'store.place', kind: 'place' },
      ],
      value: {
        name: store?.name ?? '',
        initial: store?.initial ?? '',
        phone: store?.phone ?? '',
        vatNumber: store?.vatNumber ?? '',
        address: store?.address ?? '',
        ...formOf(store),
      },
      check: wrongDetails,
      save: x => this.api.saveStore(store?.id ?? null, { ...x, ...detailsOf(x) }),
    });
    if (!saved) return;
    this.messages.done('courier.saved');
    this.stores.reload();
  }

  protected async chargeVat(store: Store, on: boolean, toggle: { checked: boolean }) {
    const sure = await firstValueFrom(
      this.confirm.ask({
        text: on ? 'store.ask_on' : 'store.ask_off',
        params: { name: store.name },
        yes: on ? 'store.turn_on' : 'store.turn_off',
      })
    );
    try {
      if (!sure) throw new Error('not wanted');
      await this.api.chargeVat(store.id, on);
      this.messages.done('courier.saved');
    } catch {
      // Not wanted, or the interceptor has shown and logged the error.
      toggle.checked = store.chargesVat;
    }
    this.stores.reload();
    this.changes.reload();
  }
}
