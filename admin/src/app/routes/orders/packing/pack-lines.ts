import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { PackLine } from '../orders.models';

/** Products to take from the shelves, and how many are packed. */
@Component({
  selector: 'app-pack-lines',
  imports: [TranslatePipe, PictureUrlPipe],
  template: `
    <div class="table-box">
      <table class="table">
        <thead>
          <tr>
            <th>{{ 'product.product' | translate }}</th>
            <th class="number">{{ 'pack.packed_of' | translate }}</th>
          </tr>
        </thead>
        <tbody>
          @for (line of lines(); track line.productId) {
            <tr>
              <td>
                <div class="product">
                  @if (line.imageUrl) {
                    <img alt="" loading="lazy" [src]="line.imageUrl | pictureUrl" />
                  }
                  <span>
                    {{ line.productName }}
                    <small class="muted">{{ line.sku }}</small>
                    @if (line.packed < line.quantity) {
                      <small>
                        @if (line.bins.length) {
                          {{ 'transfer.lies_on' | translate }} {{ placesOf(line) }}
                        } @else {
                          <span class="bad">{{ 'pack.no_shelf' | translate }}</span>
                        }
                      </small>
                    }
                  </span>
                </div>
              </td>
              <td class="number" [class.done]="line.packed === line.quantity">
                {{ line.packed }} / {{ line.quantity }}
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .product {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 8px 0;
    }

    img {
      flex: none;
      width: 44px;
      height: 44px;
      object-fit: cover;
      border-radius: min(var(--radius), 8px);
    }

    small {
      display: block;
      font-size: 13.5px;
    }

    .bad {
      color: var(--c3);
    }

    .done {
      font-weight: 700;
      color: var(--c4);
    }
  `,
})
export class PackLines {
  readonly lines = input.required<PackLine[]>();
  protected readonly placesOf = (line: PackLine) =>
    line.bins.map(x => `${x.binName} (${x.stock})`).join(', ');
}
