import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

/** What is asked, and the answers that are one tap away. All are keys below `order.` */
export interface ReasonQuestion {
  what: string;
  hint?: string;
  reasons: string[];
}

/** Asks why something is done with an order. Closes with the reason. */
@Component({
  selector: 'app-reason-form',
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ 'order.' + ask.what | translate }}</h2>
    <mat-dialog-content>
      @if (ask.hint) {
        <p>{{ 'order.' + ask.hint | translate }}</p>
      }
      <div class="reasons">
        @for (reason of ask.reasons; track reason) {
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
        {{ 'order.' + ask.what | translate }}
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
export class ReasonForm {
  private readonly translate = inject(TranslateService);
  protected readonly ask = inject<ReasonQuestion>(MAT_DIALOG_DATA);
  protected readonly text = signal('');
  protected readonly wordsOf = (reason: string) =>
    this.translate.instant(`order.${reason}`) as string;
}
