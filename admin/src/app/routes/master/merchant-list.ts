import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { TakaPipe } from '@shared/taka.pipe';
import { MasterApi } from './master.api';
import { STATE_COLORS } from './state-colors';

/** Every shop on the system except that of the operator. */
@Component({
  selector: 'app-merchant-list',
  imports: [
    DatePipe,
    RouterLink,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  template: `
    <div class="toolbar">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
        <mat-icon matPrefix svgIcon="search" />
        <input
          #box
          matInput
          type="search"
          [attr.aria-label]="'master.search' | translate"
          [placeholder]="'master.search' | translate"
          (input)="search(box.value)"
        />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-select
          [aria-label]="'master.state' | translate"
          [value]="state()"
          (valueChange)="state.set($event)"
        >
          @for (option of ['', 'waiting', 'active', 'off']; track option) {
            <mat-option [value]="option">
              {{ 'master.state_' + (option || 'all') | translate }}
            </mat-option>
          }
        </mat-select>
      </mat-form-field>
    </div>

    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="list.reload()" />
    } @else if (shown(); as now) {
      <p class="muted above-table">
        {{ 'master.summary' | translate: { waiting: now.waiting, owed: (now.owed | taka) } }}
      </p>
      @if (now.rows.length) {
        <div class="table-box" [class.loading]="list.isLoading()">
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'master.merchant' | translate }}</th>
                <th>{{ 'master.state' | translate }}</th>
                <th class="wide-only">{{ 'shop_info.since' | translate }}</th>
                <th class="wide-only number">{{ 'master.modules' | translate }}</th>
                <th class="number">{{ 'due.owes' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of now.rows; track row.id) {
                <tr>
                  <td>
                    <a class="who" [routerLink]="['/master/merchants', row.id]">
                      <strong>{{ row.name }}</strong>
                      <br />
                      <span class="muted">{{ row.code }}</span>
                    </a>
                  </td>
                  <td>
                    <span class="pill" [style.--k]="colors[row.state]">
                      {{ 'master.state_' + row.state | translate }}
                    </span>
                  </td>
                  <td class="wide-only">{{ row.createdAt | date: 'dd/MM/yyyy' }}</td>
                  <td class="wide-only number">{{ row.modules.length }}</td>
                  <td class="number">{{ row.owes ? (row.owes | taka) : '' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (now.count > now.rows.length) {
          <p class="muted">{{ 'master.more' | translate: { count: now.count } }}</p>
        }
      } @else {
        <div class="empty">
          <mat-icon svgIcon="storefront" />
          <p>{{ 'master.none' | translate }}</p>
        </div>
      }
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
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
export class MerchantListPage {
  private readonly api = inject(MasterApi);
  private timer?: ReturnType<typeof setTimeout>;

  protected readonly colors = STATE_COLORS;
  protected readonly text = signal('');
  protected readonly state = signal('');
  protected readonly list = this.api.merchants(
    computed(() => ({ text: this.text(), state: this.state() }))
  );
  protected readonly problem = problemOfResource(this.list);
  protected readonly shown = computed(() => (this.list.hasValue() ? this.list.value() : null));

  /** Waits until the typing stops. */
  protected search(text: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.text.set(text.trim()), 300);
  }
}
