import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { TakaPipe } from '@shared/taka.pipe';
import { AccountsApi, OpenLine, Source } from './accounts.api';
import { Receipts } from './receipts';

/** The orders or bills whose money one courier or store still has. The ones it pays now are ticked. */
@Component({
  selector: 'app-open-money',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  template: `
    <div class="top">
      <a matButton routerLink="/accounts/collect">
        <mat-icon svgIcon="arrow_back" />
        {{ 'money.collect' | translate }}
      </a>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (data.hasValue()) {
      @let holder = data.value().holder;
      <section class="card">
        <h2>{{ holder.name }}</h2>
        <dl>
          <div>
            <dt>{{ 'money.open' | translate }}</dt>
            <dd>{{ holder.amount | taka }}</dd>
          </div>
          <div>
            <dt>{{ (isCourier() ? 'menu.orders' : 'due.bills') | translate }}</dt>
            <dd>{{ holder.count }}</dd>
          </div>
        </dl>
        @if (holder.count > lines().length) {
          <p class="muted">{{ 'money.first_lines' | translate: { count: lines().length } }}</p>
        }
      </section>
      @if (lines().length) {
        <div class="toolbar">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
            <mat-icon matPrefix svgIcon="search" />
            <input
              #box
              matInput
              type="search"
              [attr.aria-label]="'money.find' | translate"
              [placeholder]="'money.find' | translate"
              [value]="text()"
              (input)="text.set(box.value)"
            />
          </mat-form-field>
          <span class="muted">{{ hint() | translate }}</span>
        </div>
        <div class="table-box">
          <table class="table">
            <thead>
              <tr>
                <th class="tick">
                  <mat-checkbox
                    [aria-label]="'money.all' | translate"
                    [checked]="allShown()"
                    [indeterminate]="!allShown() && ticked().size > 0"
                    (change)="tickShown($event.checked)"
                  />
                </th>
                <th>{{ (isCourier() ? 'order.one' : 'bill.one') | translate }}</th>
                <th class="wide-only">{{ 'order.customer' | translate }}</th>
                <th class="number">{{ 'money.amount' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (line of shown(); track line.code) {
                <tr>
                  <td class="tick">
                    <mat-checkbox
                      [aria-label]="line.code"
                      [checked]="ticked().has(line.code)"
                      (change)="tick(line, $event.checked ? line.amount : null)"
                    />
                  </td>
                  <td>
                    <strong>{{ line.code }}</strong>
                    <br />
                    <span class="muted">
                      {{ line.day | date: 'dd/MM/yyyy' }}
                      @if (line.detail) {
                        · {{ line.detail }}
                      }
                    </span>
                  </td>
                  <td class="wide-only">{{ line.customerName }}</td>
                  <td class="number">
                    @if (isCourier() && ticked().has(line.code)) {
                      <input
                        #amount
                        type="number"
                        inputmode="decimal"
                        step="any"
                        min="0"
                        [max]="line.amount"
                        [class.wrong]="isWrong(line)"
                        [attr.aria-label]="'money.amount' | translate"
                        [value]="ticked().get(line.code)"
                        (input)="tick(line, amount.valueAsNumber || 0)"
                      />
                      <br />
                      <span class="muted">/ {{ line.amount | taka }}</span>
                    } @else {
                      {{ line.amount | taka }}
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="bar card">
          <span>
            {{ 'money.chosen' | translate: { count: ticked().size } }}
            <strong>{{ total() | taka }}</strong>
          </span>
          <button
            matButton="filled"
            type="button"
            [disabled]="ticked().size === 0 || wrong() || total() < 0"
            (click)="settle()"
          >
            {{ 'money.take' | translate }}
          </button>
        </div>
      } @else {
        <p class="muted">{{ 'money.all_came' | translate }}</p>
      }
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: '../../shared/details.scss',
  styles: `
    .tick {
      width: 48px;
      padding-inline: 4px 0;
    }

    td input {
      width: 110px;
      height: var(--control);
      padding: 0 10px;
      font: inherit;
      font-size: 16px;
      color: var(--ink);
      text-align: end;
      background: var(--pan);
      border: 1px solid var(--line);
      border-radius: min(var(--radius), 8px);

      &.wrong {
        border: 2px solid var(--c3);
      }
    }

    .bar {
      position: sticky;
      bottom: 0;
      z-index: 1;
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      align-items: center;
      justify-content: space-between;
    }
  `,
})
export class OpenMoney {
  private readonly api = inject(AccountsApi);
  private readonly receipts = inject(Receipts);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  /** From the address. */
  readonly source = input.required<Source>();
  readonly id = input.required<string>();

  protected readonly data = resource({
    params: () => ({ source: this.source(), id: this.id() }),
    loader: ({ params }) => this.api.open(params.source, params.id),
  });
  protected readonly problem = problemOfResource(this.data);
  protected readonly isCourier = computed(() => this.source() === 'couriers');
  protected readonly hint = computed(() => `money.hint_${this.source()}`);
  protected readonly lines = computed(() => (this.data.hasValue() ? this.data.value().lines : []));
  protected readonly text = signal('');
  protected readonly shown = computed(() => {
    const text = this.text().trim().toLowerCase();
    return this.lines().filter(x =>
      [x.code, x.detail, x.customerName].some(y => y?.toLowerCase().includes(text))
    );
  });
  /** The chosen orders or bills, each with what is paid for it now. */
  protected readonly ticked = linkedSignal<unknown, ReadonlyMap<string, number>>({
    source: this.lines,
    computation: () => new Map(),
  });
  protected readonly allShown = computed(
    () => this.shown().length > 0 && this.shown().every(x => this.ticked().has(x.code))
  );
  protected readonly total = computed(
    () => Math.round([...this.ticked().values()].reduce((x, y) => x + y, 0) * 100) / 100
  );
  protected readonly wrong = computed(() => this.lines().some(x => this.isWrong(x)));

  /** A courier may pay a part of an order, and a store always pays a whole bill. */
  protected isWrong(line: OpenLine) {
    const amount = this.ticked().get(line.code);
    return this.isCourier() && amount !== undefined && (amount <= 0 || amount > line.amount);
  }

  protected tick(line: OpenLine, amount: number | null) {
    const now = new Map(this.ticked());
    if (amount === null) now.delete(line.code);
    else now.set(line.code, amount);
    this.ticked.set(now);
  }

  protected tickShown(on: boolean) {
    const now = new Map(this.ticked());
    for (const line of this.shown())
      if (!on) now.delete(line.code);
      else if (!now.has(line.code)) now.set(line.code, line.amount);
    this.ticked.set(now);
  }

  protected async settle() {
    const lines = [...this.ticked()].map(([code, amount]) => ({ code, amount }));
    let number = '';
    const saved = await this.receipts.ask('money.take', this.total(), async receipt => {
      number = await this.api.settle(this.source(), this.id(), { ...receipt, lines });
    });
    if (!saved) return;
    this.messages.done('money.saved');
    void this.router.navigate(['/accounts/settlements', number.replaceAll('"', '')]);
  }
}
