import { HttpClient, HttpContext } from '@angular/common/http';
import { Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { ProductPicker } from './product-picker';
import { TakaPipe } from './taka.pipe';

/** A number, or one of some choices, that each product has in a list. */
export interface Column {
  key: string;
  /** A key of the language files. */
  label: string;
  /** What a product has when it is added. */
  first: unknown;
  min?: number;
  max?: number;
  choices?: { value: unknown; label: string }[];
}

export interface ProductLine {
  productId: number;
  productCode: string;
  productName: string;
  sku: string;
  price: number;
  [column: string]: unknown;
}

/** Products that are searched and added, each with its own numbers. */
@Component({
  selector: 'app-product-lines',
  imports: [MatButtonModule, MatIconModule, ProductPicker, TakaPipe, TranslatePipe],
  template: `
    <app-product-picker [find]="find" [taken]="codes()" (chosen)="add($event)" />
    @for (line of lines(); track line.productId; let i = $index) {
      <div class="line">
        <span class="what">
          {{ line.productName }}
          <small class="muted">{{ line.sku }} · {{ line.price | taka }}</small>
        </span>
        @for (column of columns(); track column.key) {
          @let id = 'line-' + line.productId + '-' + column.key;
          <span class="cell">
            <label [for]="id">{{ column.label | translate }}</label>
            @if (column.choices) {
              <select
                #box
                [id]="id"
                (change)="set(i, column.key, column.choices[box.selectedIndex].value)"
              >
                @for (choice of column.choices; track choice.value) {
                  <option [selected]="choice.value === line[column.key]">
                    {{ choice.label | translate }}
                  </option>
                }
              </select>
            } @else {
              <input
                #box
                type="number"
                inputmode="decimal"
                step="any"
                [id]="id"
                [min]="column.min ?? null"
                [max]="column.max ?? null"
                [class.wrong]="!fits(line, column)"
                [attr.aria-invalid]="!fits(line, column)"
                [value]="line[column.key]"
                (input)="set(i, column.key, box.value === '' ? null : box.valueAsNumber)"
              />
            }
          </span>
        }
        <button
          matIconButton
          type="button"
          [attr.aria-label]="'delete_one' | translate: { name: line.productName }"
          (click)="remove(i)"
        >
          <mat-icon svgIcon="delete" />
        </button>
      </div>
    }
  `,
  styleUrl: './lines.scss',
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }

    .cell {
      width: 116px;
    }
  `,
})
export class ProductLines {
  private readonly http = inject(HttpClient);

  readonly lines = input.required<ProductLine[]>();
  readonly columns = input<Column[]>([]);
  readonly changed = output<ProductLine[]>();

  protected readonly fits = fits;
  protected readonly codes = () => this.lines().map(x => x.productCode);
  protected readonly find = (text: string) =>
    firstValueFrom(
      this.http.get<(ProductLine & { stock: number })[]>('/api/v1/admin/products/choices', {
        params: { text },
        context: new HttpContext().set(SHOWS_OWN_ERROR, true),
      })
    );

  protected add(product: ProductLine) {
    const own = Object.fromEntries(this.columns().map(x => [x.key, x.first]));
    this.changed.emit([...this.lines(), { ...product, ...own }]);
  }

  protected set(index: number, key: string, value: unknown) {
    this.changed.emit(this.lines().map((x, i) => (i === index ? { ...x, [key]: value } : x)));
  }

  protected remove(index: number) {
    this.changed.emit(this.lines().filter((_, i) => i !== index));
  }
}

function fits(line: ProductLine, column: Column) {
  if (column.choices) return true;
  const value = line[column.key];
  return (
    typeof value === 'number' && value >= (column.min ?? 0) && value <= (column.max ?? Infinity)
  );
}

export const linesFit = (lines: ProductLine[], columns: Column[]) =>
  lines.every(line => columns.every(column => fits(line, column)));
