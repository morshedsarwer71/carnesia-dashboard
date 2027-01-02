import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PosApi } from '../pos.api';
import { WarrantyLine } from '../pos.models';

/** Until when a piece has its warranty, by its serial number, its label, the bill or the phone. */
@Component({
  selector: 'app-warranty',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
  ],
  template: `
    <form class="toolbar" (submit)="$event.preventDefault(); text.set(box.value.trim())">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
        <mat-icon matPrefix svgIcon="search" />
        <input
          #box
          matInput
          type="search"
          maxlength="50"
          autocomplete="off"
          [attr.aria-label]="'warranty.search' | translate"
          [placeholder]="'warranty.search' | translate"
        />
      </mat-form-field>
      <button matButton="tonal" type="submit">{{ 'warranty.find' | translate }}</button>
    </form>

    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="found.reload()" />
    } @else if (found.hasValue()) {
      @for (piece of found.value(); track piece.uid + piece.billCode) {
        <section class="card">
          <h2>
            {{ piece.productName }}
            <span class="pill" [style.--k]="stateOf(piece).color">
              {{ stateOf(piece).text | translate }}
            </span>
          </h2>
          <p>
            @if (piece.serial) {
              {{ 'pos.serial' | translate }}:
              <strong>{{ piece.serial }}</strong>
              <br />
            }
            @if (piece.warrantyUntil) {
              {{ 'pos.warranty_until' | translate }}
              <strong>{{ piece.warrantyUntil | date: 'dd/MM/yyyy' }}</strong>
              <br />
            }
            {{ piece.soldAt | date: 'dd/MM/yyyy' }}
            @if (piece.customerPhone) {
              · {{ piece.customerName }}, {{ piece.customerPhone }}
            }
          </p>
          <div>
            <a matButton="outlined" [routerLink]="['/pos/bills', piece.billCode]">
              {{ 'bill.one' | translate }} {{ piece.billCode }}
            </a>
          </div>
        </section>
      } @empty {
        <div class="empty">
          <mat-icon svgIcon="search" />
          <p>{{ 'warranty.none_found' | translate }}</p>
        </div>
      }
    } @else if (found.isLoading()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else {
      <p class="muted">{{ 'warranty.about' | translate }}</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 16px;
    }

    h2 {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }

    p {
      margin: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class Warranty {
  private readonly messages = inject(MessageService);
  protected readonly text = signal('');
  protected readonly found = inject(PosApi).warranties(this.text);
  protected readonly problem = computed(() => {
    const error = this.found.error();
    return error ? this.messages.textOf(error) : '';
  });

  protected stateOf({ isReturned, warrantyUntil }: WarrantyLine) {
    if (isReturned) return { text: 'bill.status_16', color: 'var(--c3)' };
    if (!warrantyUntil) return { text: 'warranty.none', color: 'var(--c2)' };
    const lasts = new Date(`${warrantyUntil}T23:59:59`) >= new Date();
    return lasts
      ? { text: 'warranty.lasts', color: 'var(--c4)' }
      : { text: 'warranty.over', color: 'var(--c3)' };
  }
}
