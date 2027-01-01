import { Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { SettingsService } from './settings.service';

/** Runs before the first page is shown. */
@Service()
export class StartupService {
  private readonly auth = inject(AuthService);
  private readonly settings = inject(SettingsService);

  /** The user is logged in, but the API could not be reached. */
  readonly unreachable = signal(false);

  async load() {
    // A fresh start leaves nothing of the earlier user in memory.
    this.auth.onOtherTab(() => location.reload());
    await firstValueFrom(this.settings.loadLanguage()).catch(err =>
      console.error('The texts of the chosen language did not load', err)
    );
    if (!this.auth.hasSession) return;
    try {
      await this.auth.loadUser();
    } catch (err) {
      console.error('The login could not be restored', err);
      this.unreachable.set(this.auth.hasSession);
    }
  }
}
