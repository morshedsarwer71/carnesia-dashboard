import { Component, Service, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, map } from 'rxjs';

interface Question {
  text: string;
  params?: Record<string, unknown>;
  yes: string;
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [MatDialogModule, MatButtonModule, TranslatePipe],
  template: `
    <mat-dialog-content>{{ ask.text | translate: ask.params }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton [mat-dialog-close]="false">{{ 'cancel' | translate }}</button>
      <button matButton="filled" [mat-dialog-close]="true">{{ ask.yes | translate }}</button>
    </mat-dialog-actions>
  `,
})
class ConfirmDialog {
  protected readonly ask = inject<Question>(MAT_DIALOG_DATA);
}

/** Asks before something that cannot be taken back. The texts are keys of the language files. */
@Service()
export class Confirm {
  private readonly dialog = inject(MatDialog);

  ask(question: Question): Observable<boolean> {
    return this.dialog
      .open<ConfirmDialog, Question, boolean>(ConfirmDialog, { data: question, maxWidth: 420 })
      .afterClosed()
      .pipe(map(answer => answer === true));
  }
}
