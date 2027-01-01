import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { LANGUAGES, MODES, STYLES, SettingsService } from '@core/settings.service';
import { TranslatePipe } from '@ngx-translate/core';
import { tooShort } from '@shared/password';
import { Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';

@Component({
  selector: 'app-profile',
  imports: [MatButtonModule, MatButtonToggleModule, TranslatePipe],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  protected readonly user = inject(AuthService).user;
  protected readonly settings = inject(SettingsService);
  protected readonly styles = STYLES;
  protected readonly modes = MODES;
  protected readonly languages = LANGUAGES;
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);

  protected async changePassword() {
    const saved = await this.records.edit({
      title: 'profile.change_password',
      fields: [
        {
          key: 'oldPassword',
          label: 'profile.old_password',
          kind: 'password',
          isOld: true,
          required: true,
        },
        {
          key: 'newPassword',
          label: 'staff.new_password',
          hint: 'staff.password_hint',
          kind: 'password',
          required: true,
        },
        { key: 'again', label: 'profile.password_again', kind: 'password', required: true },
      ],
      value: { oldPassword: '', newPassword: '', again: '' },
      check: x =>
        tooShort(x.newPassword) ?? (x.newPassword === x.again ? null : 'profile.not_the_same'),
      save: ({ oldPassword, newPassword }) =>
        this.api.save('auth/password', false, { oldPassword, newPassword }),
    });
    if (saved) this.messages.done('profile.password_changed');
  }
}
