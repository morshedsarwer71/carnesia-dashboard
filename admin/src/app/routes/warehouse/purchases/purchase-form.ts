import { Component, computed, effect, inject, resource, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Approvals } from '@shared/approvals';
import { HasChanges } from '@shared/ask-before-leaving';
import { LoadProblem } from '@shared/load-problem';
import { ProductPicker } from '@shared/product-picker';
import { FoundLine, SheetLines } from '@shared/sheet-lines';
import { TakaPipe } from '@shared/taka.pipe';
import { WarehouseApi } from '../warehouse.api';
import { PURCHASE_TYPES, StockLine } from '../warehouse.models';
import { amountOf, isWhole, localDay } from './quantities';

interface Line {
  productCode: string;
  name: string;
  sku: string;
  quantity: number | null;
  price: number | null;
}

/** Orders goods from a vendor. Someone with the right to approve looks at it before it counts. */
@Component({
  selector: 'app-purchase-form',
  imports: [
    ReactiveFormsModule,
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
    TakaPipe,
  ],
  templateUrl: './purchase-form.html',
  styleUrl: '../../../shared/lines.scss',
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class PurchaseForm implements HasChanges {
  private readonly api = inject(WarehouseApi);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  protected readonly automatic = inject(Approvals).automatic;
  protected readonly canAddVendor = inject(AuthService).can('vendors.create');
  protected readonly types = PURCHASE_TYPES;
  protected readonly choices = resource({ loader: this.api.choices });
  protected readonly problem = computed(() => {
    const error = this.choices.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    vendorId: [null as number | null, Validators.required],
    storeId: [null as number | null, Validators.required],
    type: ['Cash', Validators.required],
    /** For credit: until when it is paid. */
    payBy: [''],
    date: [localDay(new Date()), Validators.required],
    note: [''],
  });

  protected readonly lines = signal<Line[]>([]);
  protected readonly taken = computed(() => this.lines().map(x => x.productCode));
  protected readonly total = computed(() =>
    this.lines().reduce((sum, x) => sum + (x.quantity ?? 0) * (x.price ?? 0), 0)
  );
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  private saved = false;

  constructor() {
    // Nobody has to choose where there is no choice
    effect(() => {
      const stores = this.choices.hasValue() ? this.choices.value().stores : [];
      const { storeId } = this.form.controls;
      if (stores.length === 1 && storeId.value === null) storeId.setValue(stores[0].id);
    });
  }

  protected readonly quantityWrong = (x: Line) => !isWhole(x.quantity) || !x.quantity;
  protected readonly priceWrong = (x: Line) => x.price === null || !(x.price >= 0);
  protected readonly amountOf = amountOf;

  hasChanges() {
    return !this.saved && (this.form.dirty || this.lines().length > 0);
  }

  protected warnBeforeClosing(event: BeforeUnloadEvent) {
    if (this.hasChanges()) event.preventDefault();
  }

  protected readonly find = (text: string) => this.api.findProducts(text);

  protected add({ productCode, productName, sku }: StockLine) {
    this.lines.update(all => [
      ...all,
      { productCode, name: productName, sku, quantity: null, price: null },
    ]);
  }

  protected readonly findAll = (skus: string[]) => this.api.bySku(skus);

  /** What is on the page already takes the numbers of the file. */
  protected addAll(found: FoundLine<StockLine>[]) {
    for (const { product, quantity, price } of found) {
      if (!this.taken().includes(product.productCode)) this.add(product);
      this.change(product.productCode, { quantity, price });
    }
  }

  protected change(productCode: string, change: Partial<Line>) {
    this.lines.update(all =>
      all.map(x => (x.productCode === productCode ? { ...x, ...change } : x))
    );
  }

  protected remove(productCode: string) {
    this.lines.update(all => all.filter(x => x.productCode !== productCode));
  }

  protected async save() {
    if (this.saving()) return;
    this.tried.set(true);
    this.form.markAllAsTouched();
    const lines = this.lines();
    const wrong = lines.some(x => this.quantityWrong(x) || this.priceWrong(x));
    if (this.form.invalid || lines.length === 0 || wrong) {
      this.messages.done('form.incomplete');
      return;
    }
    const { vendorId, storeId, type, payBy, date, note } = this.form.getRawValue();
    this.saving.set(true);
    try {
      await this.api.addPurchase({
        createPODTO: {
          poType: type,
          payBy: type === 'Credit' ? payBy || null : null,
          receiveDate: date,
          vendorId: vendorId!,
          poRcvStoreId: storeId!,
          description: note.trim(),
        },
        poProductDTOs: lines.map(x => ({
          productCode: x.productCode,
          quantity: x.quantity!,
          liftingPrice: x.price!,
        })),
      });
      this.saved = true;
      this.messages.done(this.automatic().purchases ? 'purchase.saved_auto' : 'purchase.saved');
      await this.router.navigateByUrl('/warehouse/purchases');
    } catch {
      // The interceptor has shown and logged the error. What was typed stays on the page.
    } finally {
      this.saving.set(false);
    }
  }
}
