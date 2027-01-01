import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { OrdersApi } from '../orders.api';
import { Courier } from '../orders.models';

/** Adds or changes a courier. Closes with its id when saved. */
@Component({
  selector: 'app-courier-form',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (courier ? 'courier.edit' : 'courier.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'courier.name' | translate }}</mat-label>
          <input matInput maxlength="100" formControlName="name" />
          <mat-error>{{ 'form.required' | translate }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'courier.contact' | translate }}</mat-label>
          <input matInput maxlength="100" formControlName="contactName" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'order.phone' | translate }}</mat-label>
          <input matInput type="tel" maxlength="20" formControlName="phoneNumber" />
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" mat-dialog-close>{{ 'cancel' | translate }}</button>
        <button matButton="filled" type="submit" [disabled]="saving()">
          {{ (saving() ? 'form.saving' : 'form.save') | translate }}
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
  `,
})
export class CourierForm {
  private readonly api = inject(OrdersApi);
  private readonly dialog = inject<MatDialogRef<CourierForm, number>>(MatDialogRef);
  protected readonly courier = inject<Courier | null>(MAT_DIALOG_DATA);
  protected readonly saving = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.courier?.name ?? '', [Validators.required, Validators.pattern(/\S/)]],
    contactName: this.courier?.contactName ?? '',
    phoneNumber: this.courier?.phoneNumber ?? '',
    isClosed: false,
  });

  protected async save() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const value = this.form.getRawValue();
    try {
      if (this.courier) await this.api.changeCourier(this.courier.id, value);
      this.dialog.close(this.courier?.id ?? (await this.api.addCourier(value)));
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
      this.saving.set(false);
    }
  }
}
