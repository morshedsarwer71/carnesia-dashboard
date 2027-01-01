import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { WarehouseApi } from '../warehouse.api';
import { BinLine } from '../warehouse.models';

const PLACE = ['floor', 'room', 'column', 'rack', 'shelf', 'bin'] as const;
const whole = [Validators.required, Validators.pattern(/^\d+$/)];

/** Adds a shelf to the user's own store, or changes one. Closes with its name when saved. */
@Component({
  selector: 'app-bin-form',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (bin ? 'bin.edit' : 'bin.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        @if (!bin && store) {
          <p class="muted whole">{{ 'bin.goes_to' | translate: { store } }}</p>
        }
        <mat-form-field appearance="outline">
          <mat-label>{{ 'bin.name' | translate }}</mat-label>
          <input matInput formControlName="binName" placeholder="A-01-03" />
          <mat-error>{{ 'form.required' | translate }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'bin.capacity' | translate }}</mat-label>
          <input matInput type="number" inputmode="numeric" formControlName="capacity" />
          <mat-error>{{ 'bin.capacity_wrong' | translate }}</mat-error>
        </mat-form-field>
        <details class="whole">
          <summary>{{ 'bin.where' | translate }}</summary>
          <div class="place">
            @for (part of place; track part) {
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ 'bin.' + part | translate }}</mat-label>
                <input matInput type="number" inputmode="numeric" [formControlName]="part" />
              </mat-form-field>
            }
          </div>
        </details>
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
    .fields,
    .place {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
      gap: 4px 16px;
      padding-top: 8px !important;
    }

    .place {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }

    .whole {
      grid-column: 1 / -1;
    }

    summary {
      padding: 10px 0;
      cursor: pointer;
    }
  `,
})
export class BinForm {
  private readonly api = inject(WarehouseApi);
  private readonly dialog = inject<MatDialogRef<BinForm, string>>(MatDialogRef);
  protected readonly bin = inject<BinLine | null>(MAT_DIALOG_DATA);
  protected readonly store = inject(AuthService).user()?.storeName;
  protected readonly place = PLACE;
  protected readonly saving = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    binName: [this.bin?.binName ?? '', Validators.required],
    capacity: [
      this.bin?.capacity ?? 100,
      [...whole, Validators.min(Math.max(1, this.bin?.currentStock ?? 0))],
    ],
    floor: [0, whole],
    room: [0, whole],
    column: [0, whole],
    rack: [0, whole],
    shelf: [0, whole],
    bin: [0, whole],
  });

  constructor() {
    if (this.bin) void this.loadPlace(this.bin.id);
  }

  /** The list does not say where a shelf stands. */
  private async loadPlace(id: number) {
    this.saving.set(true);
    try {
      const bin = await this.api.bin(id);
      for (const part of PLACE) this.form.controls[part].setValue(bin[part]);
      this.saving.set(false);
    } catch {
      // Saving without the numbers would set them to 0. The interceptor has shown the error.
      this.dialog.close();
    }
  }

  protected async save() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const bin = this.form.getRawValue();
    bin.binName = bin.binName.trim();
    try {
      await (this.bin ? this.api.changeBin(this.bin.id, bin) : this.api.addBin(bin));
      this.dialog.close(bin.binName);
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
      this.saving.set(false);
    }
  }
}
