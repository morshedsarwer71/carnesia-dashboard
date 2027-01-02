import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { ChatPane } from './chat-pane';
import { everyFewSeconds } from './every';
import { SupportApi } from './support.api';
import { BOXES, Box, ChatLine, InboxState } from './support.models';

/** The chats with customers from every channel: the lists on one side, the open chat on the other. */
@Component({
  selector: 'app-inbox',
  imports: [
    DatePipe,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    TranslatePipe,
    LoadProblem,
    ChatPane,
  ],
  template: `
    <div class="inbox" [class.open]="chat()">
      <section class="lists">
        <mat-slide-toggle
          [checked]="state()?.isOn ?? false"
          [disabled]="!state()"
          (change)="turn($event.checked)"
        >
          {{ (state()?.isOn ? 'support.on' : 'support.off') | translate }}
        </mat-slide-toggle>
        <nav class="tabs" [attr.aria-label]="'support.chats' | translate">
          @for (one of boxes; track one) {
            <a
              [routerLink]="[]"
              [queryParams]="{ box: one }"
              [class.on]="one === list()"
              [attr.aria-current]="one === list() ? 'page' : null"
            >
              {{ 'support.box_' + one | translate }}
              @if (countOf(one); as count) {
                <span class="count">{{ count }}</span>
              }
            </a>
          }
        </nav>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'support.search' | translate }}</mat-label>
          <input #box matInput type="search" [value]="text()" (input)="search(box.value)" />
        </mat-form-field>
        @if (problem() && !chats()) {
          <app-load-problem [text]="problem()" (again)="load()" />
        } @else {
          <ul>
            @for (one of chats(); track one.id) {
              <li>
                <a
                  [routerLink]="[]"
                  [queryParams]="{ box: list(), chat: one.id }"
                  [class.on]="one.id === chat()"
                  [attr.aria-current]="one.id === chat() ? 'true' : null"
                >
                  <span class="line">
                    <strong>{{ one.name || ('support.no_name' | translate) }}</strong>
                    <span class="muted">{{ one.lastAt | date: timeOf(one) }}</span>
                  </span>
                  <span class="line">
                    <span class="last" [class.new]="one.unread">{{ one.lastText }}</span>
                    @if (one.unread) {
                      <span
                        class="count"
                        [attr.aria-label]="'support.unread' | translate: { count: one.unread }"
                      >
                        {{ one.unread }}
                      </span>
                    }
                  </span>
                  <span class="muted small">
                    {{ 'support.channel_' + one.channel | translate }}
                    @if (list() !== 'mine') {
                      · {{ one.agent ?? ('support.nobody' | translate) }}
                    }
                  </span>
                </a>
              </li>
            } @empty {
              <li class="muted none">
                {{ (chats() ? 'support.none' : 'loading') | translate }}
              </li>
            }
          </ul>
        }
      </section>
      @if (chat(); as id) {
        <app-chat-pane [id]="id" (changed)="load()" (back)="show(null)" />
      } @else {
        <p class="empty hint">{{ 'support.choose' | translate }}</p>
      }
    </div>
  `,
  styles: `
    .inbox {
      display: grid;
      grid-template-columns: minmax(250px, 320px) minmax(0, 1fr);
      gap: 16px;
      align-items: start;
      margin-top: 12px;
    }

    .lists {
      display: grid;
      gap: 12px;
    }

    .tabs a {
      padding-inline: 10px;
    }

    .count {
      flex: none;
      padding: 1px 8px;
      font-size: 13px;
      font-weight: 600;
      color: var(--on);
      background: var(--pri);
      border-radius: 99px;
    }

    ul {
      max-height: calc(100dvh - 330px);
      min-height: 240px;
      padding: 0;
      margin: 0;
      overflow-y: auto;
      list-style: none;
      background: var(--pan);
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }

    li a {
      display: grid;
      gap: 2px;
      padding: 10px 14px;
      color: inherit;
      text-decoration: none;
      border-bottom: 1px solid var(--line);

      &.on {
        background: var(--tile);
      }
    }

    .line {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
      min-width: 0;
    }

    strong,
    .last {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .last.new {
      font-weight: 600;
    }

    .small {
      font-size: 13px;
    }

    .none {
      padding: 20px 14px;
    }

    @media (width < 900px) {
      .inbox {
        grid-template-columns: minmax(0, 1fr);
      }

      .hint,
      .open .lists {
        display: none;
      }

      ul {
        max-height: none;
      }
    }
  `,
})
export class Inbox {
  private readonly api = inject(SupportApi);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  readonly box = input('');
  readonly chat = input(null, { transform: (x: string | undefined) => Number(x) || null });

  protected readonly boxes = BOXES;
  protected readonly text = signal('');
  protected readonly chats = signal<ChatLine[] | null>(null);
  protected readonly state = signal<InboxState | null>(null);
  protected readonly problem = signal('');
  private typing?: ReturnType<typeof setTimeout>;

  protected list = (): Box => BOXES.find(x => x === this.box()) ?? 'mine';

  constructor() {
    effect(() => {
      this.list();
      untracked(() => {
        this.chats.set(null);
        this.load();
      });
    });
    everyFewSeconds(() => this.load());
  }

  protected countOf(box: Box) {
    return box === 'mine' ? this.state()?.mine : box === 'nobody' ? this.state()?.nobody : 0;
  }

  protected timeOf = (one: ChatLine) =>
    new Date(one.lastAt).toDateString() === new Date().toDateString() ? 'h:mm a' : 'dd/MM';

  protected search(text: string) {
    this.text.set(text);
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.load(), 300);
  }

  protected async load() {
    const [box, text] = [this.list(), this.text()];
    try {
      const [chats, state] = await Promise.all([this.api.chats(box, text), this.api.state()]);
      // Another list or word may have been chosen meanwhile
      if (box !== this.list() || text !== this.text()) return;
      this.chats.set(chats);
      this.state.set(state);
      this.problem.set('');
    } catch (err) {
      this.problem.set(this.messages.textOf(err));
    }
  }

  protected async turn(on: boolean) {
    try {
      await this.api.turnMe(on);
      this.messages.done(on ? 'support.now_on' : 'support.now_off');
    } catch {
      // The interceptor has shown and logged the error.
    }
    await this.load();
  }

  protected show = (chat: number | null) =>
    this.router.navigate([], { queryParams: { box: this.list(), chat } });
}
