import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { TakaPipe } from '@shared/taka.pipe';
import { BinSelect } from '../bin-select';
import { WarehouseApi } from '../warehouse.api';
import { ExpiryDate } from './expiry-date';
import { Goods } from '../warehouse.models';

/** Goods that share one label: where they lie, and how many go to which shelf. */
@Component({
  selector: 'app-goods-desk',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    TranslatePipe,
    BinSelect,
    ExpiryDate,
    PictureUrlPipe,
    TakaPipe,
  ],
  template: `
    @let about = goods();
    <div class="about">
      @if (about.imageUrl) {
        <img alt="" [src]="about.imageUrl | pictureUrl" />
      }
      <div>
        <h2>{{ about.productName }}</h2>
        <span class="muted">{{ about.sku }} · {{ about.mrp | taka }}</span>
      </div>
    </div>
    <dl>
      <div>
        <dt>{{ 'labels.kind_' + about.scanBy | translate }}</dt>
        <dd>{{ about.code }}</dd>
      </div>
      @if (about.lotNumber) {
        <div>
          <dt>{{ 'label.lot' | translate }}</dt>
          <dd>{{ about.lotNumber }}</dd>
        </div>
      }
      @if (about.lotId; as lotId) {
        <div>
          <dt>{{ 'label.expiry' | translate }}</dt>
          <dd>
            <app-expiry-date [date]="about.expiryDate" [lotId]="lotId" (changed)="moved.emit()" />
          </dd>
        </div>
      }
      @if (about.poCode) {
        <div>
          <dt>{{ 'purchase.one' | translate }}</dt>
          <dd>{{ about.poCode }}</dd>
        </div>
      }
    </dl>
    @if (places().length === 0) {
      <p class="muted">{{ 'piece.none_here' | translate }}</p>
    } @else {
      <mat-radio-group
        [attr.aria-label]="'piece.from' | translate"
        [value]="from()?.binId"
        (change)="choose($event.value)"
      >
        @for (place of places(); track place.binId) {
          <mat-radio-button [value]="place.binId" [disabled]="place.binId !== 0 && !mayMove">
            {{ place.binId ? place.binName : ('piece.waiting' | translate) }}:
            <strong>{{ place.stock }}</strong>
          </mat-radio-button>
        }
      </mat-radio-group>
      @if (from(); as from) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="amount">
          <mat-label>{{ 'scan.amount' | translate }}</mat-label>
          <input
            #box
            matInput
            type="number"
            inputmode="numeric"
            min="1"
            [max]="from.stock"
            [value]="amount()"
            (input)="amount.set(box.valueAsNumber)"
          />
        </mat-form-field>
        <app-bin-select [storeId]="about.yourStoreId ?? undefined" />
        <div class="buttons">
          <button matButton="filled" type="button" [disabled]="!ready()" (click)="shelve()">
            {{ (from.binId ? 'piece.move' : 'piece.put-away') | translate }}
          </button>
        </div>
      }
    }
  `,
  styleUrls: ['../../../shared/details.scss', './piece-desk.scss'],
  styles: `
    :host,
    mat-radio-group {
      display: grid;
      gap: 12px;
    }

    .amount {
      max-width: 340px;
    }
  `,
})
export class GoodsDesk {
  private readonly api = inject(WarehouseApi);
  private readonly messages = inject(MessageService);
  protected readonly mayMove = inject(AuthService).can('stock.relocate');

  readonly goods = input.required<Goods>();
  /** They were moved or changed, so that what is shown is old. */
  readonly moved = output();

  /** Where pieces can be taken from. The shelf 0 stands for those that wait for one. */
  protected readonly places = computed(() => {
    const { waiting, shelves } = this.goods();
    return [...(waiting ? [{ binId: 0, binName: '', stock: waiting }] : []), ...shelves];
  });
  protected readonly from = linkedSignal(() => {
    const first = this.places()[0];
    return first?.binId === 0 || (this.places().length === 1 && this.mayMove) ? first : undefined;
  });
  protected readonly amount = linkedSignal(() => this.from()?.stock ?? 1);
  private readonly select = viewChild(BinSelect);
  private readonly saving = signal(false);
  protected readonly ready = computed(() => {
    const [from, bin, amount] = [this.from(), this.select()?.bin(), this.amount()];
    const fits = Number.isInteger(amount) && amount >= 1 && amount <= (from?.stock ?? 0);
    return !this.saving() && fits && bin && bin.id !== from?.binId;
  });

  protected choose(binId: number) {
    this.from.set(this.places().find(x => x.binId === binId));
  }

  protected async shelve() {
    const [from, bin, quantity] = [this.from()!, this.select()!.bin()!, this.amount()];
    this.saving.set(true);
    try {
      await this.api.shelve(from.binId ? 'move' : 'put-away', {
        code: this.goods().code,
        quantity,
        binId: bin.id,
        fromBinId: from.binId || null,
      });
      this.messages.done('shelf.saved', { bin: bin.binName, count: quantity });
      this.select()?.reload();
      this.moved.emit();
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.saving.set(false);
  }
}
