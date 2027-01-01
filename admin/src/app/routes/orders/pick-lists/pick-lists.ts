import { DatePipe } from '@angular/common';
import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { OrdersApi } from '../orders.api';

/** The orders that are packed together. Opens with the lists that still have something to pack. */
@Component({
  selector: 'app-pick-lists',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    TranslatePipe,
    LoadProblem,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  template: `
    <div>
      <a matButton routerLink="/orders" [queryParams]="{ step: 'verified' }">
        <mat-icon svgIcon="arrow_back" />
        {{ 'order.all' | translate }}
      </a>
    </div>
    <nav class="tabs" [attr.aria-label]="'pick.title' | translate">
      @for (tab of tabs; track tab.text) {
        <a
          routerLink="/orders/pick-lists"
          [queryParams]="{ all: tab.all || null }"
          [class.on]="tab.all === all()"
          [attr.aria-current]="tab.all === all() ? 'page' : null"
        >
          {{ tab.text | translate }}
        </a>
      }
    </nav>

    @if (list.problem()) {
      <app-load-problem [text]="list.problem()" (again)="list.reload()" />
    } @else if (list.empty()) {
      <div class="empty">
        <mat-icon svgIcon="inventory_2" />
        <p>{{ (all() ? 'pick.none_yet' : 'pick.none_open') | translate }}</p>
      </div>
    } @else {
      <div class="table-box" [class.loading]="list.loading()" [attr.aria-busy]="list.loading()">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'pick.one' | translate }}</th>
              <th class="wide-only">{{ 'purchase.created_by' | translate }}</th>
              <th class="number">{{ 'pick.packed_of' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.rows(); track row.code) {
              <tr>
                <td>
                  <a class="code" [routerLink]="['/orders/pick-lists', row.code]">
                    <strong>{{ row.code }}</strong>
                    <br />
                    <span class="muted">{{ row.createdAt | date: 'dd/MM/yyyy, h:mm a' }}</span>
                  </a>
                </td>
                <td class="wide-only">{{ row.createdBy }}</td>
                <td class="number">{{ row.packedOrders }} / {{ row.orders }}</td>
              </tr>
            }
          </tbody>
        </table>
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
    .code {
      display: block;
      padding: 10px 0;
      color: inherit;
    }
  `,
})
export class PickLists {
  private readonly api = inject(OrdersApi);

  readonly all = input(false, { transform: booleanAttribute });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly tabs = [
    { all: false, text: 'pick.open' },
    { all: true, text: 'order.step_all' },
  ];
  protected readonly list = new PagedList(
    this.api.pickLists(
      computed(() => ({ open: String(!this.all()), page: this.page(), pageSize: this.size() }))
    ),
    this.page,
    this.size
  );
}
