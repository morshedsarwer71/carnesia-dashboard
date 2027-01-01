import { Component, computed, inject, input, model, resource } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { WarehouseApi } from './warehouse.api';

/** Chooses a shelf of one store that has room. */
@Component({
  selector: 'app-bin-select',
  imports: [MatFormFieldModule, MatSelectModule, TranslatePipe],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ 'shelf.choose' | translate }}</mat-label>
      <mat-select [value]="binId()" (valueChange)="binId.set($event)">
        @if (bins.hasValue()) {
          @for (bin of bins.value(); track bin.id) {
            <mat-option [value]="bin.id">
              {{ bin.binName }}
              ({{ 'shelf.room' | translate: { count: bin.capacity - bin.currentStock } }})
            </mat-option>
          }
        }
      </mat-select>
    </mat-form-field>
    @if (bins.hasValue() && bins.value().length === 0) {
      <p>{{ 'shelf.none' | translate }}</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 8px;
      max-width: 340px;
    }

    p {
      margin: 0;
      color: var(--c3);
    }
  `,
})
export class BinSelect {
  private readonly api = inject(WarehouseApi);

  readonly storeId = input<number>();
  readonly binId = model<number | null>(null);

  protected readonly bins = resource({
    params: () => this.storeId(),
    loader: ({ params }) => this.api.freeBins(params),
  });
  /** The chosen one, while it still has room. */
  readonly bin = computed(() =>
    this.bins.hasValue() ? this.bins.value().find(x => x.id === this.binId()) : undefined
  );
  /** Reads again how much room there is. */
  reload = () => this.bins.reload();
}
