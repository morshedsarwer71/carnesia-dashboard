import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { TakaPipe } from '@shared/taka.pipe';
import { PosApi } from '../pos.api';

/** The customers who still have to pay, the longest first. */
@Component({
  selector: 'app-due-list',
  imports: [
    DatePipe,
    RouterLink,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  template: `
    <div class="toolbar">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
        <mat-icon matPrefix svgIcon="search" />
        <input
          #box
          matInput
          type="search"
          [attr.aria-label]="'due.search' | translate"
          [placeholder]="'due.search' | translate"
          [value]="text()"
          (input)="list.search(box.value)"
        />
      </mat-form-field>
    </div>

    @if (list.problem()) {
      <app-load-problem [text]="list.problem()" (again)="list.reload()" />
    } @else if (list.empty()) {
      <div class="empty">
        <mat-icon svgIcon="people" />
        <p>{{ (text() ? 'due.none_found' : 'due.none_yet') | translate }}</p>
      </div>
    } @else {
      <div class="table-box" [class.loading]="list.loading()" [attr.aria-busy]="list.loading()">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'order.customer' | translate }}</th>
              <th class="wide-only number">{{ 'due.bills' | translate }}</th>
              <th>{{ 'due.since' | translate }}</th>
              <th class="number">{{ 'due.title' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.rows(); track row.customerId) {
              <tr>
                <td>
                  <a class="code" [routerLink]="['/pos/dues', row.customerId]">
                    <strong>{{ row.name }}</strong>
                    <br />
                    <span class="muted">{{ row.phone }}</span>
                  </a>
                </td>
                <td class="wide-only number">{{ row.bills }}</td>
                <td>{{ row.since | date: 'dd/MM/yyyy' }}</td>
                <td class="number">{{ row.owes | taka }}</td>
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
export class DueList {
  readonly text = input('', { transform: asText });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly list = new PagedList(
    inject(PosApi).debtors(
      computed(() => ({ text: this.text(), page: this.page(), pageSize: this.size() }))
    ),
    this.page,
    this.size
  );
}
