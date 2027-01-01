import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { WarehouseApi } from '../warehouse.api';
import { Vendor } from '../warehouse.models';

/** As much as fits on a label. The API refuses more. */
const LABEL_LINE = 23;
const FIELDS = [
  { key: 'name', text: 'vendor.name' },
  { key: 'initial', text: 'vendor.initial' },
  { key: 'owner', text: 'vendor.owner' },
  { key: 'managerName', text: 'vendor.manager' },
  { key: 'phoneNumber', text: 'vendor.phone' },
  { key: 'bankAccountDetails', text: 'vendor.bank' },
] as const;
const ON_LABEL = [
  { key: 'importer', text: 'vendor.importer' },
  { key: 'addressOne', text: 'vendor.address_one' },
  { key: 'addressTwo', text: 'vendor.address_two' },
] as const;

/** Adds or changes a vendor. Closes with the name when saved. */
@Component({
  selector: 'app-vendor-form',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (vendor ? 'vendor.edit' : 'vendor.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        @for (field of fields; track field.key) {
          <mat-form-field appearance="outline">
            <mat-label>{{ field.text | translate }}</mat-label>
            <input matInput [formControlName]="field.key" />
            <mat-error>{{ 'form.required' | translate }}</mat-error>
          </mat-form-field>
        }
        <p class="muted">{{ 'vendor.on_label' | translate }}</p>
        @for (field of onLabel; track field.key) {
          <mat-form-field appearance="outline">
            <mat-label>{{ field.text | translate }}</mat-label>
            <input matInput [maxlength]="max" [formControlName]="field.key" />
            <mat-error>{{ 'form.required' | translate }}</mat-error>
          </mat-form-field>
        }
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
    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
      gap: 4px 16px;
      padding-top: 8px !important;
    }

    p {
      grid-column: 1 / -1;
      margin-bottom: 8px;
    }
  `,
})
export class VendorForm {
  private readonly api = inject(WarehouseApi);
  private readonly dialog = inject<MatDialogRef<VendorForm, string>>(MatDialogRef);
  protected readonly vendor = inject<Vendor | null>(MAT_DIALOG_DATA);
  protected readonly fields = FIELDS;
  protected readonly onLabel = ON_LABEL;
  protected readonly max = LABEL_LINE;
  protected readonly saving = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.vendor?.name ?? '', Validators.required],
    initial: [this.vendor?.initial ?? '', Validators.required],
    owner: [this.vendor?.owner ?? '', Validators.required],
    managerName: [this.vendor?.managerName ?? '', Validators.required],
    phoneNumber: [this.vendor?.phoneNumber ?? '', Validators.required],
    bankAccountDetails: [this.vendor?.bankAccountDetails ?? '', Validators.required],
    importer: [this.vendor?.importer ?? '', Validators.required],
    addressOne: [this.vendor?.addressOne ?? '', Validators.required],
    addressTwo: [this.vendor?.addressTwo ?? ''],
  });

  protected async save() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const vendor = this.form.getRawValue();
    try {
      await (this.vendor
        ? this.api.changeVendor(this.vendor.vendorId, vendor)
        : this.api.addVendor(vendor));
      this.dialog.close(vendor.name);
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
      this.saving.set(false);
    }
  }
}
