import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { Records } from '@shared/record-dialog';
import { TakaPipe } from '@shared/taka.pipe';
import { CustomersApi } from './customers.api';
import { PROFILE_FIELDS, toSave } from './profile-fields';

const SORTS = ['', 'spent', 'owes'];

@Component({
  selector: 'app-customer-list',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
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
          [attr.aria-label]="'customer.search' | translate"
          [placeholder]="'customer.search' | translate"
          [value]="text()"
          (input)="list.search(box.value)"
        />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-select
          [aria-label]="'customer.order' | translate"
          [value]="sort()"
          (valueChange)="list.filter({ sort: $event || null })"
        >
          @for (option of sorts; track option) {
            <mat-option [value]="option">
              {{ 'customer.sort_' + (option || 'new') | translate }}
            </mat-option>
          }
        </mat-select>
      </mat-form-field>
      <span class="fill"></span>
      @if (mayEdit) {
        <button matButton="filled" type="button" (click)="add()">
          <mat-icon svgIcon="add" />
          {{ 'customer.add' | translate }}
        </button>
      }
    </div>

    @if (list.problem()) {
      <app-load-problem [text]="list.problem()" (again)="list.reload()" />
    } @else if (list.empty()) {
      <div class="empty">
        <mat-icon svgIcon="people" />
        <p>{{ (text() || sort() ? 'customer.none_found' : 'customer.none_yet') | translate }}</p>
      </div>
    } @else {
      <div class="table-box" [class.loading]="list.loading()" [attr.aria-busy]="list.loading()">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'customer.name' | translate }}</th>
              <th class="wide-only">{{ 'customer.joined' | translate }}</th>
              <th class="wide-only number">{{ 'menu.orders' | translate }}</th>
              <th class="wide-only number">{{ 'customer.bills' | translate }}</th>
              <th class="number">{{ 'customer.spent' | translate }}</th>
              <th class="number">{{ 'due.owes' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.rows(); track row.customerId) {
              <tr>
                <td>
                  <a class="who" [routerLink]="['/customers', row.customerId]">
                    <strong>{{ row.name || row.phone }}</strong>
                    <br />
                    <span class="muted">{{ row.phone }}</span>
                  </a>
                </td>
                <td class="wide-only">{{ row.joinedAt | date: 'dd/MM/yyyy' }}</td>
                <td class="wide-only number">{{ row.orders }}</td>
                <td class="wide-only number">{{ row.bills }}</td>
                <td class="number">{{ row.spent | taka }}</td>
                <td class="number">{{ row.owes ? (row.owes | taka) : '' }}</td>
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
    .who {
      display: block;
      padding: 10px 0;
      color: inherit;
    }
  `,
})
export class CustomerList {
  private readonly api = inject(CustomersApi);
  private readonly records = inject(Records);
  private readonly router = inject(Router);

  readonly text = input('', { transform: asText });
  readonly sort = input('', {
    transform: (x?: string) => SORTS.find(known => known === x) ?? '',
  });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly sorts = SORTS;
  protected readonly mayEdit = inject(AuthService).can('customers.edit');
  protected readonly list = new PagedList(
    this.api.list(
      computed(() => ({
        text: this.text(),
        sort: this.sort(),
        page: this.page(),
        pageSize: this.size(),
      }))
    ),
    this.page,
    this.size
  );

  protected async add() {
    let id = 0;
    const saved = await this.records.edit({
      title: 'customer.add',
      fields: PROFILE_FIELDS,
      value: { name: '', phone: '', email: '', address: '' },
      save: async profile => (id = await this.api.add(toSave(profile))),
    });
    if (saved) await this.router.navigate(['/customers', id]);
  }
}
