import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

const REASONS = ['hold_no_answer', 'hold_later', 'hold_address', 'hold_money'];

/** Asks why an order has to wait. Closes with the reason. */
@Component({
  selector: 'app-hold-form',
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ 'order.hold' | translate }}</h2>
    <mat-dialog-content>
      <div class="reasons">
        @for (reason of reasons; track reason) {
          <button matButton="outlined" type="button" (click)="text.set(wordsOf(reason))">
            {{ 'order.' + reason | translate }}
          </button>
        }
      </div>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'order.reason' | translate }}</mat-label>
        <input #box matInput maxlength="500" [value]="text()" (input)="text.set(box.value)" />
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton mat-dialog-close>{{ 'cancel' | translate }}</button>
      <button matButton="filled" [disabled]="!text().trim()" [mat-dialog-close]="text().trim()">
        {{ 'order.hold' | translate }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .reasons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 16px;
    }

    mat-form-field {
      width: 100%;
    }
  `,
})
export class HoldForm {
  private readonly translate = inject(TranslateService);
  protected readonly reasons = REASONS;
  protected readonly text = signal('');
  protected readonly wordsOf = (reason: string) =>
    this.translate.instant(`order.${reason}`) as string;
}
