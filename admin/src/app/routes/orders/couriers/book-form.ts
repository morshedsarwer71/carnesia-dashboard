import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CourierChoice } from '../../parcels/couriers';
import { ParcelsApi } from '../../parcels/parcels.api';
import { Booked } from '../../parcels/parcels.models';
import { OrderLine } from '../orders.models';

interface Outcome {
  parcel: number | null;
  result: Booked['result'];
  text: string;
}

/** Books packed orders at a courier company, one after the other. They need no photo, because everything stands in the order. */
@Component({
  selector: 'app-book-form',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatSelectModule,
    RouterLink,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ 'courier.book' | translate }}</h2>
    <mat-dialog-content>
      @if (couriers.isKnown() && !couriers.key()) {
        <p>{{ 'parcel.none_connected' | translate }}</p>
      } @else {
        <p class="muted">{{ 'courier.about_book' | translate }}</p>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'courier.one' | translate }}</mat-label>
          <mat-select
            [value]="couriers.key()"
            [disabled]="busy()"
            (valueChange)="couriers.choose($event)"
          >
            @for (one of couriers.ready(); track one.key) {
              <mat-option [value]="one.key">{{ one.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      }
      <ul>
        @for (order of orders; track order.code) {
          @let is = done().get(order.code);
          <li>
            <span>{{ order.code }} · {{ order.customerName }}</span>
            @if (is) {
              <span [class.good]="isThere(is)" [class.bad]="!isThere(is)" role="status">
                {{ is.text }}
              </span>
              @if (is.result === 'twice') {
                <button
                  matButton="outlined"
                  type="button"
                  [disabled]="busy()"
                  (click)="again(order.code)"
                >
                  {{ 'parcel.send_anyway' | translate }}
                </button>
              } @else if (!isThere(is) && is.parcel) {
                <a matButton [routerLink]="['/parcels/list', is.parcel]" mat-dialog-close>
                  {{ 'courier.correct' | translate }}
                </a>
              }
            }
          </li>
        }
      </ul>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" [disabled]="busy()" (click)="self.close()">
        {{ 'close' | translate }}
      </button>
      @if (labels(); as ids) {
        <a
          matButton="outlined"
          routerLink="/print/parcels"
          [queryParams]="{ ids }"
          (click)="self.close()"
        >
          {{ 'parcel.labels' | translate }}
        </a>
      }
      @if (couriers.key() && open().length) {
        <button matButton="filled" type="button" [disabled]="busy()" (click)="book()">
          {{
            (busy() ? 'parcel.working' : 'courier.book_count') | translate: { count: open().length }
          }}
        </button>
      }
    </mat-dialog-actions>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }

    ul {
      display: grid;
      gap: 10px;
      padding: 0;
      margin: 16px 0 0;
      list-style: none;
    }

    li {
      display: grid;
      gap: 2px;
      justify-items: start;
    }

    .muted {
      margin: 0 0 16px;
    }

    .good {
      color: var(--c4);
    }

    .bad {
      color: var(--c3);
    }
  `,
})
export class BookForm {
  private readonly api = inject(ParcelsApi);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);
  protected readonly couriers = inject(CourierChoice);
  protected readonly self = inject<MatDialogRef<BookForm>>(MatDialogRef);
  protected readonly orders = inject<Pick<OrderLine, 'code' | 'customerName'>[]>(MAT_DIALOG_DATA);

  protected readonly busy = signal(false);
  protected readonly done = signal<ReadonlyMap<string, Outcome>>(new Map());
  protected isThere = (x: Outcome) => x.result === 'booked' || x.result === 'incomplete';
  /** Those that can be sent. One whose answer was lost must not go out again by itself. */
  protected readonly open = computed(() =>
    this.orders.filter(x => ['refused', undefined].includes(this.done().get(x.code)?.result))
  );
  protected readonly labels = computed(() =>
    [...this.done().values()]
      .filter(this.isThere)
      .map(x => x.parcel)
      .join(',')
  );

  protected book = () => this.work(() => this.each(this.open().map(x => x.code)));
  protected again = (code: string) => this.work(() => this.one(code, true));

  private async each(codes: string[]) {
    for (const code of codes) await this.one(code, false);
  }

  private async one(code: string, evenIfTwice: boolean) {
    let outcome: Outcome;
    try {
      const x = await this.api.bookOrder(code, this.couriers.key()!, evenIfTwice);
      const words = {
        booked: () => x.consignmentId,
        incomplete: () => `${x.consignmentId}: ${x.message}`,
        refused: () => x.message,
        unknown: () => this.translate.instant('courier.no_answer'),
        twice: () =>
          this.translate.instant('courier.twice', { number: x.twins[0]?.consignmentId ?? '—' }),
      };
      outcome = { parcel: x.id, result: x.result, text: words[x.result]() ?? '' };
    } catch (err) {
      outcome = { parcel: null, result: 'refused', text: this.messages.textOf(err) };
    }
    this.done.update(x => new Map(x).set(code, outcome));
  }

  private async work(what: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    await what();
    this.busy.set(false);
  }
}
