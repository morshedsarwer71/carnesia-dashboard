import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-soon',
  imports: [MatIconModule, TranslatePipe],
  template: `
    <div class="empty">
      <mat-icon svgIcon="construction" />
      <p>{{ 'soon' | translate }}</p>
    </div>
  `,
})
export class Soon {}
