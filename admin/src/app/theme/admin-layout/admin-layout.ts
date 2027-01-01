import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatSidenavModule } from '@angular/material/sidenav';
import { RouterOutlet } from '@angular/router';
import { MenuService } from '@core/menu';
import { SettingsService } from '@core/settings.service';
import { map } from 'rxjs';
import { NgProgressbar } from 'ngx-progressbar';
import { NgProgressRouter } from 'ngx-progressbar/router';
import { Header } from '../header/header';
import { Menu } from '../menu/menu';
import { Branding } from '../widgets/branding';

@Component({
  selector: 'app-admin-layout',
  imports: [
    RouterOutlet,
    MatSidenavModule,
    NgProgressbar,
    NgProgressRouter,
    Branding,
    Header,
    Menu,
  ],
  templateUrl: './admin-layout.html',
})
export class AdminLayout {
  protected readonly menu = inject(MenuService);
  protected readonly onTop = inject(SettingsService).menuOnTop;
  protected readonly phone = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 719.98px)')
      .pipe(map(x => x.matches)),
    { initialValue: false }
  );
}
