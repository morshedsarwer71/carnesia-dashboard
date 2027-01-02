import { Component, inject, input, linkedSignal, output, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { APP_CONFIG } from '@core/config';
import { MessageService } from '@core/message.service';
import { MyStoresService } from '@core/my-stores';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { firstValueFrom } from 'rxjs';
import { CourierChoice } from './couriers';
import { ParcelsApi } from './parcels.api';
import { CourierKey, CourierState } from './parcels.models';

/** Where a courier's panel has another word for a key. */
const LABELS: Record<string, string> = {
  'steadfast.clientId': 'parcel.key_api',
  'steadfast.secret': 'parcel.key_api_secret',
};

/** The merchant's own account at one courier: the login, where parcels are fetched, and the address for news. */
@Component({
  selector: 'app-courier-card',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
  ],
  template: `
    <section class="card">
      <div class="head">
        <h2>{{ courier().name }}</h2>
        <span
          class="pill"
          [style.--k]="courier().connected && !courier().loggedOut ? 'var(--c4)' : 'var(--c3)'"
        >
          {{
            (courier().loggedOut
              ? 'parcel.logged_out'
              : courier().connected
                ? 'parcel.connected'
                : 'parcel.not_connected'
            ) | translate
          }}
        </span>
      </div>
      <p class="muted">{{ 'parcel.about_connect' | translate: names() }}</p>
      <div class="buttons">
        <button matButton="filled" type="button" (click)="connect()">
          {{
            (courier().connected ? 'parcel.connect_again' : 'parcel.connect') | translate: names()
          }}
        </button>
        @if (courier().connected) {
          <button matButton type="button" (click)="disconnect()">
            {{ 'parcel.disconnect' | translate }}
          </button>
        }
      </div>
    </section>

    @if (courier().connected) {
      <section class="card">
        @if (courier().hasStores) {
          <h2>{{ 'parcel.pickup' | translate }}</h2>
          <p class="muted">{{ 'parcel.about_pickup' | translate: names() }}</p>
        }
        @if (storesProblem()) {
          <app-load-problem [text]="storesProblem()" (again)="theirs.reload()" />
        } @else {
          @for (store of courier().hasStores ? ours.all() : []; track store.id) {
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ store.name }}</mat-label>
              <mat-select
                [value]="places().get(store.id) ?? ''"
                (valueChange)="place(store.id, $event)"
              >
                <mat-option value="">{{ 'parcel.no_pickup' | translate: names() }}</mat-option>
                @for (one of theirs.hasValue() ? theirs.value() : []; track one.id) {
                  <mat-option [value]="one.id">{{ one.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          }
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ 'parcel.usual_weight' | translate }}</mat-label>
            <input
              #box
              matInput
              type="number"
              min="0.5"
              max="10"
              step="0.1"
              [value]="weight()"
              (input)="weight.set(box.valueAsNumber)"
            />
          </mat-form-field>
          <div>
            <button
              matButton="filled"
              type="button"
              [disabled]="busy() || !(weight() >= 0.5 && weight() <= 10)"
              (click)="save()"
            >
              {{ (busy() ? 'form.saving' : 'form.save') | translate }}
            </button>
          </div>
        }
      </section>

      <section class="card">
        <h2>{{ 'parcel.news' | translate }}</h2>
        <p class="muted">{{ 'parcel.about_news' | translate: names() }}</p>
        @if (hook(); as made) {
          <dl>
            <dt>{{ 'parcel.news_address' | translate }}</dt>
            <dd>
              <code>{{ made.address }}</code>
            </dd>
            <dt>{{ 'parcel.news_secret' | translate }}</dt>
            <dd>
              <code>{{ made.secret }}</code>
            </dd>
          </dl>
          <p class="wrong">{{ 'parcel.secret_once' | translate }}</p>
        } @else {
          @if (courier().hookPath; as path) {
            <p>
              <code>{{ base + path }}</code>
            </p>
          }
          <div>
            <button matButton="outlined" type="button" [disabled]="busy()" (click)="newHook(null)">
              {{ (courier().hookPath ? 'parcel.news_again' : 'parcel.news_make') | translate }}
            </button>
            <button matButton type="button" [disabled]="busy()" (click)="theirSecret()">
              {{ 'parcel.their_secret' | translate }}
            </button>
          </div>
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }

    section {
      display: grid;
      gap: 12px;
      max-width: 640px;
    }

    .head,
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      align-items: center;
    }

    h2,
    p,
    dl,
    dd {
      margin: 0;
    }

    code {
      overflow-wrap: anywhere;
      user-select: all;
    }

    .wrong {
      color: var(--c3);
    }
  `,
})
export class CourierCard {
  readonly courier = input.required<CourierState>();
  /** Something was saved, so the state is old. */
  readonly changed = output();

