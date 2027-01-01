import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Approvals, ArrivalShelf } from '@shared/approvals';
import { LoadProblem } from '@shared/load-problem';
import { WarehouseApi } from '../warehouse/warehouse.api';
import { BinLine } from '../warehouse/warehouse.models';

/** The one shelf of each store where goods go that arrive without an approval. */
@Component({
  selector: 'app-arrival-shelf-form',
  imports: [MatFormFieldModule, MatSelectModule, TranslatePipe, LoadProblem],
  template: `
    <h2>{{ 'approval.shelves' | translate }}</h2>
    <p class="muted">{{ 'approval.shelves_about' | translate }}</p>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (data.hasValue()) {
      @for (shelf of data.value().shelves; track shelf.storeId) {
        @let bins = binsOf(shelf);
        @if (bins.length) {
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ shelf.storeName }}</mat-label>
            <mat-select
              [value]="shelf.binId"
              [disabled]="busy()"
              (valueChange)="choose(shelf, $event)"
            >
              @for (bin of bins; track bin.id) {
                <mat-option [value]="bin.id">{{ bin.binName }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        } @else {
          <p>{{ 'approval.no_shelf' | translate: { store: shelf.storeName } }}</p>
        }
      }
    }
  `,
  styles: `
    h2,
    p {
      margin: 0;
    }

    mat-form-field {
      max-width: 340px;
    }
  `,
})
export class ArrivalShelfForm {
  private readonly api = inject(Approvals);
  private readonly warehouse = inject(WarehouseApi);
  private readonly messages = inject(MessageService);

  protected readonly data = resource({
    loader: async () => {
      const shelves = await this.api.shelves();
      const bins = await Promise.all(shelves.map(x => this.warehouse.openBins(x.storeId)));
      return { shelves, bins: bins.flat() };
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly busy = signal(false);

  protected binsOf = (shelf: ArrivalShelf): BinLine[] =>
    this.data.hasValue() ? this.data.value().bins.filter(x => x.storeId === shelf.storeId) : [];

  protected async choose(shelf: ArrivalShelf, binId: number) {
    if (binId === shelf.binId) return;
    this.busy.set(true);
    try {
      await this.api.chooseShelf(shelf.storeId, binId);
      const bin = this.binsOf(shelf).find(x => x.id === binId)!.binName;
      this.messages.done('approval.shelf_saved', { store: shelf.storeName, bin });
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.data.reload();
  }
}
