import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { WarehouseApi } from '../warehouse.api';
import { PurchaseProgress } from '../warehouse.models';
import { StepLine, amountOf, isWrong, linesFor } from './quantities';

/** Says on which shelf the labelled pieces were put. From then on they count as stock. */
@Component({
  selector: 'app-shelf-step',
  imports: [MatButtonModule, MatFormFieldModule, MatSelectModule, TranslatePipe],
  template: `
    <h2>{{ 'shelf.title' | translate }}</h2>
    @if (!ownStore()) {
      <p class="muted">{{ 'shelf.other_store' | translate: { store: order().storeName } }}</p>
    } @else {
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'shelf.choose' | translate }}</mat-label>
        <mat-select [value]="binId()" (valueChange)="binId.set($event)">
          @if (bins.hasValue()) {
            @for (bin of bins.value(); track bin.id) {
              <mat-option [value]="bin.id">
                {{ bin.binName }}
                ({{ 'shelf.room' | translate: { count: bin.capacity - bin.currentStock } }})
              </mat-option>
            }
          }
        </mat-select>
      </mat-form-field>
      @if (bins.hasValue() && bins.value().length === 0) {
        <p class="wrong-text">{{ 'shelf.none' | translate }}</p>
      }
      @for (line of lines(); track line.code) {
        <div class="line">
          <div class="what">
            {{ line.name }}
            <small class="muted">
              {{ line.sku }} · {{ 'shelf.left' | translate: { count: line.left } }}
            </small>
          </div>
          <label>
            {{ 'purchase.quantity' | translate }}
            <input
              #amount
              type="number"
              inputmode="numeric"
              min="0"
              [max]="line.left"
              [class.wrong]="isWrong(line)"
              [value]="line.amount"
              (input)="change(line.code, amountOf(amount.value))"
            />
          </label>
        </div>
      }
      @if (tooMany()) {
        <p class="wrong-text" role="alert">{{ 'shelf.too_many' | translate: { count: room() } }}</p>
      }
      <div class="buttons">
        <button
          matButton="filled"
          type="button"
          [disabled]="saving() || !bin() || tooMany() || wrong() || count() === 0"
          (click)="save()"
        >
          {{ (saving() ? 'form.saving' : 'shelf.save') | translate: { count: count() } }}
        </button>
      </div>
    }
  `,
  styleUrl: './purchases.scss',
})
export class ShelfStep {
  private readonly api = inject(WarehouseApi);
  private readonly messages = inject(MessageService);
  private readonly user = inject(AuthService).user;

  readonly order = input.required<PurchaseProgress>();
  readonly changed = output();

  /** The API takes pieces only from those who work in the store. */
  protected readonly ownStore = computed(
    () => !!this.user()?.storeName && this.user()?.storeName === this.order().storeName
  );
  protected readonly bins = resource({
    params: () => (this.ownStore() ? this.order().storeId : undefined),
    loader: ({ params }) => this.api.freeBins(params),
  });
  protected readonly binId = signal<number | null>(null);
  protected readonly bin = computed(() =>
    this.bins.hasValue() ? this.bins.value().find(x => x.id === this.binId()) : undefined
  );
  protected readonly room = computed(() => {
    const bin = this.bin();
    return bin ? bin.capacity - bin.currentStock : 0;
  });

  protected readonly lines = linkedSignal(() => linesFor(this.order().items, 'shelf'));
  protected readonly wrong = computed(() => this.lines().some(isWrong));
  protected readonly count = computed(() =>
    this.lines().reduce((sum, x) => sum + (x.amount ?? 0), 0)
  );
  protected readonly tooMany = computed(() => !!this.bin() && this.count() > this.room());
  protected readonly saving = signal(false);
  protected readonly amountOf = amountOf;
  protected readonly isWrong = isWrong;

  protected change(code: string, amount: StepLine['amount']) {
    this.lines.update(all => all.map(x => (x.code === code ? { ...x, amount } : x)));
  }

  protected async save() {
    const bin = this.bin()!;
    this.saving.set(true);
    try {
      for (const line of this.lines().filter(x => x.amount))
        await this.api.putAway(this.order().poCode, bin.id, line.code, line.amount!);
      this.messages.done('shelf.saved', { count: this.count(), bin: bin.binName });
    } catch {
      // The interceptor has shown and logged the error. The products before it are on the shelf.
    }
    this.saving.set(false);
    this.bins.reload();
    this.changed.emit();
  }
}
