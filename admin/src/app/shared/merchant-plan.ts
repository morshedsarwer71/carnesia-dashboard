import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { TakaPipe } from './taka.pipe';

/** As `ShopModules` of the API. */
export const SHOP_MODULES = [
  'pos',
  'orders',
  'warehouse',
  'parcels',
  'marketing',
  'website',
  'accounts',
  'reports',
  'support',
];
/** As `UsageKinds` of the API. */
export const USAGE_KINDS = ['orders', 'bills', 'parcels', 'photos'];

/** What is missing costs nothing. */
export interface Fees {
  monthly: number;
  modules: Record<string, number>;
  units: Record<string, number>;
}

export interface Usage {
  month: string;
  counts: Record<string, number>;
}

export interface MerchantBill {
  id: number;
  merchantId: number;
  merchantName: string;
  month: string;
  /** `what` is "monthly", "module:pos" or "unit:orders". */
  lines: { what: string; count: number; fee: number; amount: number }[];
  total: number;
  paidOn: string | null;
  reference: string | null;
}

export type MerchantState = 'waiting' | 'active' | 'off';

export interface Plan {
  state: MerchantState;
  modules: string[];
  fees: Fees;
  freeUntil: string | null;
  usage: Usage;
  bills: MerchantBill[];
}

/** The modules of a merchant with what each costs, and what was used. */
@Component({
  selector: 'app-plan-table',
  imports: [DatePipe, TranslatePipe, TakaPipe],
  template: `
    <div class="table-box">
      <table class="table">
        <thead>
          <tr>
            <th>{{ 'plan.module' | translate }}</th>
            <th class="number">{{ 'plan.per_month' | translate }}</th>
          </tr>
        </thead>
        <tbody>
          @if (fees().monthly) {
            <tr>
              <td>{{ 'plan.monthly' | translate }}</td>
              <td class="number">{{ fees().monthly | taka }}</td>
            </tr>
          }
          @for (module of modules(); track module) {
            <tr>
              <td>{{ 'plan.module_' + module | translate }}</td>
              <td class="number">{{ priceOf(fees().modules[module]) | translate }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    <div class="table-box">
      <table class="table">
        <thead>
          <tr>
            <th>{{ 'plan.usage' | translate }}</th>
            @for (month of usage(); track month.month) {
              <th class="number">{{ month.month | date: 'MM/yyyy' }}</th>
            }
            <th class="number">{{ 'plan.per_unit' | translate }}</th>
          </tr>
        </thead>
        <tbody>
          @for (kind of kinds; track kind) {
            <tr>
              <td>{{ 'plan.unit_' + kind | translate }}</td>
              @for (month of usage(); track month.month) {
                <td class="number">{{ month.counts[kind] ?? 0 }}</td>
              }
              <td class="number">{{ priceOf(fees().units[kind]) | translate }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
      gap: 16px;
      align-items: start;
    }
  `,
})
export class PlanTable {
  private readonly taka = new TakaPipe();

  readonly modules = input.required<string[]>();
  readonly fees = input.required<Fees>();
  readonly usage = input.required<Usage[]>();

  protected readonly kinds = USAGE_KINDS;
  /** An amount, or the key of "free". The translate pipe gives back what it does not know. */
  protected priceOf = (fee?: number) => (fee ? this.taka.transform(fee) : 'plan.free');
}

/** Bills for the use of the system, newest month first. */
@Component({
  selector: 'app-merchant-bills',
  imports: [DatePipe, MatButtonModule, TranslatePipe, TakaPipe],
  template: `
    <div class="table-box">
      <table class="table">
        <thead>
          <tr>
            @if (withNames()) {
              <th>{{ 'master.merchant' | translate }}</th>
            }
            <th>{{ 'plan.month' | translate }}</th>
            <th class="number">{{ 'plan.total' | translate }}</th>
            <th>{{ 'plan.payment' | translate }}</th>
            @if (mayChange()) {
              <th class="actions"></th>
            }
          </tr>
        </thead>
        <tbody>
          @for (bill of bills(); track bill.id) {
            <tr>
              @if (withNames()) {
                <td>{{ bill.merchantName }}</td>
              }
              <td>
                <details>
                  <summary>{{ bill.month | date: 'MM/yyyy' }}</summary>
                  <ul>
                    @for (line of bill.lines; track line.what) {
                      <li>
                        {{ nameOf(line.what) | translate }}
                        @if (line.what.startsWith('unit:')) {
                          ({{ line.count }} × {{ line.fee | taka }})
                        }
                        : {{ line.amount | taka }}
                      </li>
                    }
                  </ul>
                </details>
              </td>
              <td class="number">{{ bill.total | taka }}</td>
              <td>
                @if (bill.paidOn) {
                  <span class="pill" style="--k: var(--c4)">{{ 'plan.paid' | translate }}</span>
                  <span class="muted">
                    {{ bill.paidOn | date: 'dd/MM/yyyy' }} {{ bill.reference }}
                  </span>
                } @else {
                  <span class="pill" style="--k: var(--c2)">{{ 'plan.unpaid' | translate }}</span>
                }
              </td>
              @if (mayChange()) {
                <td class="actions">
                  @if (bill.paidOn) {
                    <button matButton type="button" (click)="unpay.emit(bill)">
                      {{ 'master.unpay' | translate }}
                    </button>
                  } @else {
                    <button matButton type="button" (click)="pay.emit(bill)">
                      {{ 'master.pay' | translate }}
                    </button>
                    <button matButton type="button" (click)="remove.emit(bill)">
                      {{ 'delete' | translate }}
                    </button>
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    summary {
      padding: 10px 0;
      cursor: pointer;
    }

    ul {
      margin: 0 0 10px;
      padding-left: 18px;
    }
  `,
})
export class MerchantBills {
  readonly bills = input.required<MerchantBill[]>();
  readonly withNames = input(false);
  readonly mayChange = input(false);
  readonly pay = output<MerchantBill>();
  readonly unpay = output<MerchantBill>();
  readonly remove = output<MerchantBill>();

  protected nameOf = (what: string) =>
    what === 'monthly' ? 'plan.monthly' : 'plan.' + what.replace(':', '_');
}