  private readonly api = inject(ParcelsApi);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly records = inject(Records);
  protected readonly ours = inject(MyStoresService);
  /** Where the courier reaches the API. */
  protected readonly base = inject(APP_CONFIG).apiUrl || location.origin;

  protected names = () => ({ courier: this.courier().name });
  protected readonly theirs = resource({
    params: () => {
      const { key, hasStores, connected, loggedOut } = this.courier();
      return hasStores && connected && !loggedOut ? key : undefined;
    },
    loader: ({ params }) => this.api.courierStores(params),
  });
  protected readonly storesProblem = problemOfResource(this.theirs);
  protected readonly places = linkedSignal<ReadonlyMap<number, string>>(
    () => new Map(this.courier().stores.map(x => [x.storeId, x.courierStoreId]))
  );
  protected readonly weight = linkedSignal(() => this.courier().defaultWeight);
  protected readonly busy = signal(false);
  protected readonly hook = signal<{ address: string; secret: string } | null>(null);

  protected place(store: number, theirs: string) {
    const now = new Map(this.places());
    if (theirs) now.set(store, theirs);
    else now.delete(store);
    this.places.set(now);
  }

  protected async connect() {
    const { key, needs } = this.courier();
    const saved = await this.records.edit<Partial<Record<CourierKey, string>>>({
      title: 'parcel.connect',
      params: this.names(),
      fields: needs.map(x => ({
        key: x,
        label: LABELS[key + '.' + x] ?? 'parcel.key_' + x,
        hint: x === needs[0] ? 'parcel.token_hint' : undefined,
        kind: x === 'refreshToken' ? 'long' : 'text',
        required: true,
        maxLength: x === 'refreshToken' ? 4000 : 200,
      })),
      value: Object.fromEntries(needs.map(x => [x, ''])),
      save: x => this.api.connect(key, x),
    });
    if (saved) this.changed.emit();
  }

  protected async disconnect() {
    const ask = { text: 'parcel.ask_disconnect', yes: 'parcel.disconnect' };
    if (await firstValueFrom(this.confirm.ask(ask)))
      await this.work(() => this.api.disconnect(this.courier().key));
  }

  protected save = () =>
    this.work(async () => {
      await this.api.changeCourier(this.courier().key, {
        defaultWeight: this.weight(),
        stores: [...this.places()].map(([storeId, courierStoreId]) => ({
          storeId,
          courierStoreId,
        })),
      });
      this.messages.done('parcel.saved');
    });

  /** The secret that the courier's panel shows, where it cannot be chosen there. */
  protected theirSecret = () =>
    this.records.edit({
      title: 'parcel.their_secret',
      fields: [
        {
          key: 'secret',
          label: 'parcel.news_secret',
          hint: 'parcel.their_secret_hint',
          required: true,
          maxLength: 200,
        },
      ],
      value: { secret: '' },
      check: x => (x.secret.length < 8 ? 'parcel.short_secret' : null),
      save: x => this.newHook(x.secret),
    });

  protected async newHook(given: string | null) {
    const ask = { text: 'parcel.ask_news_again', yes: 'parcel.news_again' };
    if (this.courier().hookPath && !(await firstValueFrom(this.confirm.ask(ask)))) return;
    await this.work(async () => {
      const { path, secret } = await this.api.newHook(this.courier().key, given);
      this.hook.set({ address: this.base + path, secret });
    });
  }

  private async work(what: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await what();
      this.changed.emit();
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
  }
}

/** The merchant's own accounts at the courier companies. */
@Component({
  selector: 'app-courier-account',
  imports: [TranslatePipe, LoadProblem, CourierCard],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (!data.hasValue()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else {
      @for (courier of data.value(); track courier.key) {
        <app-courier-card [courier]="courier" (changed)="reload()" />
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 24px;
    }
  `,
})
export class CourierAccount {
  private readonly api = inject(ParcelsApi);
  private readonly choice = inject(CourierChoice);
  protected readonly data = resource({ loader: () => this.api.couriers() });
  protected readonly problem = problemOfResource(this.data);

  protected reload() {
    this.data.reload();
    this.choice.reload();
  }
}
