import { DatePipe } from '@angular/common';
import {
  Component,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  Injector,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { Records } from '@shared/record-dialog';
import { CustomerOrders } from './customer-orders';
import { everyFewSeconds } from './every';
import { SupportApi } from './support.api';
import { ChatLine, ChatText, isTooLate, merged } from './support.models';

/** One chat with its messages, the field for the answer, and the orders of the customer. */
@Component({
  selector: 'app-chat-pane',
  imports: [
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSlideToggleModule,
    TranslatePipe,
    LoadProblem,
    CustomerOrders,
  ],
  template: `
    @if (problem() && !chat()) {
      <app-load-problem [text]="problem()" (again)="look()" />
    }
    @if (chat(); as one) {
      <section class="card talk">
        <header>
          <button
            matIconButton
            class="back"
            type="button"
            [attr.aria-label]="'support.back' | translate"
            (click)="back.emit()"
          >
            <mat-icon svgIcon="arrow_back" />
          </button>
          <div class="who">
            <h2>{{ one.name || ('support.no_name' | translate) }}</h2>
            <p class="muted">
              {{ 'support.channel_' + one.channel | translate }} ·
              {{ one.agent ?? ('support.nobody' | translate) }}
              @if (one.isClosed) {
                · {{ 'support.closed' | translate }}
              }
            </p>
          </div>
          @if (!one.agentId) {
            <button matButton type="button" [disabled]="busy()" (click)="take()">
              {{ 'support.take' | translate }}
            </button>
          } @else if (mayGive) {
            <button matButton type="button" [disabled]="busy()" (click)="give()">
              {{ 'support.give' | translate }}
            </button>
          }
          <button matButton type="button" [disabled]="busy()" (click)="close(!one.isClosed)">
            {{ (one.isClosed ? 'support.open_again' : 'support.close') | translate }}
          </button>
        </header>

        <div #scroll class="texts" role="log" [attr.aria-label]="'support.messages' | translate">
          @if (hasOlder()) {
            <button matButton type="button" (click)="older()">
              {{ 'support.older' | translate }}
            </button>
          }
          @for (text of texts(); track text.id) {
            <div class="text" [class.ours]="!text.fromCustomer" [class.note]="text.isNote">
              @if (text.isNote) {
                <strong>{{ 'support.note' | translate }}</strong>
              }
              @if (text.attachmentUrl; as url) {
                @if (text.attachmentKind === 'image') {
                  <a [href]="url" target="_blank" rel="noopener noreferrer">
                    <img
                      [src]="url"
                      [alt]="'support.picture' | translate"
                      referrerpolicy="no-referrer"
                    />
                  </a>
                } @else {
                  <a [href]="url" target="_blank" rel="noopener noreferrer">
                    {{ 'support.attachment' | translate: { kind: text.attachmentKind } }}
                  </a>
                }
              } @else if (text.attachmentKind) {
                <em>{{ 'support.in_app' | translate: { kind: text.attachmentKind } }}</em>
              }
              @if (text.text) {
                <p>{{ text.text }}</p>
              }
              <small>
                {{ text.at | date: 'dd/MM h:mm a' }}
                @if (!text.fromCustomer) {
                  · {{ text.author ?? ('support.from_app' | translate) }}
                }
              </small>
              @if (text.problem) {
                <small class="wrong">{{ 'support.not_sent' | translate }} {{ text.problem }}</small>
              }
            </div>
          }
        </div>

        @if (tooLate() && !isNote()) {
          <p class="wrong">{{ 'support.too_late' | translate }}</p>
        }
        <form (submit)="$event.preventDefault(); send(box)">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>
              {{ (isNote() ? 'support.write_note' : 'support.write') | translate }}
            </mat-label>
            <textarea
              #box
              matInput
              rows="2"
              maxlength="2000"
              (keydown.control.enter)="send(box)"
              (keydown.meta.enter)="send(box)"
            ></textarea>
          </mat-form-field>
          <div class="send">
            <mat-slide-toggle [checked]="isNote()" (change)="isNote.set($event.checked)">
              {{ 'support.as_note' | translate }}
            </mat-slide-toggle>
            <button matButton="filled" type="submit" [disabled]="busy()">
              {{ (busy() ? 'support.sending' : 'support.send') | translate }}
            </button>
          </div>
        </form>
      </section>

      <section class="card side">
        <h2>{{ 'support.customer' | translate }}</h2>
        <div>
          @if (one.phone) {
            <a [href]="'tel:' + one.phone">{{ one.phone }}</a>
            @if (!one.isPhoneSure) {
              <p class="muted">{{ 'support.phone_unsure' | translate }}</p>
            }
          } @else {
            <p class="muted">{{ 'support.no_phone' | translate }}</p>
          }
          <button matButton type="button" (click)="phone(one)">
            {{ (one.phone ? 'support.change_phone' : 'support.add_phone') | translate }}
          </button>
        </div>
        @if (seesOrders) {
          <app-customer-orders [phone]="one.phone ?? ''" />
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(220px, 290px);
      gap: 16px;
      align-items: start;
    }

    header,
    .send {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      align-items: center;
    }

    .who {
      flex: 1 1 160px;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .back {
      display: none;
    }

    .texts {
      display: flex;
      flex-direction: column;
      gap: 8px;
      height: calc(100dvh - 420px);
      min-height: 260px;
      overflow-y: auto;
    }

    .text {
      display: grid;
      gap: 2px;
      align-self: flex-start;
      max-width: min(85%, 520px);
      padding: 8px 12px;
      overflow-wrap: anywhere;
      background: var(--tile);
      border-radius: 12px;

      &.ours {
        align-self: flex-end;
        background: color-mix(in srgb, var(--pri) 14%, var(--pan));
      }

      &.note {
        background: color-mix(in srgb, var(--c2) 18%, var(--pan));
      }

      p {
        margin: 0;
        white-space: pre-wrap;
      }

      img {
        display: block;
        max-width: 100%;
        max-height: 240px;
        border-radius: 8px;
      }

      small {
        color: var(--mut);
      }

      small.wrong {
        color: var(--c3);
      }
    }

    .wrong {
      margin: 0;
      color: var(--c3);
    }

    form {
      display: grid;
      gap: 8px;
    }

    .send {
      justify-content: space-between;
    }

    @media (width < 1250px) {
      :host {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    @media (width < 900px) {
      .back {
        display: inline-block;
      }

      .texts {
        height: auto;
        max-height: 55dvh;
        min-height: 0;
      }
    }
  `,
})
export class ChatPane {
  readonly id = input.required<number>();
  /** Something changed that the lists show. */
  readonly changed = output();
  readonly back = output();

  private readonly api = inject(SupportApi);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(MessageService);
  private readonly records = inject(Records);
  private readonly injector = inject(Injector);
  private readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');

  protected readonly mayGive = this.auth.can('support.manage');
  protected readonly seesOrders = this.auth.can('orders.view');
  protected readonly chat = signal<ChatLine | null>(null);
  protected readonly texts = signal<ChatText[]>([]);
  protected readonly hasOlder = signal(false);
  protected readonly isNote = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected tooLate = () => isTooLate(this.chat()!);

  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        this.chat.set(null);
        this.texts.set([]);
        this.isNote.set(false);
        this.problem.set('');
        this.look();
      });
    });
    everyFewSeconds(() => this.look());
  }

  protected async look() {
    const id = this.id();
    try {
      const page = await this.api.chat(id);
      if (id !== this.id()) return;
      const isFirst = !this.chat();
      const last = this.texts().at(-1)?.id;
      this.chat.set(page.chat);
      this.texts.update(x => merged(x, page.messages));
      if (isFirst) this.hasOlder.set(page.hasOlder);
      if (last !== this.texts().at(-1)?.id) this.toEnd(isFirst);
      if (isFirst && page.chat.unread === 0) this.changed.emit();
      this.problem.set('');
    } catch (err) {
      if (id === this.id()) this.problem.set(this.messages.textOf(err));
    }
  }

  /** Shows the newest message, unless somebody is reading further up. */
  private toEnd(always = false) {
    const box = () => this.scroll()?.nativeElement;
    const before = box();
    const isNear = !before || before.scrollHeight - before.scrollTop - before.clientHeight < 120;
    if (always || isNear)
      afterNextRender(() => box()?.scrollTo({ top: box()!.scrollHeight }), {
        injector: this.injector,
      });
  }

  protected older = () =>
    this.work(async () => {
      const page = await this.api.chat(this.id(), this.texts()[0].id);
      this.texts.update(x => merged(x, page.messages));
      this.hasOlder.set(page.hasOlder);
    });

  protected async send(box: HTMLTextAreaElement) {
    const text = box.value.trim();
    if (!text) return;
    await this.work(async () => {
      const sent = await this.api.answer(this.id(), text, this.isNote());
      box.value = '';
      this.texts.update(x => merged(x, [sent]));
      this.toEnd(true);
      await this.look();
      this.changed.emit();
    });
  }

  protected take = () => this.change({ agentId: 'me' });

  protected close = (isClosed: boolean) => this.change({ isClosed });

  protected async give() {
    const agents = await this.api.agents().catch(() => null);
    if (!agents) return;
    const saved = await this.records.edit({
      title: 'support.give',
      fields: [
        {
          key: 'agentId',
          label: 'support.agent',
          kind: 'choice',
          required: true,
          choices: agents.map(x => ({ value: x.userId, name: x.name })),
        },
      ],
      value: { agentId: this.chat()!.agentId! },
      save: x => this.api.change(this.id(), x),
    });
    if (saved) this.after();
  }

  protected async phone(chat: ChatLine) {
    const saved = await this.records.edit({
      title: 'support.phone',
      fields: [{ key: 'phone', label: 'order.phone', maxLength: 30 }],
      value: { phone: chat.phone ?? '' },
      save: x => this.api.change(chat.id, x),
    });
    if (saved) this.after();
  }

  private change = (what: { agentId?: string; isClosed?: boolean }) =>
    this.work(async () => {
      await this.api.change(this.id(), what);
      this.after();
    });

  private after() {
    this.look();
    this.changed.emit();
  }

  private async work(what: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await what();
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
  }
}
