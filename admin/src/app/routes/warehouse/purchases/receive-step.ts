import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { WarehouseApi } from '../warehouse.api';
import { PurchaseProgress } from '../warehouse.models';
import { StepLine, amountOf, isWrong, linesFor } from './quantities';

/** Counts what a delivery brought. What is missing can come with a later one. */
@Component({
  selector: 'app-receive-step',
  imports: [MatButtonModule, MatCheckboxModule, TranslatePipe],
  template: `
    <h2>{{ 'receive.title' | translate }}</h2>
    <p class="muted">{{ 'receive.hint' | translate }}</p>
    @for (line of lines(); track line.code) {
      <div class="line">
        <div class="what">
          {{ line.name }}
          <small class="muted">
            {{ line.sku }} · {{ 'receive.left' | translate: { count: line.left } }}
          </small>
        </div>
        <label>
          {{ 'purchase.good' | translate }}
          <input
            #good
            type="number"
            inputmode="numeric"
            min="0"
            [max]="line.left"
            [class.wrong]="isWrong(line)"
            [value]="line.amount"
            (input)="change(line.code, { amount: amountOf(good.value) })"
          />
        </label>
        <label>
          {{ 'purchase.damaged' | translate }}
          <input
            #damaged
            type="number"
            inputmode="numeric"
            min="0"
            [max]="line.left"
            [class.wrong]="isWrong(line)"
            [value]="line.damaged"
            (input)="change(line.code, { damaged: amountOf(damaged.value) })"
          />
        </label>
      </div>
    }
    @if (wrong()) {
      <p class="wrong-text" role="alert">{{ 'receive.wrong' | translate }}</p>
    } @else if (missing() > 0) {
      <mat-checkbox [checked]="last()" (change)="last.set($event.checked)">
        {{ 'receive.last' | translate: { count: missing() } }}
      </mat-checkbox>
    }
    <div class="buttons">
      <button
        matButton="filled"
        type="button"
        [disabled]="saving() || wrong() || (count() === 0 && !closing())"
        (click)="save()"
      >
        {{ (saving() ? 'form.saving' : 'receive.save') | translate: { count: count() } }}
      </button>
    </div>
  `,
  styleUrl: '../../../shared/lines.scss',
})
export class ReceiveStep {
  private readonly api = inject(WarehouseApi);
  private readonly messages = inject(MessageService);

  readonly order = input.required<PurchaseProgress>();
  readonly changed = output();

  protected readonly lines = linkedSignal(() => linesFor(this.order().items, 'arrival'));
  protected readonly wrong = computed(() => this.lines().some(isWrong));
  protected readonly count = computed(() =>
    this.lines().reduce((sum, x) => sum + (x.amount ?? 0) + (x.damaged ?? 0), 0)
  );
  protected readonly missing = computed(
    () => this.lines().reduce((sum, x) => sum + x.left, 0) - this.count()
  );
  /** The user says that nothing more will come. */
  protected readonly last = signal(false);
  protected readonly closing = computed(() => this.last() && this.missing() > 0);
  protected readonly saving = signal(false);
  protected readonly amountOf = amountOf;
  protected readonly isWrong = isWrong;

  protected change(code: string, change: Partial<StepLine>) {
    this.lines.update(all => all.map(x => (x.code === code ? { ...x, ...change } : x)));
  }

  protected async save() {
    this.saving.set(true);
    const items = this.lines()
      .map(x => ({ productCode: x.code, good: x.amount!, damaged: x.damaged! }))
      .filter(x => x.good + x.damaged > 0);
    try {
      await this.api.receive(this.order().poCode, { items, nothingMoreComes: this.closing() });
      this.messages.done('receive.saved');
      this.changed.emit();
    } catch {
      // The interceptor has shown and logged the error. What was typed stays on the page.
    }
    this.saving.set(false);
  }
}
