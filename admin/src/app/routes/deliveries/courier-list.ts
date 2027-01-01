import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { OrdersApi } from '../orders/orders.api';
import { Courier } from '../orders/orders.models';

/** Who brings the orders to the customers: courier companies, and the merchant's own delivery men. */
@Component({
  selector: 'app-courier-list',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, LoadProblem],
  template: `
    <div class="toolbar">
      <span class="muted">{{ 'courier.about' | translate }}</span>
      <span class="fill"></span>
      <button matButton="outlined" type="button" (click)="edit(null)">
        <mat-icon svgIcon="add" />
        {{ 'courier.add' | translate }}
      </button>
      <button matButton="filled" type="button" (click)="addDeliveryMan()">
        <mat-icon svgIcon="add" />
        {{ 'courier.add_own' | translate }}
      </button>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="couriers.reload()" />
    } @else {
      @for (group of groups(); track group.name) {
        <section class="card">
          <h2>{{ group.name | translate }}</h2>
          @for (courier of group.rows; track courier.id) {
            <div class="row">
              <div>
                <strong>{{ courier.name }}</strong>
                @if (courier.isClosed) {
                  <span class="muted">· {{ 'courier.closed' | translate }}</span>
                }
                <br />
                <span class="muted">
                  {{ courier.contactName === courier.name ? '' : courier.contactName }}
                  {{ courier.phoneNumber }}
                </span>
              </div>
              <button matButton type="button" (click)="edit(courier)">
                {{ 'courier.change' | translate }}
              </button>
            </div>
          } @empty {
            <p class="muted">{{ group.none | translate }}</p>
          }
        </section>
      }
    }
  `,
  styles: `
    .row {
      display: flex;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
      padding: 10px 0;
      border-top: 1px solid var(--line);
      overflow-wrap: anywhere;
    }
  `,
})
export class CourierList {
  private readonly api = inject(OrdersApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);

  protected readonly couriers = resource({ loader: () => this.api.couriers() });
  protected readonly problem = problemOfResource(this.couriers);
  protected readonly groups = computed(() => {
    if (!this.couriers.hasValue()) return [];
    const all = this.couriers.value();
    return [
      { name: 'courier.own', none: 'courier.none_own', rows: all.filter(x => x.staffId) },
      { name: 'courier.companies', none: 'courier.none', rows: all.filter(x => !x.staffId) },
    ];
  });

  protected async edit(courier: Courier | null) {
    const own = !!courier?.staffId;
    const saved = await this.records.edit({
      title: courier ? (own ? 'courier.edit_own' : 'courier.edit') : 'courier.add',
      fields: [
        {
          key: 'name',
          label: own ? 'courier.own_name' : 'courier.name',
          required: true,
          maxLength: 100,
        },
        ...(own ? [] : [{ key: 'contactName' as const, label: 'courier.contact', maxLength: 100 }]),
        { key: 'phoneNumber', label: 'order.phone', maxLength: 20, required: own },
        ...(courier
          ? [{ key: 'isClosed' as const, label: 'courier.close', kind: 'switch' as const }]
          : []),
      ],
      value: {
        name: courier?.name ?? '',
        contactName: courier?.contactName ?? '',
        phoneNumber: courier?.phoneNumber ?? '',
        isClosed: courier?.isClosed ?? false,
      },
      save: x => {
        const fields = { ...x, contactName: own ? x.name : x.contactName };
        return courier ? this.api.changeCourier(courier.id, fields) : this.api.addCourier(fields);
      },
    });
    if (saved) this.done();
  }

  protected async addDeliveryMan() {
    let staff;
    try {
      staff = await this.api.staffChoices();
    } catch {
      // The interceptor has shown and logged the error.
      return;
    }
    const saved = await this.records.edit({
      title: 'courier.add_own',
      fields: [
        {
          key: 'staffId',
          label: 'courier.login',
          hint: 'courier.login_hint',
          kind: 'choice',
          required: true,
          choices: staff.map(x => ({ value: x.id, name: x.name })),
        },
        { key: 'phoneNumber', label: 'order.phone', required: true, maxLength: 20 },
      ],
      value: { staffId: '', phoneNumber: '' },
      save: x => {
        const name = staff.find(y => y.id === x.staffId)!.name;
        return this.api.addCourier({ ...x, name, contactName: name, isClosed: false });
      },
    });
    if (saved) this.done();
  }

  private done() {
    this.messages.done('courier.saved');
    this.couriers.reload();
  }
}
