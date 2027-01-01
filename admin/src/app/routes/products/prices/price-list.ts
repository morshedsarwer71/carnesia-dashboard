import { Component, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { TakaPipe } from '@shared/taka.pipe';
import { CatalogueApi, WaitingPrice } from '../catalogue.api';

/** New prices that somebody asked for. The old ones stay until they are approved here. */
@Component({
  selector: 'app-price-list',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, LoadProblem, TakaPipe],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="prices.reload()" />
    } @else if (!prices.hasValue()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else if (prices.value().length === 0) {
      <div class="empty">
        <mat-icon svgIcon="fact_check" />
        <p>{{ 'price.none' | translate }}</p>
      </div>
    } @else {
      <div class="table-box">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'product.product' | translate }}</th>
              <th class="number">{{ 'price.now' | translate }}</th>
              <th class="number">{{ 'price.new' | translate }}</th>
              <th>
                <span class="cdk-visually-hidden">{{ 'product.actions' | translate }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            @for (price of prices.value(); track price.productPriceId) {
              <tr>
                <td>
                  {{ price.productName }}
                  <br />
                  <span class="muted">{{ price.productsku }}</span>
                </td>
                <td class="number">{{ price.mrp | taka }}</td>
                <td class="number">
                  <strong>{{ price.newMRP | taka }}</strong>
                </td>
                <td class="actions">
                  <span class="buttons">
                    <button
                      matIconButton
                      type="button"
                      [attr.aria-label]="'price.approve' | translate"
                      [title]="'price.approve' | translate"
                      [disabled]="busy()"
                      (click)="answer(price, true)"
                    >
                      <mat-icon svgIcon="check" />
                    </button>
                    <button
                      matIconButton
                      type="button"
                      [attr.aria-label]="'price.refuse' | translate"
                      [title]="'price.refuse' | translate"
                      [disabled]="busy()"
                      (click)="answer(price, false)"
                    >
                      <mat-icon svgIcon="close" />
                    </button>
                  </span>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: `
    .buttons {
      display: flex;
    }
  `,
})
export class PriceList {
  private readonly api = inject(CatalogueApi);
  private readonly messages = inject(MessageService);
  protected readonly prices = resource({
    // The first price of a product is in force already.
    loader: async () => (await this.api.waitingPrices()).filter(x => x.newMRP !== x.mrp),
  });
  protected readonly problem = problemOfResource(this.prices);
  protected readonly busy = signal(false);

  protected async answer(price: WaitingPrice, yes: boolean) {
    this.busy.set(true);
    try {
      await (yes
        ? this.api.approvePrice(price.productPriceId)
        : this.api.refusePrice(price.productPriceId));
      this.messages.done(yes ? 'price.approved' : 'price.refused', { name: price.productName });
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.prices.reload();
  }
}
