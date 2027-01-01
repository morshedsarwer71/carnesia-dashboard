import { Component, inject } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { AuthService } from '@core/auth.service';
import { LANGUAGES, MODES, STYLES, SettingsService } from '@core/settings.service';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-profile',
  imports: [MatButtonToggleModule, TranslatePipe],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  protected readonly user = inject(AuthService).user;
  protected readonly settings = inject(SettingsService);
  protected readonly styles = STYLES;
  protected readonly modes = MODES;
  protected readonly languages = LANGUAGES;
}
