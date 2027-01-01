import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { TakaPipe } from '@shared/taka.pipe';
import { RunsApi, Visit } from './runs.api';

/** One run: the delivery man works through it on his phone, and the office closes it. */
@Component({
  selector: 'app-run',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  styleUrl: '../../shared/details.scss',
  styles: `
    .visits {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
      gap: var(--gap);
      align-items: start;
    }

    .head {
      justify-content: space-between;
    }

    .head a {
      color: inherit;
    }

    .money {
      font-size: 20px;
    }

    .wrong {
      color: var(--c3);
    }

    .visits .buttons {
      margin-top: 4px;
    }
  `,
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (details(); as all) {
      @let run = all.run;
      <div class="top">
        <a matButton routerLink="/deliveries/runs">
          <mat-icon svgIcon="arrow_back" />
          {{ 'run.title' | translate }}
        </a>
        @if (office && !run.closedAt) {
          <button matButton="filled" type="button" [disabled]="left() > 0" (click)="close()">
            {{ 'run.close' | translate }}
          </button>
        }
      </div>

      <section class="card">
        <h2>{{ run.deliveryMan }} · {{ run.code }}</h2>
        <dl>
          <div>
            <dt>{{ 'courier.sent_at' | translate }}</dt>
            <dd>{{ run.sentAt | date: 'dd/MM/yyyy, h:mm a' }}</dd>
          </div>
          <div>
            <dt>{{ 'menu.orders' | translate }}</dt>
            <dd>
              {{ 'run.delivered_of' | translate: { done: run.delivered, all: run.orders } }}
              @if (run.failed) {
                · {{ 'run.failed_count' | translate: { count: run.failed } }}
              }
            </dd>
          </div>
          <div>
            <dt>{{ 'order.to_collect' | translate }}</dt>
            <dd>{{ run.toCollect | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'run.collected' | translate }}</dt>
            <dd>
              <strong>{{ run.collected | taka }}</strong>
            </dd>
          </div>
          @if (run.closedAt) {
            <div>
              <dt>{{ 'run.received' | translate }}</dt>
              <dd [class.wrong]="run.cashReceived !== run.collected">
                {{ run.cashReceived | taka }}
              </dd>
            </div>
            <div>
              <dt>{{ 'run.closed_at' | translate }}</dt>
              <dd>
                {{ run.closedAt | date: 'dd/MM/yyyy, h:mm a' }}
                <br />
                <span class="muted">{{ all.closedBy }}</span>
              </dd>
            </div>
          }
        </dl>
        @if (all.closeNote) {
          <p>{{ all.closeNote }}</p>
        }
        @if (office && !run.closedAt && left()) {
          <p class="muted">{{ 'run.close_hint' | translate: { count: left() } }}</p>
        }
      </section>

      <div class="visits">
        @for (visit of all.visits; track visit.orderCode) {
          <section class="card">
            <div class="head">
              <strong>{{ visit.customerName }}</strong>
              @if (office) {
                <a [routerLink]="['/orders', visit.orderCode]">{{ visit.orderCode }}</a>
              } @else {
                <span class="muted">{{ visit.orderCode }}</span>
              }
            </div>
            <p>{{ visit.address }}</p>
            @if (visit.instructions) {
              <p class="muted">{{ visit.instructions }}</p>
            }
            <p class="money">
              @if (visit.doneAt) {
                {{ visit.collected | taka }}
              } @else if (visit.toCollect) {
                {{ 'order.to_collect' | translate }}: {{ visit.toCollect | taka }}
              } @else {
                {{ 'run.paid' | translate }}
              }
            </p>
            @if (visit.doneAt) {
              <p [class.wrong]="!visit.isDelivered">
                {{ (visit.isDelivered ? 'order.step_delivered' : 'run.failed') | translate }}
                <span class="muted">{{ visit.doneAt | date: 'dd/MM, h:mm a' }}</span>
              </p>
              @if (visit.note) {
                <p class="muted">{{ visit.note }}</p>
              }
            } @else {
              <div class="buttons">
                <a matButton="outlined" [href]="'tel:' + visit.phoneNumber">
                  <mat-icon svgIcon="call" />
                  {{ 'run.call' | translate }}
                </a>
                <a matButton="outlined" target="_blank" rel="noopener" [href]="mapOf(visit)">
                  <mat-icon svgIcon="place" />
                  {{ 'run.map' | translate }}
                </a>
              </div>
              <div class="buttons">
                <button matButton="filled" type="button" (click)="deliver(visit)">
                  {{ 'run.deliver' | translate }}
                </button>
                <button matButton="outlined" type="button" (click)="fail(visit)">
                  {{ 'run.fail' | translate }}
                </button>
              </div>
            }
          </section>
        }
      </div>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
})
export class Run {
  private readonly api = inject(RunsApi);
  private readonly messages = inject(MessageService);
  private readonly records = inject(Records);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly office = inject(AuthService).can('orders.dispatch');
  protected readonly data = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.one(params),
  });
  protected readonly problem = problemOfResource(this.data);
  protected readonly details = computed(() =>
    this.data.hasValue() ? this.data.value() : undefined
  );
  protected readonly left = computed(
    () => this.details()?.visits.filter(x => !x.doneAt).length ?? 0
  );

  protected mapOf = (visit: Visit) =>
    'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(visit.address);

  protected async deliver(visit: Visit) {
    const saved = await this.records.edit({
      title: 'run.ask_deliver',
      params: { name: visit.customerName },
      fields: [
        {
          key: 'collected',
          label: 'run.got',
          kind: 'number',
          required: true,
          min: 0,
          max: visit.toCollect,
        },
        {
          key: 'note',
          label: 'run.why_less',
          kind: 'long',
          required: true,
          maxLength: 500,
          when: x => x.collected < visit.toCollect,
        },
      ],
      value: { collected: visit.toCollect, note: '' },
      save: x => this.api.deliver(this.code(), visit.orderCode, x),
    });
    if (saved) this.done('order.done_deliver', visit.orderCode);
  }

  protected async fail(visit: Visit) {
    const saved = await this.records.edit({
      title: 'run.ask_fail',
      params: { name: visit.customerName },
      fields: [{ key: 'text', label: 'run.reason', kind: 'long', required: true, maxLength: 500 }],
      value: { text: '' },
      save: x => this.api.fail(this.code(), visit.orderCode, x.text),
    });
    if (saved) this.done('run.done_fail', visit.orderCode);
  }

  protected async close() {
    const { collected, failed } = this.details()!.run;
    const saved = await this.records.edit({
      title: failed ? 'run.ask_close_failed' : 'run.close',
      params: { count: failed },
      fields: [
        { key: 'cashReceived', label: 'run.received', kind: 'number', required: true, min: 0 },
        {
          key: 'note',
          label: 'run.why_other',
          kind: 'long',
          required: true,
          maxLength: 500,
          when: x => x.cashReceived !== collected,
        },
      ],
      value: { cashReceived: collected, note: '' },
      save: x => this.api.close(this.code(), x),
    });
    if (saved) this.done('run.done_close', this.code());
  }

  private done(text: string, code: string) {
    this.messages.done(text, { code });
    this.data.reload();
  }
}
