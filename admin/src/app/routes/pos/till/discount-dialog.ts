import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { TakaPipe } from '@shared/taka.pipe';
import { offOf, percentOf } from '../money';
import { Off, SellerRules } from '../pos.models';

export interface DiscountQuestion {
  title: string;
  /** What it comes off. */
  price: number;
  off: Off | null;
  rules: SellerRules;
}

/** Taka or percent off one product or the whole bill. Closes with null when there is to be none. */
@Component({
  selector: 'app-discount-dialog',
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    TranslatePipe,
    TakaPipe,
  ],
  template: `
    <form (submit)="$event.preventDefault(); save()">
      <h2 mat-dialog-title>{{ ask.title }}</h2>
      <mat-dialog-content>
        <div class="row">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ 'pos.discount' | translate }}</mat-label>
            <input
              #box
              matInput
              cdkFocusInitial
              type="number"
              inputmode="decimal"
              min="0"
              step="any"
              [value]="value() || ''"
              (input)="value.set(amountIn(box))"
            />
          </mat-form-field>
          <mat-button-toggle-group
            hideSingleSelectionIndicator
            [attr.aria-label]="'pos.discount_kind' | translate"
            [value]="isPercent()"
            (change)="isPercent.set($event.value)"
          >
            <mat-button-toggle [value]="false">৳</mat-button-toggle>
            <mat-button-toggle [value]="true">%</mat-button-toggle>
          </mat-button-toggle-group>
        </div>
        @if (percent() > ask.rules.discountCeiling) {
          <p class="wrong" role="alert">
            {{ 'pos.discount_most' | translate: { percent: ask.rules.discountCeiling } }}
          </p>
        } @else if (value()) {
          <p>
            {{ ask.price | taka }} →
            <strong>{{ left() | taka }}</strong>
          </p>
        } @else {
          <p class="muted">
            {{ 'pos.discount_alone' | translate: { percent: ask.rules.discountLimit } }}
          </p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        @if (ask.off) {
          <button matButton type="button" (click)="dialog.close(null)">
            {{ 'pos.discount_none' | translate }}
          </button>
        }
        <button matButton type="button" mat-dialog-close>{{ 'cancel' | translate }}</button>
        <button matButton="filled" [disabled]="percent() > ask.rules.discountCeiling">
          {{ 'pos.discount_give' | translate }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .row {
      display: flex;
      gap: 10px;
      align-items: center;
      padding-top: 6px;
    }

    mat-form-field {
      flex: 1;
      min-width: 0;
    }

    p {
      margin: 12px 0 0;
    }

    .wrong {
      color: var(--c3);
    }
  `,
})
export class DiscountDialog {
  protected readonly dialog = inject<MatDialogRef<DiscountDialog, Off | null>>(MatDialogRef);
  protected readonly ask = inject<DiscountQuestion>(MAT_DIALOG_DATA);
  protected readonly value = signal(this.ask.off?.value ?? 0);
  protected readonly isPercent = signal(this.ask.off?.isPercent ?? false);
  private readonly off = computed(() => ({ value: this.value(), isPercent: this.isPercent() }));
  protected readonly left = computed(() => this.ask.price - offOf(this.off(), this.ask.price));
  protected readonly percent = computed(() =>
    percentOf(offOf(this.off(), this.ask.price), this.ask.price)
  );

  protected amountIn = (box: HTMLInputElement) => Math.max(0, box.valueAsNumber || 0);

  protected save() {
    if (this.percent() <= this.ask.rules.discountCeiling)
      this.dialog.close(this.value() ? this.off() : null);
  }
}
