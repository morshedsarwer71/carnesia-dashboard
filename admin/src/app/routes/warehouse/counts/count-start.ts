import { Component, inject, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { WarehouseApi } from '../warehouse.api';

/** Starts the count of a store. Closes with the code of the new count. */
@Component({
  selector: 'app-count-start',
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatSelectModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ 'count.add' | translate }}</h2>
    <mat-dialog-content>
      <p>{{ 'count.how' | translate }}</p>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'stock.store' | translate }}</mat-label>
        <mat-select [value]="storeId()" (valueChange)="storeId.set($event)">
          @if (stores.hasValue()) {
            @for (store of stores.value(); track store.storeId) {
              <mat-option [value]="store.storeId">{{ store.storeName }}</mat-option>
            }
          }
        </mat-select>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>{{ 'cancel' | translate }}</button>
      <button matButton="filled" type="button" [disabled]="saving() || !storeId()" (click)="save()">
        {{ 'count.start' | translate }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    p {
      margin: 0 0 16px;
    }

    mat-form-field {
      width: 100%;
    }
  `,
})
export class CountStart {
  private readonly api = inject(WarehouseApi);
  private readonly dialog = inject<MatDialogRef<CountStart, string>>(MatDialogRef);
  private readonly ownStore = inject(AuthService).user()?.storeName;

  protected readonly stores = resource({ loader: this.api.stores });
  protected readonly storeId = linkedSignal(() => {
    const stores = this.stores.hasValue() ? this.stores.value() : [];
    return stores.find(x => x.storeName === this.ownStore)?.storeId ?? null;
  });
  protected readonly saving = signal(false);

  protected async save() {
    this.saving.set(true);
    try {
      this.dialog.close(await this.api.addCount(this.storeId()!));
    } catch {
      // The interceptor has shown and logged the error.
      this.saving.set(false);
    }
  }
}
