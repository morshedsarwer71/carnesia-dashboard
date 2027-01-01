import { Component, computed, inject, resource, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { WarehouseApi } from '../warehouse.api';

/** Starts a return to a vendor. Closes with its code. */
@Component({
  selector: 'app-vendor-return-form',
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
    <h2 mat-dialog-title>{{ 'vendor_return.add' | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'vendor.one' | translate }}</mat-label>
          <mat-select formControlName="vendorId">
            @for (vendor of vendors(); track vendor.id) {
              <mat-option [value]="vendor.id">{{ vendor.name }}</mat-option>
            }
          </mat-select>
          <mat-error>{{ 'form.required' | translate }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'vendor_return.reason' | translate }}</mat-label>
          <input matInput maxlength="500" formControlName="reason" />
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" mat-dialog-close>{{ 'cancel' | translate }}</button>
        <button matButton="filled" type="submit" [disabled]="saving()">
          {{ 'vendor_return.start' | translate }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-dialog-content {
      display: grid;
      gap: 4px;
      padding-top: 8px !important;
    }
  `,
})
export class VendorReturnForm {
  private readonly api = inject(WarehouseApi);
  private readonly dialog = inject<MatDialogRef<VendorReturnForm, string>>(MatDialogRef);
  private readonly choices = resource({ loader: () => this.api.returnVendors() });
  protected readonly vendors = computed(() =>
    this.choices.hasValue() ? this.choices.value() : []
  );
  protected readonly saving = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    vendorId: [0, Validators.min(1)],
    reason: [''],
  });

  protected async save() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const { vendorId, reason } = this.form.getRawValue();
    try {
      this.dialog.close(await this.api.addVendorReturn(vendorId, reason.trim()));
    } catch {
      // The interceptor has shown and logged the error. What was chosen stays.
      this.saving.set(false);
    }
  }
}
