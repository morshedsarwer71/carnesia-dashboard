import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

const LOW_STOCK = 10;

/** How many pieces are left, in the colour of how urgent that is. */
@Component({
  selector: 'app-stock-pill',
  imports: [TranslatePipe],
  template: `
    <span class="pill" [style.--k]="'var(--' + { in: 'c4', low: 'c2', out: 'c3' }[level()] + ')'">
      {{ 'product.stock_' + level() | translate: { count: stock() } }}
    </span>
  `,
})
export class StockPill {
  readonly stock = input.required<number>();
  protected readonly level = computed(() =>
    this.stock() <= 0 ? 'out' : this.stock() < LOW_STOCK ? 'low' : 'in'
  );
}
