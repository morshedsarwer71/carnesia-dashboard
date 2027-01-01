import { Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { ScanBy } from '@shared/labels';
import { PurchaseProgress, PurchaseStatus } from '../warehouse.models';
import { stepsOf } from './quantities';

/**
 * The way of a purchase from the approval to following each UID, with what is done and what is next.
 * All steps are always there, so nobody has to guess that there is one more.
 */
@Component({
  selector: 'app-purchase-steps',
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslatePipe],
  template: `
    <h2>{{ 'steps.title' | translate }}</h2>
    <ol>
      @for (step of steps(); track step.name) {
        <li
          [class.done]="step.state === 'done'"
          [class.now]="step.state === 'now'"
          [attr.aria-current]="step.state === 'now' ? 'step' : null"
        >
          <span class="mark" aria-hidden="true">
            @if (step.state === 'done') {
              <mat-icon svgIcon="check" />
            } @else {
              {{ $index + 1 }}
            }
          </span>
          <div>
            <strong>{{ 'steps.' + step.name | translate }}</strong>
            <small class="muted">
              @if (step.of) {
                {{ 'steps.count' | translate: { done: step.done, of: step.of } }}
              } @else if (step.state === 'later') {
                {{ 'steps.later' | translate }}
              }
            </small>
          </div>
          @if (step.name === 'labels' && step.done) {
            <a matButton [routerLink]="['/print/labels', order().poCode]">
              {{ 'steps.print' | translate }}
            </a>
          }
          @if (step.name === 'track') {
            @if (step.state !== 'later') {
              <a
                matButton="tonal"
                routerLink="/warehouse/pieces"
                [queryParams]="{ text: order().poCode }"
              >
                {{ 'steps.open_track' | translate }}
              </a>
            }
          } @else if (step.state === 'now' && can()[step.name]) {
            <button matButton="tonal" type="button" (click)="opened.emit(step.name)">
              {{ 'steps.open' | translate }}
            </button>
          }
        </li>
      }
    </ol>
    @if (!hasNumbers()) {
      <p class="muted">
        {{ 'steps.no_uid' | translate }}
        @if (isAdmin()) {
          <a routerLink="/label-settings">{{ 'labels.title' | translate }}</a>
        }
      </p>
    }
  `,
  styles: `
    p {
      margin: 0;
    }

    ol {
      display: grid;
      padding: 0;
      margin: 0;
      list-style: none;
    }

    li {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      align-items: center;
      min-height: 52px;
      padding: 6px 0;

      + li {
        border-top: 1px solid var(--line);
      }

      > div {
        flex: 1 1 130px;
      }
    }

    small {
      display: block;
      font-size: 13.5px;
    }

    .mark {
      display: grid;
      flex: none;
      place-items: center;
      width: 30px;
      height: 30px;
      font-weight: 600;
      color: var(--mut);
      border: 2px solid var(--line);
      border-radius: 50%;
    }

    .done .mark {
      color: var(--c4);
      border-color: currentColor;
    }

    .now .mark {
      color: var(--pan);
      background: var(--ink);
      border-color: var(--ink);
    }

    mat-icon {
      width: 20px;
      height: 20px;
    }
  `,
})
export class PurchaseSteps {
  readonly order = input.required<PurchaseProgress>();
  /** What this user may do now. */
  readonly can = input.required<Record<'approve' | 'receive' | 'labels' | 'shelf', boolean>>();
  /** The user wants to go to this step on the page. */
  readonly opened = output<string>();

  protected readonly isAdmin = inject(AuthService).isAdmin;
  protected readonly hasNumbers = computed(() =>
    this.order().items.some(x => x.scanBy === ScanBy.Piece)
  );
  protected readonly steps = computed(() => {
    const { items, statusId } = this.order();
    return stepsOf(
      items,
      statusId === PurchaseStatus.Waiting,
      statusId === PurchaseStatus.Received
    ).filter(x => x.name !== 'track' || this.hasNumbers());
  });
}
