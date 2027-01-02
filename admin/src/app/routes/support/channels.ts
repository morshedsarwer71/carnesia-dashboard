import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { APP_CONFIG } from '@core/config';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { firstValueFrom } from 'rxjs';
import { SupportApi } from './support.api';
import { ChannelKeys, ChannelState } from './support.models';

/** Where customers can write: the shop's website, its Facebook page with Instagram, and its WhatsApp number. */
@Component({
  selector: 'app-channels',
  imports: [MatButtonModule, TranslatePipe, LoadProblem],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (!data.hasValue()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else {
      <section class="card">
        <h2>{{ 'support.channel_website' | translate }}</h2>
        <p class="muted">{{ 'support.about_website' | translate }}</p>
        <code>{{ script() }}</code>
        <div>
          <button matButton="outlined" type="button" (click)="copy()">
            {{ 'support.copy' | translate }}
          </button>
        </div>
      </section>
      @for (one of data.value().channels; track one.kind) {
        <section class="card">
          <div class="head">
            <h2>{{ 'support.kind_' + one.kind | translate }}</h2>
            <span class="pill" [style.--k]="one.connected ? 'var(--c4)' : 'var(--c3)'">
              {{ (one.connected ? 'parcel.connected' : 'parcel.not_connected') | translate }}
            </span>
          </div>
          @if (one.connected) {
            <p>
              {{ one.name }}
              @if (one.kind === 'facebook') {
                <span class="muted">
                  {{
                    (one.instagram ? 'support.with_instagram' : 'support.no_instagram') | translate
                  }}
                </span>
              }
            </p>
            <p [class.wrong]="!one.isHeard" [class.muted]="one.isHeard">
              {{ (one.isHeard ? 'support.heard' : 'support.enter_hook') | translate }}
            </p>
            <dl>
              <dt>Callback URL</dt>
              <dd>
                <code>{{ base + one.hookPath }}</code>
              </dd>
              <dt>Verify token</dt>
              <dd>
                <code>{{ one.verifyToken }}</code>
              </dd>
            </dl>
          } @else {
            <p class="muted">{{ 'support.about_' + one.kind | translate }}</p>
          }
          <div class="head">
            <button matButton="filled" type="button" (click)="connect(one)">
              {{ (one.connected ? 'support.connect_again' : 'support.connect') | translate }}
            </button>
            @if (one.connected) {
              <button matButton type="button" (click)="disconnect(one)">
                {{ 'parcel.disconnect' | translate }}
              </button>
            }
          </div>
        </section>
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 16px;
      max-width: 720px;
      margin-top: 12px;
    }

    .head {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      align-items: center;
    }

    p,
    dl,
    dd {
      margin: 0;
    }

    dd {
      margin-bottom: 8px;
    }

    code {
      overflow-wrap: anywhere;
      user-select: all;
    }

    .wrong {
      color: var(--c3);
    }
  `,
})
export class ChannelsPage {
  private readonly api = inject(SupportApi);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly records = inject(Records);
  /** Where others reach the API. */
  protected readonly base = inject(APP_CONFIG).apiUrl || location.origin;

  protected readonly data = resource({ loader: () => this.api.channels() });
  protected readonly problem = problemOfResource(this.data);
  protected readonly script = computed(() => {
    const src = `${this.base}/api/v1/shop/support/chat-button`;
    return `<script src="${src}" data-merchant="${this.data.value()?.merchant}" async></script>`;
  });

  protected async copy() {
    await navigator.clipboard.writeText(this.script());
    this.messages.done('support.copied');
  }

  protected async connect({ kind }: ChannelState) {
    const isWhatsApp = kind === 'whatsapp';
    const saved = await this.records.edit<ChannelKeys>({
      title: 'support.kind_' + kind,
      fields: [
        {
          key: 'id',
          label: isWhatsApp ? 'support.number_id' : 'support.page_id',
          required: true,
          maxLength: 50,
        },
        ...(isWhatsApp
          ? [
              {
                key: 'businessId' as const,
                label: 'support.business_id',
                required: true,
                maxLength: 50,
              },
            ]
          : []),
        { key: 'token', label: 'support.token', kind: 'long', required: true, maxLength: 1000 },
        {
          key: 'appSecret',
          label: 'support.app_secret',
          hint: 'support.secret_hint',
          required: true,
          maxLength: 200,
        },
      ],
      value: { id: '', businessId: '', token: '', appSecret: '' },
      save: x => this.api.connect(kind, x),
    });
    if (saved) this.data.reload();
  }

  protected async disconnect({ kind }: ChannelState) {
    const ask = { text: 'support.ask_disconnect', yes: 'parcel.disconnect' };
    if (!(await firstValueFrom(this.confirm.ask(ask)))) return;
    await this.api.disconnect(kind).catch(() => null);
    this.data.reload();
  }
}
