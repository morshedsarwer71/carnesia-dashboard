import { Component, inject, resource, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { OrdersApi } from '../orders.api';
import { Area } from '../orders.models';

const NUMBERS = [
  { key: 'regularPrice', text: 'area.regular_price' },
  { key: 'regularDays', text: 'area.regular_days' },
  { key: 'expressPrice', text: 'area.express_price' },
  { key: 'expressDays', text: 'area.express_days' },
] as const;

/** Adds or changes an area. Closes with the name when saved. */
@Component({
  selector: 'app-area-form',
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
    <h2 mat-dialog-title>{{ (area ? 'area.edit' : 'area.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        <mat-form-field appearance="outline">
          <mat-label>{{ 'area.district' | translate }}</mat-label>
          <mat-select formControlName="districtId">
            @if (districts.hasValue()) {
              @for (district of districts.value(); track district.districtId) {
                <mat-option [value]="district.districtId">{{ district.districtName }}</mat-option>
              }
            }
          </mat-select>
          <mat-error>{{ 'form.required' | translate }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'area.name' | translate }}</mat-label>
          <input matInput maxlength="100" formControlName="zone" />
          <mat-error>{{ 'form.required' | translate }}</mat-error>
        </mat-form-field>
        @for (field of numbers; track field.key) {
          <mat-form-field appearance="outline">
            <mat-label>{{ field.text | translate }}</mat-label>
            <input
              matInput
              type="number"
              inputmode="numeric"
              min="0"
              [formControlName]="field.key"
            />
            <mat-error>{{ 'form.whole_number' | translate }}</mat-error>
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
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
      gap: 4px 16px;
      padding-top: 8px !important;
    }
  `,
})
export class AreaForm {
  private readonly api = inject(OrdersApi);
  private readonly dialog = inject<MatDialogRef<AreaForm, string>>(MatDialogRef);
  private readonly build = inject(NonNullableFormBuilder);
  protected readonly area = inject<Area | null>(MAT_DIALOG_DATA);
  protected readonly numbers = NUMBERS;
  protected readonly districts = resource({
    loader: async () =>
      (await this.api.districts()).sort((a, b) => a.districtName.localeCompare(b.districtName)),
  });
  protected readonly saving = signal(false);

  private readonly whole = (x?: number) =>
    this.build.control<number | null>(x ?? null, [
      Validators.required,
      Validators.pattern(/^\d+(\.0+)?$/),
    ]);
  protected readonly form = this.build.group({
    districtId: [this.area?.districtId ?? 0, Validators.min(1)],
    zone: [this.area?.zone ?? '', [Validators.required, Validators.pattern(/\S/)]],
    regularPrice: this.whole(this.area?.regularPrice),
    regularDays: this.whole(this.area?.regularDays),
    expressPrice: this.whole(this.area?.expressPrice),
    expressDays: this.whole(this.area?.expressDays),
  });

  protected async save() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const value = this.form.getRawValue();
    const area = {
      ...value,
      zone: value.zone.trim(),
      regularPrice: value.regularPrice!,
      regularDays: value.regularDays!,
      expressPrice: value.expressPrice!,
      expressDays: value.expressDays!,
    };
    try {
      await (this.area ? this.api.changeArea(this.area.zoneId, area) : this.api.addArea(area));
      this.dialog.close(area.zone);
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
      this.saving.set(false);
    }
  }
}
