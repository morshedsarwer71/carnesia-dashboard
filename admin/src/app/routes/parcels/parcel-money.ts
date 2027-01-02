import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { Records } from '@shared/record-dialog';
import { downloadSheet, readSheet } from '@shared/spreadsheet';
import { TakaPipe } from '@shared/taka.pipe';
import { SHEET_HEAD, billLines, netOf } from './bills';
import { COURIERS, CourierChoice, courierName } from './couriers';
import { ParcelsApi } from './parcels.api';
import { BillLine, Invoice } from './parcels.models';

const MOST_LINES = 2000;

/** What the courier collected, what he keeps, and the bills with which he pays or takes the rest. */
@Component({
  selector: 'app-parcel-money',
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
    @if (sums.hasValue()) {
      @let sum = sums.value();
      <section class="card">
        <p class="muted">{{ 'parcel.last_days' | translate }}</p>
        <dl>
          <div>
            <dt>{{ 'parcel.group_delivered' | translate }}</dt>
            <dd>{{ sum.delivered }}</dd>
          </div>
          <div>
            <dt>{{ 'parcel.step_returned' | translate }}</dt>
            <dd>{{ sum.returned }}</dd>
          </div>
          <div>
            <dt>{{ 'parcel.collected' | translate }}</dt>
            <dd>{{ sum.collected | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'parcel.charges' | translate }}</dt>
            <dd>{{ sum.charges | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'parcel.received' | translate }}</dt>
            <dd>{{ sum.received | taka }}</dd>
          </div>
          @if (sum.short) {
            <div>
              <dt>{{ 'parcel.short' | translate }}</dt>
              <dd class="wrong">{{ sum.short }}</dd>
            </div>
          }
        </dl>
        <p class="muted">{{ 'parcel.now' | translate }}</p>
        <dl>
          <div>
            <dt>{{ 'parcel.unbilled' | translate: { count: sum.unbilledParcels } }}</dt>
            <dd>{{ sum.unbilled | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'parcel.awaited' | translate }}</dt>
            <dd>{{ sum.awaited | taka }}</dd>
          </div>
        </dl>
      </section>
    }

    <div class="toolbar">
      <h2>{{ 'parcel.invoices' | translate }}</h2>
      <button matButton="filled" type="button" (click)="file.click()">
        <mat-icon svgIcon="upload_file" />
        {{ 'parcel.add_invoice' | translate }}
      </button>
      <button matButton type="button" (click)="example()">
        <mat-icon svgIcon="download" />
        {{ 'parcel.example' | translate }}
      </button>
      <input #file type="file" accept=".csv,.xlsx" hidden (change)="add(file)" />
    </div>
    <p class="muted">{{ 'parcel.about_invoices' | translate }}</p>
    <div class="toolbar">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search wide">
        <mat-icon matPrefix svgIcon="search" />
        <input
          #box
          matInput
          type="search"
          [attr.aria-label]="'parcel.find_invoice' | translate"
          [placeholder]="'parcel.find_invoice' | translate"
          [value]="text()"
          (input)="list.search(box.value)"
        />
      </mat-form-field>
    </div>

    @if (list.problem()) {
      <app-load-problem [text]="list.problem()" (again)="list.reload()" />
    } @else if (list.empty()) {
      <div class="empty">
        <mat-icon svgIcon="receipt_long" />
        <p>{{ (text() ? 'parcel.no_such_invoice' : 'parcel.no_invoices') | translate }}</p>
      </div>
    } @else {
      <div class="table-box" [class.loading]="list.loading()" [attr.aria-busy]="list.loading()">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'parcel.invoice' | translate }}</th>
              <th class="number wide-only">{{ 'parcel.collected' | translate }}</th>
              <th class="number wide-only">{{ 'parcel.charges' | translate }}</th>
              <th class="number">{{ 'parcel.net' | translate }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (bill of list.rows(); track bill.id) {
              @let net = netOf(bill);
              <tr>
                <td>
                  <a
                    [routerLink]="['/parcels/money', bill.id]"
                    [queryParams]="{ text: isNumberOf(bill) ? null : text() || null }"
                  >
                    <strong>{{ bill.number }}</strong>
                  </a>
                  <br />
                  <span class="muted">
                    {{ bill.issuedAt | date: 'dd/MM/yyyy' }} ·
                    {{ 'parcel.count' | translate: { count: bill.parcels } }}
                  </span>
                </td>
                <td class="number wide-only">{{ bill.collected | taka }}</td>
                <td class="number wide-only">−{{ bill.charges | taka }}</td>
                <td class="number">
                  <strong [class.wrong]="net < 0">{{ net | taka }}</strong>
                  <br />
                  <span class="pill" [style.--k]="net < 0 ? 'var(--c3)' : 'var(--c4)'">
                    {{
                      'parcel.' + (net < 0 ? 'takes' : 'pays') + (bill.receivedAt ? '_done' : '')
                        | translate
                    }}
                  </span>
                  @if (bill.gap) {
                    <br />
                    <span class="wrong">{{ 'parcel.gap' | translate }}: {{ bill.gap | taka }}</span>
                  }
                </td>
                <td class="actions">
                  @if (!bill.receivedAt) {
                    <button matButton="outlined" type="button" (click)="receive(bill)">
                      {{ (net < 0 ? 'parcel.was_taken' : 'parcel.has_come') | translate }}
                    </button>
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
  styles: `
    h2 {
      margin: 0;
    }

    .wide {
      flex: 1 1 320px;
      max-width: 460px;
    }

    dd {
      font-size: 1.15em;
      font-weight: 600;
    }

    .wrong {
      color: var(--c3);
    }
  `,
})
export class ParcelMoney {
  private readonly api = inject(ParcelsApi);
  private readonly couriers = inject(CourierChoice);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);

  readonly text = input('', { transform: asText });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });
  protected readonly netOf = netOf;
  protected readonly sums = this.api.money(computed(() => ({})));
  protected readonly list = new PagedList(
    this.api.invoices(
      computed(() => ({
        page: this.page(),
        pageSize: this.size(),
        ...(this.text() && { search: this.text() }),
      }))
    ),
    this.page,
    this.size
  );

  /** A bill found by an order on it opens with that order, one found by its own number with all. */
  protected isNumberOf = (bill: Invoice) =>
    bill.number.toLowerCase().includes(this.text().toLowerCase());

  protected example() {
    downloadSheet('courier-bill', [SHEET_HEAD]);
  }

  protected async add(box: HTMLInputElement) {
    const file = box.files?.[0];
    box.value = '';
    if (!file) return;
    let lines: BillLine[] | null = null;
    try {
      lines = billLines(await readSheet(file));
    } catch (err) {
      console.error('The file could not be read', err);
    }
    if (!lines?.length) return this.messages.done('parcel.no_columns');
    if (lines.length > MOST_LINES)
      return this.messages.done('parcel.too_many_lines', { most: MOST_LINES });
    const bill = lines;
    const saved = await this.records.edit({
      title: 'parcel.new_invoice',
      params: { count: bill.length },
      fields: [
        {
          key: 'courier',
          label: 'courier.one',
          kind: 'choice',
          required: true,
          choices: COURIERS.map(x => ({ value: x, name: courierName(x) })),
        },
        { key: 'number', label: 'parcel.invoice_number', required: true, maxLength: 50 },
        { key: 'issuedOn', label: 'parcel.issued', kind: 'day' },
        {
          key: 'stated',
          label: 'parcel.stated',
          hint: 'parcel.stated_hint',
          kind: 'number',
          min: -10_000_000,
          max: 100_000_000,
        },
      ],
      value: {
        courier: this.couriers.key() ?? 'pathao',
        number: '',
        issuedOn: '' as string,
        stated: null as number | null,
      },
      save: async x => {
        const answer = await this.api.saveInvoice({
          ...x,
          issuedOn: x.issuedOn || null,
          lines: bill,
        });
        const left = [...answer.notFound, ...answer.onOther];
        if (left.length)
          this.messages.done('parcel.not_matched', {
            count: left.length,
            some: left.slice(0, 3).join(', '),
          });
      },
    });
    if (saved) this.reload();
  }

  protected async receive(bill: Invoice) {
    const saved = await this.records.edit({
      title: netOf(bill) < 0 ? 'parcel.was_taken' : 'parcel.has_come',
      fields: [
        {
          key: 'amount',
          label: 'parcel.amount',
          hint: 'parcel.amount_hint',
          kind: 'number',
          required: true,
          min: -10_000_000,
          max: 100_000_000,
        },
        { key: 'reference', label: 'parcel.reference', maxLength: 100 },
      ],
      value: { amount: netOf(bill), reference: '' },
      save: x => this.api.receive(bill.id, x),
    });
    if (saved) this.reload();
  }

  private reload() {
    this.list.reload();
    this.sums.reload();
  }
}
