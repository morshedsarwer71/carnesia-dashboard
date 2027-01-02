import { Component, computed, inject, input } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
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
import { AccountsApi } from './accounts.api';

/** What the merchant owes its vendors, the highest first. */
@Component({
  selector: 'app-vendor-balances',
  imports: [
    RouterLink,
    MatButtonToggleModule,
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
          [attr.aria-label]="'vendor.search' | translate"
          [placeholder]="'vendor.search' | translate"
          [value]="text()"
          (input)="list.search(box.value)"
        />
      </mat-form-field>
      <mat-button-toggle-group
        hideSingleSelectionIndicator
        [attr.aria-label]="'report.show' | translate"
        [value]="show()"
        (valueChange)="list.filter({ show: $event || null })"
      >
        <mat-button-toggle value="">{{ 'money.unpaid' | translate }}</mat-button-toggle>
        <mat-button-toggle value="due">{{ 'money.due' | translate }}</mat-button-toggle>
        <mat-button-toggle value="all">{{ 'report.all' | translate }}</mat-button-toggle>
      </mat-button-toggle-group>
    </div>

    @if (list.problem()) {
      <app-load-problem [text]="list.problem()" (again)="list.reload()" />
    } @else if (list.empty()) {
      <div class="empty">
        <mat-icon svgIcon="account_balance" />
        <p>{{ (text() ? 'vendor.none_found' : 'money.owe_nobody') | translate }}</p>
      </div>
    } @else {
      <div class="table-box" [class.loading]="list.loading()" [attr.aria-busy]="list.loading()">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'vendor.one' | translate }}</th>
              <th class="wide-only number">{{ 'money.goods' | translate }}</th>
              <th class="wide-only number">{{ 'money.returned' | translate }}</th>
              <th class="wide-only number">{{ 'money.paid' | translate }}</th>
              <th class="wide-only number">{{ 'money.due' | translate }}</th>
              <th class="number">{{ 'money.owed' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.rows(); track row.id) {
              <tr>
                <td>
                  <a class="bin" [routerLink]="['/accounts/vendors', row.id]">
                    <strong>{{ row.name }}</strong>
                    <br />
                    <span class="muted">{{ row.phone }}</span>
                  </a>
                </td>
                <td class="wide-only number">{{ row.received | taka }}</td>
                <td class="wide-only number">{{ row.returned | taka }}</td>
                <td class="wide-only number">{{ row.paid | taka }}</td>
                <td class="wide-only number">{{ row.due ? (row.due | taka) : '' }}</td>
                <td class="number">
                  <strong>{{ row.owes | taka }}</strong>
                  @if (row.owes < 0) {
                    <br />
                    <span class="muted">{{ 'money.advance' | translate }}</span>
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
export class VendorBalances {
  private readonly api = inject(AccountsApi);

  readonly text = input('', { transform: asText });
  /** From the address: those who are to be paid by today, or also those who are owed nothing. */
  readonly show = input('', { transform: (x?: string) => (x === 'due' || x === 'all' ? x : '') });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly list = new PagedList(
    this.api.vendors(
      computed(() => ({
        text: this.text(),
        all: this.show() === 'all',
        due: this.show() === 'due',
        page: this.page(),
        pageSize: this.size(),
      }))
    ),
    this.page,
    this.size
  );
}
