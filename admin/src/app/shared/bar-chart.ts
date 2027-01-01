import { Component, computed, input, signal } from '@angular/core';

export interface Bar {
  label: string;
  value: number;
  /** The value as people read it. */
  shown: string;
  /** More about it, shown on hover. */
  note?: string;
}

const ticks = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

/** Columns for one series over time. The page shows the same numbers in a table too. */
@Component({
  selector: 'app-bar-chart',
  template: `
    <div class="plot" role="group" [attr.aria-label]="label()" (pointerleave)="at.set(null)">
      @for (tick of [top(), top() / 2, 0]; track $index) {
        <span class="tick" [style.bottom.%]="top() ? (tick / top()) * 100 : 0">
          {{ text(tick) }}
        </span>
      }
      <div class="bars">
        @for (bar of bars(); track $index) {
          <div
            class="slot"
            role="img"
            tabindex="0"
            [class.on]="at() === $index"
            [attr.aria-label]="bar.label + ': ' + bar.shown"
            (pointerenter)="at.set($index)"
            (pointerdown)="at.set($index)"
            (focus)="at.set($index)"
            (blur)="at.set(null)"
          >
            <i [style.height.%]="top() ? (Math.max(0, bar.value) / top()) * 100 : 0"></i>
          </div>
        }
      </div>
      @if (shown(); as bar) {
        <div class="tip" role="status" [class.left]="at()! >= bars().length / 2">
          <strong>{{ bar.shown }}</strong>
          <span>{{ bar.label }}</span>
          @if (bar.note) {
            <span>{{ bar.note }}</span>
          }
        </div>
      }
    </div>
    <div class="ends" aria-hidden="true">
      <span>{{ bars()[0]?.label }}</span>
      <span>{{ bars().at(-1)?.label }}</span>
    </div>
  `,
  styles: `
    .plot {
      position: relative;
      height: 180px;
      margin: 10px 0 6px 48px;
      border-bottom: 1px solid var(--line);
    }

    .tick {
      position: absolute;
      right: 100%;
      left: -48px;
      transform: translateY(50%);
      font-size: 12px;
      color: var(--mut);
    }

    .bars {
      display: flex;
      height: 100%;
      background:
        linear-gradient(var(--line), var(--line)) top / 100% 1px no-repeat,
        linear-gradient(var(--line), var(--line)) center / 100% 1px no-repeat;
    }

    .slot {
      display: flex;
      flex: 1;
      align-items: flex-end;
      justify-content: center;
      min-width: 0;
      padding: 0 1px;
      outline-offset: -2px;
    }

    i {
      width: 100%;
      max-width: 24px;
      background: var(--c1);
      border-radius: 4px 4px 0 0;
    }

    .bars:has(.on) .slot:not(.on) i {
      opacity: 0.45;
    }

    .tip {
      position: absolute;
      top: 4px;
      right: 4px;
      display: grid;
      padding: 8px 12px;
      font-size: 13.5px;
      pointer-events: none;
      background: var(--pan);
      border: 1px solid var(--line);
      border-radius: 8px;

      &.left {
        right: auto;
        left: 4px;
      }

      strong {
        font-size: 16px;
      }

      span {
        color: var(--mut);
      }
    }

    .ends {
      display: flex;
      justify-content: space-between;
      margin-left: 48px;
      font-size: 12px;
      color: var(--mut);
    }
  `,
})
export class BarChart {
  readonly bars = input.required<Bar[]>();
  /** What the columns are. */
  readonly label = input.required<string>();

  protected readonly Math = Math;
  protected readonly at = signal<number | null>(null);
  protected readonly shown = computed(() => this.bars()[this.at() ?? -1]);
  /** A round number that no column passes. */
  protected readonly top = computed(() => roundUp(Math.max(0, ...this.bars().map(x => x.value))));
  protected text = (tick: number) => ticks.format(tick);
}

/** 1, 2, 4, 5 or 10 times a power of ten, so that half of it is a clean number too. */
export function roundUp(value: number): number {
  if (value <= 0) return 0;
  const unit = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 4, 5, 10].find(x => x * unit >= value) ?? 10) * unit;
}
