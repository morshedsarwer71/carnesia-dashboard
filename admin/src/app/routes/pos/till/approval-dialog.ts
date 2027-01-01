import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { PosApi } from '../pos.api';
import { Approval } from '../pos.models';

/** Somebody who may approve a discount types their own name and password here. Nothing of it is kept. */
@Component({
  selector: 'app-approval-dialog',
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, TranslatePipe],
  template: `
    <form (submit)="$event.preventDefault(); approve(name.value, password.value)">
      <h2 mat-dialog-title>{{ 'pos.approval' | translate: { percent } }}</h2>
      <mat-dialog-content>
        <p class="muted">{{ 'pos.approval_about' | translate }}</p>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'login.username' | translate }}</mat-label>
          <input
            #name
            matInput
            cdkFocusInitial
            autocomplete="off"
            autocapitalize="none"
            maxlength="256"
          />
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'login.password' | translate }}</mat-label>
          <input #password matInput type="password" autocomplete="new-password" maxlength="200" />
        </mat-form-field>
        @if (problem()) {
          <p class="wrong" role="alert">{{ problem() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" mat-dialog-close>{{ 'cancel' | translate }}</button>
        <button matButton="filled" [disabled]="busy()">{{ 'pos.approve' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
      margin-top: 12px;
    }

    p {
      margin: 0;
    }

    .wrong {
      margin-top: 12px;
      color: var(--c3);
    }
  `,
})
export class ApprovalDialog {
  private readonly api = inject(PosApi);
  private readonly messages = inject(MessageService);
  private readonly dialog = inject<MatDialogRef<ApprovalDialog, Approval>>(MatDialogRef);
  protected readonly percent = inject<number>(MAT_DIALOG_DATA);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');

  protected async approve(username: string, password: string) {
    if (this.busy() || !username.trim() || !password) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      const id = await this.api.approveDiscount(username.trim(), password, this.percent);
      this.dialog.close({ id, percent: this.percent });
    } catch (err) {
      this.problem.set(this.messages.textOf(err));
    }
    this.busy.set(false);
  }
}
