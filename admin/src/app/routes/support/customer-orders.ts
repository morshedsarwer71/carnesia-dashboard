import { DatePipe } from '@angular/common';
import { Component, inject, input, linkedSignal, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TakaPipe } from '@shared/taka.pipe';
import { OrderStatusPill } from '../orders/order-status';
import { OrdersApi } from '../orders/orders.api';

/** The last orders of a phone number, or the one with a number, beside a chat. */
@Component({
  selector: 'app-customer-orders',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    TranslatePipe,
    TakaPipe,
    OrderStatusPill,
  ],
  template: `
    <h2>{{ 'menu.orders' | translate }}</h2>
    <form (submit)="$event.preventDefault(); text.set(box.value.trim())">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'support.order_or_phone' | translate }}</mat-label>
        <input #box matInput type="search" [value]="text()" />
      </mat-form-field>
      <button matButton="outlined" type="submit">{{ 'support.find' | translate }}</button>
    </form>
    @if (text()) {
      @if (orders.isLoading()) {
        <p class="muted" role="status">{{ 'loading' | translate }}</p>
      } @else if (orders.hasValue()) {
        @for (order of orders.value(); track order.code) {
          <a [routerLink]="['/orders', order.code]">
            <span class="line">
              <strong>{{ order.code }}</strong>
              <app-order-status [status]="order.statusId" [onHold]="order.onHold" />
            </span>
            <span class="line muted">
              <span>{{ order.orderedAt | date: 'dd/MM/yyyy' }}</span>
              <span>{{ order.total | taka }}</span>
            </span>
          </a>
        } @empty {
          <p class="muted">{{ 'support.no_orders' | translate }}</p>
        }
      }
    }
  `,
  styles: `
    :host,
    form {
      display: grid;
      gap: 10px;
    }

    a {
      display: grid;
      gap: 2px;
      padding-top: 10px;
      color: inherit;
      text-decoration: none;
      border-top: 1px solid var(--line);
    }

    .line {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      justify-content: space-between;
    }
  `,
})
export class CustomerOrders {
  readonly phone = input.required<string>();

  private readonly api = inject(OrdersApi);
  protected readonly text = linkedSignal(() => this.phone());
  protected readonly orders = resource({
    params: () => this.text() || undefined,
    loader: ({ params }) => this.api.find(params),
  });
}
