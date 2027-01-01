import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { PagedList, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { downloadSheet } from '@shared/spreadsheet';
import { TakaPipe } from '@shared/taka.pipe';
import { netOf } from './bills';
import { ParcelsApi } from './parcels.api';
import { Invoice, InvoiceLine, colourOf } from './parcels.models';

/** One bill of the courier: which orders are on it, and what each brings or costs. */
@Component({
  selector: 'app-bill',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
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
    <div class="top">
      <a matButton routerLink="/parcels/money">
        <mat-icon svgIcon="arrow_back" />
        {{ 'parcel.invoices' | translate }}
      </a>
      @if (bill(); as bill) {
        <span class="pill" [style.--k]="netOf(bill) < 0 ? 'var(--c3)' : 'var(--c4)'">
          {{
            'parcel.' + (netOf(bill) < 0 ? 'takes' : 'pays') + (bill.receivedAt ? '_done' : '')
              | translate
          }}
        </span>
      }
    </div>

    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="sums.reload()" />
    }
    @if (bill(); as bill) {
      <section class="card">
        <h2>{{ bill.number }}</h2>
        <dl>
          <div>
            <dt>{{ 'parcel.issued' | translate }}</dt>
            <dd>{{ bill.issuedAt | date: 'dd/MM/yyyy' }}</dd>
          </div>
          <div>
            <dt>{{ 'parcel.orders' | translate }}</dt>
            <dd>{{ bill.parcels }}</dd>
          </div>
          <div>
            <dt>{{ 'parcel.collected' | translate }}</dt>
            <dd>{{ bill.collected | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'parcel.charges' | translate }}</dt>
            <dd>−{{ bill.charges | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'parcel.net' | translate }}</dt>
            <dd [class.wrong]="bill.expected < 0">{{ bill.expected | taka }}</dd>
          </div>
          @if (bill.stated !== null) {
            <div>
              <dt>{{ 'parcel.stated' | translate }}</dt>
              <dd>{{ bill.stated | taka }}</dd>
            </div>
          }
          @if (bill.received !== null) {
            <div>
              <dt>
                {{ (bill.received < 0 ? 'parcel.takes_done' : 'parcel.received') | translate }}
              </dt>
              <dd>
                {{ bill.received | taka }}
                <span class="muted small">
                  {{ bill.receivedAt | date: 'dd/MM/yyyy' }} {{ bill.paymentReference }}
                </span>
              </dd>
            </div>
          }
          @if (bill.gap) {
            <div>
              <dt>{{ 'parcel.gap' | translate }}</dt>
              <dd class="wrong">{{ bill.gap | taka }}</dd>
            </div>
          }
        </dl>
      </section>

      <div class="toolbar">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
          <mat-icon matPrefix svgIcon="search" />
          <input
            #box
            matInput
            type="search"
            [attr.aria-label]="'parcel.find_order' | translate"
            [placeholder]="'parcel.find_order' | translate"
            [value]="text()"
            (input)="list.search(box.value)"
          />
        </mat-form-field>
        <button matButton type="button" [disabled]="busy()" (click)="download(bill)">
          <mat-icon svgIcon="download" />
          {{ 'parcel.sheet' | translate }}
        </button>
      </div>

      @if (list.problem()) {
        <app-load-problem [text]="list.problem()" (again)="list.reload()" />
      } @else if (list.empty()) {
        <div class="empty">
          <mat-icon svgIcon="receipt_long" />
          <p>{{ 'parcel.no_orders' | translate }}</p>
        </div>
      } @else {
        <div class="table-box" [class.loading]="list.loading()" [attr.aria-busy]="list.loading()">
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'parcel.number' | translate }}</th>
                <th>{{ 'order.customer' | translate }}</th>
                <th class="wide-only">{{ 'parcel.status' | translate }}</th>
                <th class="number wide-only">{{ 'parcel.collected' | translate }}</th>
                <th class="number wide-only">{{ 'parcel.charges' | translate }}</th>
                <th class="number">{{ 'parcel.net' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (line of list.rows(); track line.consignmentId) {
                <tr>
                  <td>
                    @if (line.parcelId && canView) {
                      <a [routerLink]="['/parcels/list', line.parcelId]">
                        <strong>{{ line.number }}</strong>
                      </a>
                    } @else {
                      <strong>{{ line.number ?? '—' }}</strong>
                    }
                    @if (line.orderNumber) {
                      <span class="muted">· {{ line.orderNumber }}</span>
                    }
                    <br />
                    <span class="muted code">{{ line.consignmentId }}</span>
                  </td>
                  <td>
                    @if (line.parcelId) {
                      {{ line.name }}
                      <br />
                      <span class="muted">{{ line.phoneNumber }}</span>
                    } @else {
                      <span class="muted">
                        {{ (line.onOther ? 'parcel.on_other' : 'parcel.not_ours') | translate }}
                      </span>
                    }
                  </td>
                  <td class="wide-only">
                    @if (line.status) {
                      <span class="pill" [style.--k]="colour(line.status)">
                        {{ 'parcel.step_' + line.status | translate }}
                      </span>
                    }
                  </td>
                  <td class="number wide-only">{{ line.collected | taka }}</td>
                  <td class="number wide-only">−{{ line.charges | taka }}</td>
                  <td class="number">
                    <strong [class.wrong]="line.net < 0">{{ line.net | taka }}</strong>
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
    }
  `,
  styleUrl: '../../shared/details.scss',
  styles: `
    h2 {
      margin: 0 0 12px;
    }

    dd {
      font-size: 1.15em;
      font-weight: 600;
    }

    .small {
      display: block;
      font-size: 13.5px;
      font-weight: 400;
    }

    .code {
      overflow-wrap: anywhere;
    }

    .wrong {
      color: var(--c3);
    }

    @media (width < 600px) {
      th,
      td {
        padding-inline: 8px;
      }
    }
  `,
})
export class BillPage {
  private readonly api = inject(ParcelsApi);
  private readonly translate = inject(TranslateService);

  readonly id = input.required<string>();
  readonly text = input('', { transform: asText });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly canView = inject(AuthService).can('parcels.view');
  protected readonly netOf = netOf;
  protected readonly colour = colourOf;
  protected readonly busy = signal(false);
  protected readonly sums = this.api.invoice(this.id);
  protected readonly bill = computed(() => (this.sums.hasValue() ? this.sums.value() : null));
  protected readonly problem = problemOfResource(this.sums);
  protected readonly list = new PagedList<InvoiceLine>(
    this.api.invoiceLines(
      this.id,
      computed(() => ({
        page: this.page(),
        pageSize: this.size(),
        ...(this.text() && { search: this.text() }),
      }))
    ),
    this.page,
    this.size
  );

  /** All orders of the bill, whatever is searched. */
  protected async download(bill: Invoice) {
    if (this.busy()) return;
    this.busy.set(true);
    const name = (key: string): string => this.translate.instant(key);
    try {
      const lines = await this.api.allInvoiceLines(bill.id);
      downloadSheet(`invoice-${bill.number}`, [
        [
          'parcel.number',
          'parcel.order_number',
          'parcel.consignment',
          'parcel.name',
          'parcel.phone',
          'parcel.status',
          'parcel.collected',
          'parcel.charges',
          'parcel.net',
        ].map(name),
        ...lines.map(x => [
          x.number,
          x.orderNumber,
          x.consignmentId,
          x.name,
          x.phoneNumber,
          x.status
            ? name('parcel.step_' + x.status)
            : name(x.onOther ? 'parcel.on_other' : 'parcel.not_ours'),
          x.collected,
          x.charges,
          x.net,
        ]),
      ]);
    } catch {
      // The interceptor has shown and logged the error.
    } finally {
      this.busy.set(false);
    }
  }
}
