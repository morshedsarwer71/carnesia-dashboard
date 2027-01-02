import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { Records } from '@shared/record-dialog';
import { WarehouseApi } from '../warehouse.api';
import { OpenPack } from '../warehouse.models';

/** What is left in the packs that the till opened to sell parts of them. */
@Component({
  selector: 'app-open-packs',
  imports: [
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
  ],
  template: `
    <div class="toolbar">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
        <mat-icon matPrefix svgIcon="search" />
        <input
          #box
          matInput
          type="search"
          [attr.aria-label]="'open_pack.search' | translate"
          [placeholder]="'open_pack.search' | translate"
          (change)="text.set(box.value.trim())"
        />
      </mat-form-field>
    </div>

    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="packs.reload()" />
    } @else if (packs.hasValue() && !packs.value().length) {
      <div class="empty">
        <mat-icon svgIcon="inventory_2" />
        <p>{{ (text() ? 'open_pack.none_found' : 'open_pack.none_yet') | translate }}</p>
      </div>
    } @else if (packs.hasValue()) {
      <div class="table-box">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'product.product' | translate }}</th>
              <th class="number">{{ 'open_pack.left' | translate }}</th>
              <th class="wide-only">{{ 'label.expiry' | translate }}</th>
              <th class="wide-only">{{ 'open_pack.opened' | translate }}</th>
              @if (mayChange) {
                <th></th>
              }
            </tr>
          </thead>
          <tbody>
            @for (pack of packs.value(); track pack.id) {
              <tr>
                <td>
                  <strong>{{ pack.productName }}</strong>
                  <br />
                  <span class="muted">{{ pack.uid }}{{ pack.note ? ' · ' + pack.note : '' }}</span>
                </td>
                <td class="number">
                  {{ 'open_pack.of' | translate: { left: pack.left, size: pack.size } }}
                  {{ pack.unit }}
                </td>
                <td class="wide-only">
                  {{ pack.expiryDate ? (pack.expiryDate | date: 'dd/MM/yyyy') : '–' }}
                </td>
                <td class="wide-only">{{ pack.openedAt | date: 'dd/MM/yyyy' }}</td>
                @if (mayChange) {
                  <td>
                    <button matButton type="button" (click)="correct(pack)">
                      {{ 'open_pack.correct' | translate }}
                    </button>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
})
export class OpenPacks {
  private readonly api = inject(WarehouseApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  protected readonly mayChange = inject(AuthService).can('cycle-counts.manage');

  protected readonly text = signal('');
  protected readonly packs = this.api.openPacks(computed(() => ({ text: this.text() })));
  protected readonly problem = computed(() => {
    const error = this.packs.error();
    return error ? this.messages.textOf(error) : '';
  });

  /** What was spilled or lost is written off with a reason. */
  protected async correct({ id, productName, left, size }: OpenPack) {
    const saved = await this.records.edit({
      title: 'open_pack.correct_of',
      params: { name: productName },
      fields: [
        { key: 'left', label: 'open_pack.really_left', kind: 'number', min: 0, max: size },
        { key: 'note', label: 'order.reason', required: true, maxLength: 300 },
      ],
      value: { left, note: '' },
      save: values => this.api.correctPack(id, values),
    });
    if (!saved) return;
    this.messages.done('promo.saved');
    this.packs.reload();
  }
}
