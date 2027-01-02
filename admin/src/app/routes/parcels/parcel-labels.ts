import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { barcode } from '@shared/code128';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { TakaPipe } from '@shared/taka.pipe';
import { courierName } from './couriers';
import { ParcelsApi } from './parcels.api';

/** One label of 75 × 100 mm for each parcel. */
@Component({
  selector: 'app-parcel-labels',
  imports: [MatButtonModule, MatIconModule, RouterLink, TranslatePipe, LoadProblem, TakaPipe],
  template: `
    <header>
      <a matButton routerLink="/parcels/list">
        <mat-icon svgIcon="arrow_back" />
        {{ 'parcel.title' | translate }}
      </a>
      @if (labels().length) {
        <button matButton="filled" type="button" (click)="print()">
          <mat-icon svgIcon="print" />
          {{ 'label.print' | translate: { count: labels().length } }}
        </button>
        <span class="muted">{{ 'parcel.paper' | translate }}</span>
      }
    </header>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (data.isLoading()) {
      <p class="muted note" role="status">{{ 'loading' | translate }}</p>
    } @else if (labels().length === 0) {
      <p class="muted note">{{ 'parcel.no_labels' | translate }}</p>
    }
    @for (label of labels(); track label.id) {
      <article>
        <div class="row">
          <strong>{{ nameOf(label.courier) }}</strong>
          <span>{{ label.storeName }}</span>
        </div>
        @if (label.bars; as bars) {
          <svg [attr.viewBox]="'0 0 ' + bars.width + ' 1'" preserveAspectRatio="none">
            <path [attr.d]="bars.path" />
          </svg>
        }
        <p class="code">{{ label.consignmentId }}</p>
        <p class="name">{{ label.name }}</p>
        <p class="phone">
          {{ label.phoneNumber }}
          @if (label.secondPhone) {
            <small>{{ label.secondPhone }}</small>
          }
        </p>
        <p class="address">{{ label.address }}</p>
        <div class="row cod">
          <span>COD</span>
          <strong>{{ label.toCollect | taka }}</strong>
        </div>
        <div class="row small">
          <span>{{ label.number }} {{ label.orderNumber }}</span>
          <span>{{ label.weight }} kg</span>
        </div>
        @if (label.product || label.note) {
          <p class="small cut">{{ label.product }} {{ label.note }}</p>
        }
      </article>
    }
  `,
  styles: `
    :host {
      display: block;
      flex: 1;
      padding: 16px;
      overflow: auto;
    }

    header {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      align-items: center;
      margin-bottom: 12px;
    }

    /* Paper is white in every theme. */
    article {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 1.2mm;
      width: 75mm;
      height: 100mm;
      padding: 3mm;
      margin-bottom: 12px;
      overflow: hidden;
      font:
        9pt/1.25 Arial,
        'Noto Sans Bengali',
        sans-serif;
      color: #000;
      background: #fff;
      border: 1px solid var(--line);
    }

    p {
      margin: 0;
    }

    .row {
      display: flex;
      gap: 2mm;
      justify-content: space-between;
    }

    svg {
      flex: none;
      width: 100%;
      height: 14mm;
      shape-rendering: crispedges;
    }

    .code {
      text-align: center;
      letter-spacing: 0.06em;
    }

    .name {
      font-size: 11pt;
      font-weight: 700;
    }

    .phone {
      font-size: 14pt;
      font-weight: 700;
    }

    .address {
      flex: 1;
      overflow: hidden;
      font-size: 10pt;
    }

    .cod {
      padding: 1mm 0;
      font-size: 14pt;
      border: solid #000;
      border-width: 1px 0;
    }

    .small {
      font-size: 7.5pt;
    }

    .cut {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    @media print {
      :host {
        padding: 0;
        overflow: visible;
      }

      header {
        display: none;
      }

      article {
        height: 99.5mm;
        margin: 0;
        border: 0;
      }

      article:not(:last-child) {
        break-after: page;
      }
    }

    @page {
      size: 75mm 100mm;
      margin: 0;
    }
  `,
})
export class ParcelLabels {
  protected readonly nameOf = courierName;
  private readonly api = inject(ParcelsApi);
  /** From the address, such as 12,13. */
  readonly ids = input.required<string>();

  protected readonly data = resource({
    params: () => this.ids(),
    loader: ({ params }) => this.api.labels(params),
  });
  protected readonly problem = problemOfResource(this.data);
  protected readonly labels = computed(() =>
    (this.data.hasValue() ? this.data.value() : []).map(x => ({
      ...x,
      bars: /^[ -~]+$/.test(x.consignmentId) ? barcode(x.consignmentId) : null,
    }))
  );

  protected print() {
    window.print();
  }
}
