import { Component, computed, effect, inject, resource, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { OrdersApi } from '../orders.api';
import { ParcelsApi } from '../../parcels/parcels.api';
import { Courier, OrderLine } from '../orders.models';
import { CourierForm } from './courier-form';

/** A parcel that came back or never went says nothing about the next one. */
const GONE = ['returned', 'cancelled', 'lost'];

/** Hands packed orders to a courier. Closes with true when they are gone. */
@Component({
  selector: 'app-dispatch-form',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ 'courier.give' | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="send()">
      <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'courier.one' | translate }}</mat-label>
          <mat-select formControlName="courierId" (valueChange)="fill($event)">
            @for (courier of open(); track courier.id) {
              <mat-option [value]="courier.id">
                {{ courier.name }}
                @if (courier.staffId) {
                  ({{ 'courier.our_own' | translate }})
                }
              </mat-option>
            }
          </mat-select>
          <mat-error>{{ 'form.required' | translate }}</mat-error>
        </mat-form-field>
        <div class="courier">
          <button matButton type="button" (click)="edit(null)">
            {{ 'courier.add' | translate }}
          </button>
          @if (!own() && chosen(); as courier) {
            <button matButton type="button" (click)="edit(courier)">
              {{ 'courier.edit' | translate }}
            </button>
          }
        </div>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'courier.carrier' | translate }}</mat-label>
          <input matInput maxlength="100" formControlName="carrierName" />
          <mat-error>{{ 'form.required' | translate }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'order.phone' | translate }}</mat-label>
          <input matInput type="tel" maxlength="20" formControlName="phoneNumber" />
          <mat-error>{{ 'form.required' | translate }}</mat-error>
        </mat-form-field>

        <p>{{ (own() ? 'courier.own_hint' : 'courier.tracking_hint') | translate }}</p>
        <div formArrayName="tracking" [hidden]="own()">
          @for (order of orders; track order.code; let i = $index) {
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ order.code }} · {{ order.customerName }}</mat-label>
              <input
                matInput
                maxlength="100"
                autocomplete="off"
                [formControlName]="i"
                (keydown.enter)="$event.preventDefault()"
              />
            </mat-form-field>
          }
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" mat-dialog-close>{{ 'cancel' | translate }}</button>
        <button matButton="filled" type="submit" [disabled]="saving()">
          {{ 'courier.give_count' | translate: { count: orders.length } }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }

    mat-dialog-content {
      padding-top: 8px !important;
    }

    .courier {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: -8px 0 16px;
    }

    [hidden] {
      display: none !important;
    }

    [formArrayName] {
      display: grid;
      gap: 12px;
    }
  `,
})
export class DispatchForm {
  private readonly api = inject(OrdersApi);
  private readonly parcels = inject(ParcelsApi);
  private readonly auth = inject(AuthService);
  private readonly build = inject(NonNullableFormBuilder);
  private readonly dialog = inject(MatDialog);
  private readonly self = inject<MatDialogRef<DispatchForm, boolean>>(MatDialogRef);
  protected readonly orders = inject<Pick<OrderLine, 'code' | 'customerName'>[]>(MAT_DIALOG_DATA);

  protected readonly couriers = resource({ defaultValue: [], loader: () => this.api.couriers() });
  protected readonly open = computed(() =>
    this.couriers.hasValue() ? this.couriers.value().filter(x => !x.isClosed) : []
  );
  protected readonly saving = signal(false);
  private readonly courierId = signal(0);
  protected readonly chosen = computed(() =>
    this.couriers.hasValue()
      ? this.couriers.value().find(x => x.id === this.courierId())
      : undefined
  );

  protected readonly own = computed(() => !!this.chosen()?.staffId);

  private readonly filled = [Validators.required, Validators.pattern(/\S/)];
  protected readonly form = this.build.group({
    courierId: [0, Validators.min(1)],
    carrierName: ['', this.filled],
    phoneNumber: ['', this.filled],
    tracking: this.build.array(this.orders.map(() => '')),
  });

  /** What was booked at a courier company has its number already. */
  private readonly booked = resource({
    defaultValue: [],
    params: () => (this.auth.can('parcels.view') ? this.orders.map(x => x.code) : undefined),
    loader: ({ params }) => this.parcels.ofOrders(params),
  });

  constructor() {
    effect(() => {
      if (!this.booked.hasValue()) return;
      for (const { code, consignmentId, status } of this.booked.value()) {
        const box = this.form.controls.tracking.at(this.orders.findIndex(x => x.code === code));
        if (consignmentId && !box.value && !GONE.includes(status)) box.setValue(consignmentId);
      }
    });
  }

  /** The courier's own contact fetches the parcels most days. */
  protected fill(id: number) {
    this.courierId.set(id);
    const courier = this.chosen();
    if (!courier) return;
    this.form.patchValue({
      carrierName: courier.contactName,
      phoneNumber: courier.phoneNumber,
    });
  }

  protected async edit(courier: Courier | null) {
    const open = this.dialog.open<CourierForm, Courier | null, number>(CourierForm, {
      data: courier,
      width: '460px',
    });
    const id = await firstValueFrom(open.afterClosed());
    if (!id) return;
    this.couriers.set(await this.api.couriers());
    this.form.patchValue({ courierId: id });
    this.fill(id);
  }

  protected async send() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const { tracking, ...value } = this.form.getRawValue();
    try {
      await this.api.dispatch({
        ...value,
        orders: this.orders.map((x, i) => ({
          code: x.code,
          trackingCode: (!this.own() && tracking[i].trim()) || null,
        })),
      });
      this.self.close(true);
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
      this.saving.set(false);
    }
  }
}
