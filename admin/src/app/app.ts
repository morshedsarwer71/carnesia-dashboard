import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterOutlet } from '@angular/router';
import { StartupService } from '@core/startup.service';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MatButtonModule, TranslatePipe],
  template: `
    @if (startup.unreachable()) {
      <div class="boot">
        <p>{{ 'error.offline' | translate }}</p>
        <button matButton="filled" type="button" (click)="reload()">
          {{ 'try_again' | translate }}
        </button>
      </div>
    } @else {
      <router-outlet />
    }
  `,
})
export class App {
  protected readonly startup = inject(StartupService);

  protected reload() {
    location.reload();
  }
}
