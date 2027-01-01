import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { OrderStatus } from './orders.models';

const COLORS: Record<OrderStatus, string> = {
  [OrderStatus.Waiting]: '--c2',
  [OrderStatus.Verified]: '--c1',
  [OrderStatus.Packed]: '--c1',
  [OrderStatus.WithCourier]: '--c1',
  [OrderStatus.Delivered]: '--c4',
  [OrderStatus.PartlyReturned]: '--c3',
  [OrderStatus.Returned]: '--c3',
  [OrderStatus.Cancelled]: '--c3',
};

@Component({
  selector: 'app-order-status',
  imports: [TranslatePipe],
  template: `
    <span class="pill" [style.--k]="'var(' + color() + ')'">{{ text() | translate }}</span>
  `,
})
export class OrderStatusPill {
  readonly status = input.required<OrderStatus>();
  readonly onHold = input(false);

  private readonly held = computed(() => this.onHold() && this.status() === OrderStatus.Waiting);
  protected readonly color = computed(() =>
    this.held() ? '--mut' : (COLORS[this.status()] ?? '--mut')
  );
  protected readonly text = computed(() => {
    if (this.held()) return 'order.step_hold';
    return `order.status_${COLORS[this.status()] ? this.status() : 'other'}`;
  });
}
