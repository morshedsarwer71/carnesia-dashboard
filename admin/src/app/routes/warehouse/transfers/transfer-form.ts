import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { HasChanges } from '@shared/ask-before-leaving';
import { LoadProblem } from '@shared/load-problem';
import { ProductPicker } from '@shared/product-picker';
import { FoundLine, SheetLines } from '@shared/sheet-lines';
import { amountOf, isWhole } from '../purchases/quantities';
import { WarehouseApi } from '../warehouse.api';
import { StockLine } from '../warehouse.models';

/** How many days of sales a suggestion looks at. */
const SALES_DAYS = 30;

type Addable = Pick<StockLine, 'productCode' | 'productName' | 'sku' | 'stock'>;

interface Line {
  productCode: string;
  name: string;
  sku: string;
  quantity: number | null;
  /** What the sending store has. Null when it was not looked up. */
  stock: number | null;
}

/** Sends products to another store, or changes what an open transfer sends. */
@Component({
  selector: 'app-transfer-form',
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    ProductPicker,
    SheetLines,
  ],
  templateUrl: './transfer-form.html',
  styleUrl: '../../../shared/lines.scss',
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class TransferForm implements HasChanges {
  private readonly api = inject(WarehouseApi);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly ownStore = inject(AuthService).user()?.storeName;

  /** From the address, when a transfer is changed. */
  readonly code = input<string>();

  protected readonly data = resource({
    params: () => ({ code: this.code() }),
    loader: async ({ params: { code } }) => {
      const [stores, transfer] = await Promise.all([
        this.api.stores(),
        code ? this.api.transfer(code) : null,
      ]);
      return { stores, transfer };
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  private readonly loaded = computed(() => (this.data.hasValue() ? this.data.value() : undefined));

  protected readonly from = linkedSignal<number | null>(() => {
    const data = this.loaded();
    return (
      data?.transfer?.fromStoreId ??
      data?.stores.find(x => x.storeName === this.ownStore)?.storeId ??
      null
    );
  });
  protected readonly to = linkedSignal(() => this.loaded()?.transfer?.toStoreId ?? null);
  protected readonly reason = signal('');
  /** They belong to the sending store, so another one starts with an empty list. */
  protected readonly lines = linkedSignal<Line[]>(() => {
    const transfer = this.loaded()?.transfer;
    if (this.from() !== transfer?.fromStoreId) return [];
    return transfer!.items.map(x => ({
      productCode: x.productCode,
      name: x.productName,
      sku: x.sku,
      quantity: x.quantity,
      stock: null,
    }));
  });
  protected readonly taken = computed(() => this.lines().map(x => x.productCode));

  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  private changed = false;

  protected readonly find = computed(() => {
    const store = this.from();
    return (text: string) => this.api.findProducts(text, store);
  });
  protected readonly amountOf = amountOf;
  protected readonly wrong = (x: Line) =>
    !isWhole(x.quantity) || !x.quantity || (x.stock !== null && x.quantity > x.stock);
  protected readonly back = computed(() => {
    const code = this.code();
    return ['/warehouse/transfers', ...(code ? [code] : [])];
  });

  hasChanges() {
    return this.changed;
  }

  protected warnBeforeClosing(event: BeforeUnloadEvent) {
    if (this.hasChanges()) event.preventDefault();
  }

  protected add({ productCode, productName, sku, stock }: Addable) {
    this.changed = true;
    // What this transfer holds already is no longer in the stock that the store shows.
    const before = this.loaded()?.transfer?.items.find(x => x.productCode === productCode);
    const line = { productCode, name: productName, sku, quantity: null };
    this.lines.update(all => [...all, { ...line, stock: stock + (before?.quantity ?? 0) }]);
  }

  protected readonly findAll = (skus: string[]) => this.api.bySku(skus, this.from());

  /** What is on the page already takes the new numbers. */
  protected addAll(found: (Pick<FoundLine<StockLine>, 'quantity'> & { product: Addable })[]) {
    for (const { product, quantity } of found) {
      if (!this.taken().includes(product.productCode)) this.add(product);
      this.change(product.productCode, quantity);
    }
  }

  protected readonly suggesting = signal(false);
  /** Adds what the receiving store sold in the last days and has too little of. */
  protected async suggest() {
    const [from, to] = [this.from(), this.to()];
    if (!from || !to) return;
    this.suggesting.set(true);
    try {
      const list = await this.api.suggestions(from, to, SALES_DAYS);
      this.addAll(list.map(x => ({ product: x, quantity: x.quantity })));
      this.messages.done(list.length ? 'transfer.suggested' : 'transfer.nothing_to_suggest', {
        count: list.length,
        days: SALES_DAYS,
      });
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.suggesting.set(false);
  }

  protected change(productCode: string, quantity: number | null) {
    this.changed = true;
    this.lines.update(all =>
      all.map(x => (x.productCode === productCode ? { ...x, quantity } : x))
    );
  }

  protected remove(productCode: string) {
    this.changed = true;
    this.lines.update(all => all.filter(x => x.productCode !== productCode));
  }

  protected async save() {
    if (this.saving()) return;
    this.tried.set(true);
    const [from, to, lines] = [this.from(), this.to(), this.lines()];
    if (!from || !to || lines.length === 0 || lines.some(this.wrong)) {
      this.messages.done('form.incomplete');
      return;
    }
    const items = lines.map(x => ({ productCode: x.productCode, quantity: x.quantity! }));
    this.saving.set(true);
    try {
      let code = this.code();
      if (code) await this.api.changeTransfer(code, items);
      else
        code = await this.api.addTransfer({
          fromStoreId: from,
          toStoreId: to,
          reason: this.reason().trim(),
          items,
        });
      this.changed = false;
      this.messages.done('transfer.saved');
      await this.router.navigate(['/warehouse/transfers', code]);
    } catch {
      // The interceptor has shown and logged the error. What was typed stays on the page.
    } finally {
      this.saving.set(false);
    }
  }
}
