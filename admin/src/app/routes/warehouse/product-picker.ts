import {
  Component,
  booleanAttribute,
  inject,
  input,
  output,
  resource,
  signal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { WarehouseApi } from './warehouse.api';
import { StockLine } from './warehouse.models';

const SEARCH_DELAY = 300;

/** Finds products by name, SKU or code and gives the one that is chosen. */
@Component({
  selector: 'app-product-picker',
  imports: [MatFormFieldModule, MatIconModule, MatInputModule, TranslatePipe],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-icon matPrefix svgIcon="search" />
      <mat-label>{{ 'purchase.find' | translate }}</mat-label>
      <input
        #box
        matInput
        type="search"
        [placeholder]="'product.search' | translate"
        (input)="search(box.value)"
        (keydown.enter)="$event.preventDefault()"
      />
    </mat-form-field>
    @if (word()) {
      @if (found.hasValue()) {
        <ul>
          @for (product of found.value(); track product.productId) {
            <li>
              <button
                type="button"
                [disabled]="taken().includes(product.productCode) || (inStock() && !product.stock)"
                (click)="choose(product); box.value = ''"
              >
                <mat-icon svgIcon="add" />
                <span>
                  {{ product.productName }}
                  <small class="muted">
                    {{ product.sku }} ·
                    {{ 'variant.stock' | translate: { count: product.stock } }}
                  </small>
                </span>
              </button>
            </li>
          } @empty {
            <li class="muted">{{ 'product.none_found' | translate }}</li>
          }
        </ul>
      } @else if (found.isLoading()) {
        <p class="muted" role="status">{{ 'loading' | translate }}</p>
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }

    p {
      margin: 0;
    }

    ul {
      padding: 0;
      margin: 0;
      list-style: none;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }

    li {
      padding: 2px 12px;
    }

    li + li {
      border-top: 1px solid var(--line);
    }

    button {
      display: flex;
      gap: 10px;
      align-items: center;
      width: 100%;
      min-height: 48px;
      padding: 0;
      font: inherit;
      color: inherit;
      text-align: start;
      cursor: pointer;
      background: none;
      border: 0;
    }

    button:disabled {
      cursor: default;
      opacity: 0.5;
    }

    small {
      display: block;
      font-size: 13.5px;
    }
  `,
})
export class ProductPicker {
  private readonly api = inject(WarehouseApi);

  /** Shows the stock of this store. Null: of all stores. */
  readonly storeId = input<number | null>(null);
  /** Only products that are in stock can be chosen. */
  readonly inStock = input(false, { transform: booleanAttribute });
  /** The codes that are chosen already. */
  readonly taken = input.required<string[]>();
  readonly chosen = output<StockLine>();

  protected readonly word = signal('');
  protected readonly found = resource({
    params: () => (this.word() ? { text: this.word(), storeId: this.storeId() } : undefined),
    loader: ({ params }) => this.api.findProducts(params.text, params.storeId),
  });
  private typing?: ReturnType<typeof setTimeout>;

  protected search(text: string) {
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.word.set(text.trim()), SEARCH_DELAY);
  }

  protected choose(product: StockLine) {
    clearTimeout(this.typing);
    this.word.set('');
    this.chosen.emit(product);
  }
}
