import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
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
import { ParcelsApi } from './parcels.api';

const COURIER = 'pathao';

/** The merchant's own account at Pathao: the login, where parcels are fetched, and the address for news. */
@Component({
  selector: 'app-courier-account',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
  ],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (!data.hasValue()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else {
      @let courier = state();
      <section class="card">
        <div class="head">
          <h2>Pathao</h2>
          <span
            class="pill"
            [style.--k]="courier?.connected && !courier?.loggedOut ? 'var(--c4)' : 'var(--c3)'"
          >
            {{
              (courier?.loggedOut
                ? 'parcel.logged_out'
                : courier?.connected
                  ? 'parcel.connected'
                  : 'parcel.not_connected'
              ) | translate
            }}
          </span>
        </div>
        <p class="muted">{{ 'parcel.about_connect' | translate }}</p>
        <div class="buttons">
          <button matButton="filled" type="button" (click)="connect()">
            {{ (courier?.connected ? 'parcel.connect_again' : 'parcel.connect') | translate }}
          </button>
          @if (courier?.connected) {
            <button matButton type="button" (click)="disconnect()">
              {{ 'parcel.disconnect' | translate }}
            </button>
          }
        </div>
      </section>

      @if (courier?.connected) {
        <section class="card">
          <h2>{{ 'parcel.pickup' | translate }}</h2>
          <p class="muted">{{ 'parcel.about_pickup' | translate }}</p>
          @if (storesProblem()) {
            <app-load-problem [text]="storesProblem()" (again)="theirs.reload()" />
          } @else {
            @for (store of ours.all(); track store.id) {
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ store.name }}</mat-label>
                <mat-select
                  [value]="places().get(store.id) ?? ''"
                  (valueChange)="place(store.id, $event)"
                >
                  <mat-option value="">{{ 'parcel.no_pickup' | translate }}</mat-option>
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
          <p class="muted">{{ 'parcel.about_news' | translate }}</p>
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
            @if (courier?.hookPath; as path) {
              <p>
                <code>{{ base + path }}</code>
              </p>
            }
            <div>
              <button matButton="outlined" type="button" [disabled]="busy()" (click)="newHook()">
                {{ (courier?.hookPath ? 'parcel.news_again' : 'parcel.news_make') | translate }}
              </button>
            </div>
          }
        </section>
      }
    }
  `,
  styles: `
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
export class CourierAccount {
  private readonly api = inject(ParcelsApi);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly records = inject(Records);
  protected readonly ours = inject(MyStoresService);
  /** Where the courier reaches the API. */
  protected readonly base = inject(APP_CONFIG).apiUrl || location.origin;

  protected readonly data = resource({ loader: () => this.api.couriers() });
  protected readonly problem = problemOfResource(this.data);
  protected readonly state = computed(() =>
    this.data.hasValue() ? this.data.value().find(x => x.key === COURIER) : undefined
  );
  protected readonly theirs = resource({
    params: () => (this.state()?.connected && !this.state()?.loggedOut ? COURIER : undefined),
    loader: ({ params }) => this.api.courierStores(params),
  });
  protected readonly storesProblem = problemOfResource(this.theirs);
  protected readonly places = linkedSignal<ReadonlyMap<number, string>>(
    () => new Map(this.state()?.stores.map(x => [x.storeId, x.courierStoreId]))
  );
  protected readonly weight = linkedSignal(() => this.state()?.defaultWeight ?? 0.5);
  protected readonly busy = signal(false);
  protected readonly hook = signal<{ address: string; secret: string } | null>(null);

  protected place(store: number, theirs: string) {
    const now = new Map(this.places());
    if (theirs) now.set(store, theirs);
    else now.delete(store);
    this.places.set(now);
  }

  protected async connect() {
    const saved = await this.records.edit({
      title: 'parcel.connect',
      fields: [
        {
          key: 'token',
          label: 'parcel.token',
          hint: 'parcel.token_hint',
          kind: 'long',
          required: true,
          maxLength: 4000,
        },
      ],
      value: { token: '' },
      save: x => this.api.connect(COURIER, x.token),
    });
    if (saved) this.data.reload();
  }

  protected async disconnect() {
    const ask = { text: 'parcel.ask_disconnect', yes: 'parcel.disconnect' };
    if (await firstValueFrom(this.confirm.ask(ask)))
      await this.work(() => this.api.disconnect(COURIER));
  }

  protected save = () =>
    this.work(async () => {
      await this.api.changeCourier(COURIER, {
        defaultWeight: this.weight(),
        stores: [...this.places()].map(([storeId, courierStoreId]) => ({
          storeId,
          courierStoreId,
        })),
      });
      this.messages.done('parcel.saved');
    });

  protected async newHook() {
    const ask = { text: 'parcel.ask_news_again', yes: 'parcel.news_again' };
    if (this.state()?.hookPath && !(await firstValueFrom(this.confirm.ask(ask)))) return;
    await this.work(async () => {
      const { path, secret } = await this.api.newHook(COURIER);
      this.hook.set({ address: this.base + path, secret });
    });
  }

  private async work(what: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await what();
      this.data.reload();
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
  }
}
