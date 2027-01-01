import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { TakaPipe } from '@shared/taka.pipe';
import { RunsApi } from './runs.api';

/** The office sees all delivery men here, and each of them only himself. */
@Component({
  selector: 'app-run-list',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonToggleModule,
    MatIconModule,
    MatPaginatorModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  template: `
    <div class="toolbar">
      <mat-button-toggle-group
        hideSingleSelectionIndicator
        [attr.aria-label]="'run.title' | translate"
        [value]="done()"
        (valueChange)="list.filter({ done: $event || null })"
      >
        <mat-button-toggle [value]="false">{{ 'run.out' | translate }}</mat-button-toggle>
        <mat-button-toggle [value]="true">{{ 'run.back' | translate }}</mat-button-toggle>
      </mat-button-toggle-group>
      @if (office) {
        <span class="muted">{{ 'run.about' | translate }}</span>
      }
    </div>

    @if (list.problem()) {
      <app-load-problem [text]="list.problem()" (again)="list.reload()" />
    } @else if (list.empty()) {
      <div class="empty">
        <mat-icon svgIcon="local_shipping" />
        <p>{{ (done() ? 'run.none_back' : 'run.none_out') | translate }}</p>
      </div>
    } @else {
      <div class="runs" [class.loading]="list.loading()" [attr.aria-busy]="list.loading()">
        @for (run of list.rows(); track run.code) {
          <a class="card" [routerLink]="['/deliveries/runs', run.code]">
            <div class="head">
              <strong>{{ run.deliveryMan }}</strong>
              <span class="muted">{{ run.code }}</span>
            </div>
            <p class="muted">{{ run.sentAt | date: 'dd/MM/yyyy, h:mm a' }}</p>
            <progress
              [max]="run.orders"
              [value]="run.delivered + run.failed"
              [attr.aria-label]="'run.visited' | translate"
            ></progress>
            <p>
              {{ 'run.delivered_of' | translate: { done: run.delivered, all: run.orders } }}
              @if (run.failed) {
                · {{ 'run.failed_count' | translate: { count: run.failed } }}
              }
            </p>
            <p>
              {{ 'run.collected' | translate }}:
              <strong>{{ run.collected | taka }}</strong>
              @if (!run.closedAt) {
                <span class="muted">/ {{ run.toCollect | taka }}</span>
              } @else if (run.cashReceived !== run.collected) {
                <br />
                <span class="wrong">
                  {{ 'run.received' | translate }}: {{ run.cashReceived | taka }}
                </span>
              }
            </p>
          </a>
        }
      </div>
      <mat-paginator
        [length]="list.total()"
        [pageIndex]="page() - 1"
        [pageSize]="size()"
        [pageSizeOptions]="[25, 50, 100]"
        (page)="list.turn($event)"
      />
    }
  `,
  styles: `
    .runs {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
      gap: var(--gap);
    }

    .card {
      color: inherit;
      text-decoration: none;
    }

    .head {
      display: flex;
      gap: 8px;
      justify-content: space-between;
    }

    p {
      margin: 0;
    }

    progress {
      width: 100%;
      accent-color: var(--c1);
    }

    .wrong {
      color: var(--c3);
    }
  `,
})
export class RunList {
  private readonly api = inject(RunsApi);

  /** From the address: the runs that are over. */
  readonly done = input(false, { transform: (x?: unknown) => x === true || x === 'true' });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly office = inject(AuthService).can('orders.dispatch');
  protected readonly list = new PagedList(
    this.api.list(
      computed(() => ({ open: !this.done(), page: this.page(), pageSize: this.size() }))
    ),
    this.page,
    this.size
  );
}
