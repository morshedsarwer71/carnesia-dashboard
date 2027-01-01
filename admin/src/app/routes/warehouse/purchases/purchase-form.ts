import { Component, computed, inject, resource, signal } from '@angular/core';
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
import { HasChanges } from '@shared/ask-before-leaving';
import { LoadProblem } from '@shared/load-problem';
import { TakaPipe } from '@shared/taka.pipe';
import { WarehouseApi } from '../warehouse.api';
import { StockLine } from '../warehouse.models';
import { amountOf, isWhole, localDay } from './quantities';

const SEARCH_DELAY = 300;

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
    TakaPipe,
  ],
  templateUrl: './purchase-form.html',
  styleUrl: './purchases.scss',
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class PurchaseForm implements HasChanges {
  private readonly api = inject(WarehouseApi);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  protected readonly canAddVendor = inject(AuthService).can('vendors.create');
  /** As the old panel writes them. */
  protected readonly types = ['Cash', 'Credit', 'Consignment'];
  protected readonly choices = resource({ loader: this.api.choices });
  protected readonly problem = computed(() => {
    const error = this.choices.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    vendorId: [null as number | null, Validators.required],
    storeId: [null as number | null, Validators.required],
    type: ['Cash', Validators.required],
    date: [localDay(new Date()), Validators.required],
    note: [''],
  });

  /** What is typed to find a product. */
  protected readonly word = signal('');
  protected readonly found = resource({
    params: () => this.word() || undefined,
    loader: ({ params }) => this.api.findProducts(params),
  });
  private typing?: ReturnType<typeof setTimeout>;

  protected readonly lines = signal<Line[]>([]);
  protected readonly total = computed(() =>
    this.lines().reduce((sum, x) => sum + (x.quantity ?? 0) * (x.price ?? 0), 0)
  );
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  private saved = false;

  protected readonly quantityWrong = (x: Line) => !isWhole(x.quantity) || !x.quantity;
  protected readonly priceWrong = (x: Line) => x.price === null || !(x.price >= 0);
  protected readonly amountOf = amountOf;

  hasChanges() {
    return !this.saved && (this.form.dirty || this.lines().length > 0);
  }

  protected warnBeforeClosing(event: BeforeUnloadEvent) {
    if (this.hasChanges()) event.preventDefault();
  }

  protected search(text: string) {
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.word.set(text.trim()), SEARCH_DELAY);
  }

  protected has = (product: StockLine) =>
    this.lines().some(x => x.productCode === product.productCode);

  protected add({ productCode, productName, sku }: StockLine) {
    this.lines.update(all => [
      ...all,
      { productCode, name: productName, sku, quantity: null, price: null },
    ]);
    this.word.set('');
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
    const { vendorId, storeId, type, date, note } = this.form.getRawValue();
    this.saving.set(true);
    try {
      await this.api.addPurchase({
        createPODTO: {
          poType: type,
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
      this.messages.done('purchase.saved');
      await this.router.navigateByUrl('/warehouse/purchases');
    } catch {
      // The interceptor has shown and logged the error. What was typed stays on the page.
    } finally {
      this.saving.set(false);
    }
  }
}
