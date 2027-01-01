import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';
import { BackupSettings, Place, fromForm, toForm } from './backup.models';

const PATH = 'backup';
const LOOK_AGAIN_MS = 15_000;
const PLACES: Place[] = ['storage', 'server', 'folder', 'none'];
const HALF_HOURS = Array.from(
  { length: 48 },
  (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`
);

/** Where and when the script on the database server backs up, and how the last ones went. */
@Component({
  selector: 'app-backup',
  imports: [DatePipe, MatButtonModule, TranslatePipe, LoadProblem],
  templateUrl: './backup.html',
  styleUrls: ['../../shared/details.scss', './backup.scss'],
})
export class Backup {
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  protected readonly settings = signal<BackupSettings | null>(null);
  protected readonly problem = signal('');
  protected readonly busy = signal(false);

  protected readonly results = computed(() => {
    const state = this.settings()?.state;
    return state
      ? [
          { name: 'backup.last', at: state.lastBackupAt, error: state.backupError },
          { name: 'backup.last_check', at: state.lastCheckAt, error: state.checkError },
          { name: 'backup.last_test', at: state.lastTestAt, error: state.testError },
        ]
      : [];
  });
  protected readonly where = computed(() => {
    const x = this.settings();
    if (x?.place === 'storage') return `${x.serviceAddress}/${x.bucket}`;
    if (x?.place === 'server') return `${x.serverUser}@${x.serverHost}:${x.folder}`;
    return x?.place === 'folder' ? x.folder : '';
  });
  /** The most important thing to know, as a key of the language files. */
  protected readonly notice = computed(() => {
    const x = this.settings();
    if (!x) return '';
    if (!x.state.scriptRuns) return 'backup.no_script';
    if (x.state.waiting) return 'backup.waiting';
    if (x.state.applyError) return 'backup.not_used';
    return x.place === 'none' ? 'backup.is_off' : '';
  });

  constructor() {
    this.load();
    const timer = setInterval(() => document.hidden || this.look(), LOOK_AGAIN_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected async load() {
    this.problem.set('');
    try {
      this.settings.set(await this.api.get<BackupSettings>(PATH));
    } catch (err) {
      const elsewhere = err instanceof HttpErrorResponse && err.status === 403;
      this.problem.set(
        elsewhere ? this.translate.instant('backup.main_only') : this.messages.textOf(err)
      );
    }
  }

  /** Shows how the server is getting on. When that fails for once, what was read before stays. */
  private async look() {
    if (!this.settings() || this.busy()) return;
    try {
      this.settings.set(await this.api.get<BackupSettings>(PATH));
    } catch (err) {
      console.warn('The state of the backup could not be read', (err as HttpErrorResponse).status);
    }
  }

  protected async change() {
    const now = this.settings();
    if (!now) return;
    const at = (place: Place) => (x: { place: Place }) => x.place === place;
    const saved = await this.records.edit({
      title: 'backup.settings',
      fields: [
        {
          key: 'place',
          label: 'backup.where',
          kind: 'choice',
          required: true,
          choices: PLACES.map(x => ({ value: x, label: `backup.at_${x}` })),
        },
        {
          key: 'serviceAddress',
          label: 'backup.address',
          hint: 'backup.address_hint',
          required: true,
          when: at('storage'),
        },
        {
          key: 'bucket',
          label: 'backup.bucket',
          hint: 'backup.bucket_hint',
          required: true,
          when: at('storage'),
        },
        { key: 'accessKey', label: 'backup.access_key', required: true, when: at('storage') },
        {
          key: 'secretKey',
          label: 'backup.secret_key',
          hint: now.hasSecretKey ? 'backup.keep_empty' : undefined,
          kind: 'password',
          required: !now.hasSecretKey,
          when: at('storage'),
        },
        { key: 'region', label: 'backup.region', hint: 'backup.region_hint', when: at('storage') },
        {
          key: 'bucketInHost',
          label: 'backup.bucket_in_host',
          kind: 'switch',
          when: at('storage'),
        },
        {
          key: 'serverHost',
          label: 'backup.host',
          hint: 'backup.host_hint',
          required: true,
          when: at('server'),
        },
        {
          key: 'serverPort',
          label: 'backup.port',
          kind: 'number',
          required: true,
          min: 1,
          max: 65535,
          when: at('server'),
        },
        { key: 'serverUser', label: 'backup.user', required: true, when: at('server') },
        {
          key: 'folder',
          label: 'backup.folder',
          hint: 'backup.folder_hint',
          required: true,
          when: x => x.place === 'server' || x.place === 'folder',
        },
        {
          key: 'times',
          label: 'backup.times',
          kind: 'choices',
          required: true,
          choices: [...new Set([...HALF_HOURS, ...now.times])]
            .sort()
            .map(x => ({ value: x, name: x })),
        },
        {
          key: 'keepDays',
          label: 'backup.keep_days',
          kind: 'number',
          required: true,
          min: 7,
          max: 365,
        },
        { key: 'telegramChatId', label: 'backup.chat', hint: 'backup.chat_hint' },
        {
          key: 'telegramToken',
          label: 'backup.token',
          hint: now.hasTelegramToken ? 'backup.keep_empty' : 'backup.token_hint',
          kind: 'password',
        },
        { key: 'heartbeatUrl', label: 'backup.heartbeat', hint: 'backup.heartbeat_hint' },
      ],
      value: toForm(now),
      save: async x =>
        this.settings.set((await this.api.save(PATH, false, fromForm(x))) as BackupSettings),
    });
    if (saved) this.messages.done('backup.saved');
  }

  protected async run() {
    this.busy.set(true);
    try {
      await this.api.save(`${PATH}/run`, true, {});
      this.messages.done('backup.begins');
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.look();
  }
}
