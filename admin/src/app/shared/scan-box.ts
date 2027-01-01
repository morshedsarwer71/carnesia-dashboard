import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';

/** A scan that is wrong for a reason the page itself knows. Its message is shown as it is. */
export class ScanProblem extends Error {}

/**
 * Takes one label after another. A barcode scanner types it and presses Enter; it can also be typed
 * by hand. Goods that share one label can be booked several at a time. The cursor stays in the box,
 * and what came of the last scan stands below.
 */
@Component({
  selector: 'app-scan-box',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, TranslatePipe],
  template: `
    <form (submit)="$event.preventDefault(); scan()">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'scan.label' | translate }}</mat-label>
        <input
          #box
          matInput
          autocomplete="off"
          autocapitalize="off"
          enterkeyhint="done"
          spellcheck="false"
          [disabled]="off()"
        />
      </mat-form-field>
      @if (counts()) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="amount">
          <mat-label>{{ 'scan.amount' | translate }}</mat-label>
          <input
            #amount
            matInput
            type="number"
            inputmode="numeric"
            min="1"
            max="1000"
            value="1"
            [disabled]="off()"
          />
        </mat-form-field>
      }
      <button matButton="tonal" type="submit" [disabled]="off()">
        {{ 'scan.go' | translate }}
      </button>
    </form>
    <p role="status" [class.bad]="last()?.bad">{{ last()?.text ?? ('scan.hint' | translate) }}</p>
  `,
  styles: `
    :host {
      display: grid;
      gap: 8px;
    }

    form {
      display: flex;
      /* On a phone the code gets a line of its own. */
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
    }

    mat-form-field {
      flex: 0 1 340px;
    }

    .amount {
      flex: 0 0 98px;
    }

    button {
      flex: none;
    }

    p {
      margin: 0;
      font-weight: 600;
      color: var(--c4);
      overflow-wrap: anywhere;
    }

    .bad {
      color: var(--c3);
    }
  `,
})
export class ScanBox {
  private readonly messages = inject(MessageService);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  private readonly amount = viewChild<ElementRef<HTMLInputElement>>('amount');

  /** Books the goods and gives the line to show. When it fails, the reason of the API is shown. */
  readonly work = input.required<(code: string, quantity: number) => Promise<string>>();
  /** Several pieces with the same label can be booked at once. */
  readonly counts = input(true);
  readonly off = input(false);

  protected readonly last = signal<{ text: string; bad: boolean } | null>(null);
  /** A scanner can be faster than the network, so scans wait for the one before. */
  private queue = Promise.resolve();

  protected scan() {
    const box = this.box().nativeElement;
    const code = box.value.trim();
    const amount = this.amount()?.nativeElement;
    // A scanner that hits the small box types a whole number of a piece into it.
    const quantity = Math.min(1000, Math.max(1, Math.trunc(amount?.valueAsNumber || 1)));
    box.value = '';
    box.focus();
    if (!code) return;
    if (amount) amount.value = '1';
    this.queue = this.queue.then(() => this.run(code, quantity));
  }

  private async run(code: string, quantity: number) {
    try {
      this.last.set({ text: await this.work()(code, quantity), bad: false });
    } catch (err) {
      this.last.set({
        text: `${code}: ${err instanceof ScanProblem ? err.message : this.messages.textOf(err)}`,
        bad: true,
      });
      // Felt on a phone when nobody looks at the screen.
      navigator.vibrate?.(200);
    }
  }
}
