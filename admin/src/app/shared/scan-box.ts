import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';

/** A scan that is wrong for a reason the page itself knows. Its message is shown as it is. */
export class ScanProblem extends Error {}

/**
 * Takes the number of one piece after another. A barcode scanner types it and presses Enter; it can
 * also be typed by hand. The cursor stays in the box, and what came of the last scan stands below.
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
      gap: 10px;
      align-items: center;
    }

    mat-form-field {
      flex: 0 1 340px;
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

  /** Books the piece and gives the line to show. When it fails, the reason of the API is shown. */
  readonly work = input.required<(uid: string) => Promise<string>>();
  readonly off = input(false);

  protected readonly last = signal<{ text: string; bad: boolean } | null>(null);
  /** A scanner can be faster than the network, so scans wait for the one before. */
  private queue = Promise.resolve();

  protected scan() {
    const box = this.box().nativeElement;
    const uid = box.value.trim();
    box.value = '';
    box.focus();
    if (uid) this.queue = this.queue.then(() => this.run(uid));
  }

  private async run(uid: string) {
    try {
      this.last.set({ text: await this.work()(uid), bad: false });
    } catch (err) {
      this.last.set({
        text: `${uid}: ${err instanceof ScanProblem ? err.message : this.messages.textOf(err)}`,
        bad: true,
      });
      // Felt on a phone when nobody looks at the screen.
      navigator.vibrate?.(200);
    }
  }
}
