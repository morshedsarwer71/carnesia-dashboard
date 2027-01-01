import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { TakaPipe } from '@shared/taka.pipe';
import { AccountsApi } from './accounts.api';

/** The money that couriers and stores have handed over, newest first. */
@Component({
  selector: 'app-settlement-list',
  imports: [
    DatePipe,
    RouterLink,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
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
          [attr.aria-label]="'money.search' | translate"
          [placeholder]="'money.search' | translate"
          [value]="text()"
          (input)="list.search(box.value)"
        />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'money.from' | translate }}</mat-label>
        <mat-select
          [value]="source()"
          (selectionChange)="list.filter({ source: $event.value || null })"
        >
          <mat-option value="">{{ 'report.all' | translate }}</mat-option>
          <mat-option value="couriers">{{ 'money.from_couriers' | translate }}</mat-option>
          <mat-option value="stores">{{ 'money.from_stores' | translate }}</mat-option>
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.show' | translate }}</mat-label>
        <mat-select
          [value]="open()"
          (selectionChange)="list.filter({ open: $event.value || null })"
        >
          <mat-option value="">{{ 'report.all' | translate }}</mat-option>
          <mat-option value="true">{{ 'money.not_all' | translate }}</mat-option>
        </mat-select>
      </mat-form-field>
    </div>

    @if (list.problem()) {
      <app-load-problem [text]="list.problem()" (again)="list.reload()" />
    } @else if (list.empty()) {
      <div class="empty">
        <mat-icon svgIcon="account_balance" />
        <p>{{ 'money.none' | translate }}</p>
      </div>
    } @else {
      <div class="table-box" [class.loading]="list.loading()" [attr.aria-busy]="list.loading()">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'money.from' | translate }}</th>
              <th class="wide-only number">{{ 'money.charge' | translate }}</th>
              <th class="number">{{ 'money.received' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.rows(); track row.code) {
              <tr>
                <td>
                  <a class="bin" [routerLink]="['/accounts/settlements', row.code]">
                    <strong>{{ row.holderName }}</strong>
                    <br />
                    <span class="muted">{{ row.code }} · {{ row.day | date: 'dd/MM/yyyy' }}</span>
                  </a>
                </td>
                <td class="wide-only number">{{ row.charge | taka }}</td>
                <td class="number">
                  {{ row.received | taka }}
                  @if (row.left > 0) {
                    <br />
                    <span class="muted">{{ 'money.left' | translate }} {{ row.left | taka }}</span>
                  }
                </td>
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
  styleUrl: '../../shared/details.scss',
})
export class SettlementList {
  private readonly api = inject(AccountsApi);

  readonly text = input('', { transform: asText });
  readonly source = input('', { transform: asText });
  readonly open = input('', { transform: asText });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly list = new PagedList(
    this.api.settlements(
      computed(() => ({
        text: this.text(),
        ...(this.source() && { source: this.source() }),
        open: this.open() === 'true',
        page: this.page(),
        pageSize: this.size(),
      }))
    ),
    this.page,
    this.size
  );
}
