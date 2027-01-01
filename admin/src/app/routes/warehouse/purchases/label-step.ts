import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { WarehouseApi } from '../warehouse.api';
import { PurchaseProgress } from '../warehouse.models';
import { StepLine, amountOf, isWrong, linesFor } from './quantities';

/** Makes the labels for the pieces that arrived, then leads to the printer. */
@Component({
  selector: 'app-label-step',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  template: `
    <h2>{{ 'label.make' | translate }}</h2>
    <p class="muted">{{ 'label.hint' | translate }}</p>
    @for (line of lines(); track line.code) {
      <div class="line">
        <div class="what">
          {{ line.name }}
          <small class="muted">
            {{ line.sku }} · {{ 'label.left' | translate: { count: line.left } }}
          </small>
          <small class="muted">{{ 'labels.kind_' + line.scanBy | translate }}</small>
        </div>
        <label>
          {{ 'label.count' | translate }}
          <input
            #amount
            type="number"
            inputmode="numeric"
            min="0"
            [max]="line.left"
            [class.wrong]="isWrong(line)"
            [value]="line.amount"
            (input)="change(line.code, { amount: amountOf(amount.value) })"
          />
        </label>
        <label class="day">
          {{ 'label.expiry' | translate }}
          <input
            #expiry
            type="date"
            [value]="line.expiry"
            (input)="change(line.code, { expiry: expiry.value })"
          />
        </label>
        <label>
          {{ 'label.lot' | translate }}
          <input
            #lot
            type="text"
            maxlength="50"
            autocomplete="off"
            [value]="line.lot"
            (input)="change(line.code, { lot: lot.value })"
          />
        </label>
      </div>
    }
    <div class="buttons">
      <button
        matButton="filled"
        type="button"
        [disabled]="saving() || wrong() || count() === 0"
        (click)="save()"
      >
        <mat-icon svgIcon="print" />
        {{ (saving() ? 'form.saving' : 'label.save') | translate: { count: count() } }}
      </button>
    </div>
  `,
  styleUrl: '../../../shared/lines.scss',
})
export class LabelStep {
  private readonly api = inject(WarehouseApi);
  private readonly router = inject(Router);

  readonly order = input.required<PurchaseProgress>();

  protected readonly lines = linkedSignal(() => linesFor(this.order().items, 'labels'));
  protected readonly wrong = computed(() => this.lines().some(isWrong));
  protected readonly count = computed(() =>
    this.lines().reduce((sum, x) => sum + (x.amount ?? 0), 0)
  );
  protected readonly saving = signal(false);
  protected readonly amountOf = amountOf;
  protected readonly isWrong = isWrong;

  protected change(code: string, change: Partial<StepLine>) {
    this.lines.update(all => all.map(x => (x.code === code ? { ...x, ...change } : x)));
  }

  protected async save() {
    this.saving.set(true);
    const code = this.order().poCode;
    const labels = this.lines()
      .filter(x => x.amount)
      .map(x => ({
        productCode: x.code,
        quantity: x.amount!,
        expiryDate: x.expiry || null,
        lotNumber: x.lot.trim() || null,
      }));
    try {
      const sets = await this.api.makeLabels(code, labels);
      await this.router.navigate(['/print/labels', code], {
        queryParams: { sets: sets.join(',') },
      });
    } catch {
      // The interceptor has shown and logged the error. What was typed stays on the page.
    }
    this.saving.set(false);
  }
}
