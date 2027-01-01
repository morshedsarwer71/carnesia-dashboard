import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';

/** Stands in for what could not be loaded, with a button to try again. */
@Component({
  selector: 'app-load-problem',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  template: `
    <div class="empty" role="alert">
      <mat-icon svgIcon="cloud_off" />
      <p>{{ text() }}</p>
      <button matButton="filled" type="button" (click)="again.emit()">
        {{ 'try_again' | translate }}
      </button>
    </div>
  `,
})
export class LoadProblem {
  readonly text = input.required<string>();
  readonly again = output();
}
