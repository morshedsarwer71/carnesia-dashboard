import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { SiteLink, moved } from './look';

/** Names with their links, in the order of the website. The page holds a `<datalist id="site-pages">`. */
@Component({
  selector: 'app-link-list',
  imports: [MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, TranslatePipe],
  template: `
    @for (one of links(); track $index; let i = $index) {
      <div class="line">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'promo.name' | translate }}</mat-label>
          <input
            #name
            matInput
            maxlength="60"
            [value]="one.name"
            (input)="change(i, { name: name.value })"
          />
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'design.link' | translate }}</mat-label>
          <input
            #link
            matInput
            maxlength="500"
            list="site-pages"
            [value]="one.link"
            (input)="change(i, { link: link.value })"
          />
        </mat-form-field>
        <div class="do">
          <button
            matIconButton
            type="button"
            [disabled]="i === 0"
            [attr.aria-label]="'design.move_up' | translate: { name: one.name }"
            (click)="changed.emit(moved(links(), i, i - 1))"
          >
            <mat-icon svgIcon="arrow_upward" />
          </button>
          <button
            matIconButton
            type="button"
            [attr.aria-label]="'delete_one' | translate: { name: one.name }"
            (click)="drop(i)"
          >
            <mat-icon svgIcon="delete" />
          </button>
        </div>
      </div>
    }
    @if (links().length < most()) {
      <button matButton type="button" (click)="add()">
        <mat-icon svgIcon="add" />
        {{ 'design.add_link' | translate }}
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 10px;
      justify-items: start;
    }

    .line {
      display: grid;
      grid-template-columns: 1fr 1.4fr auto;
      gap: 8px;
      align-items: center;
      width: 100%;
    }

    .do {
      display: flex;
    }

    @media (width < 600px) {
      .line {
        grid-template-columns: 1fr auto;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--line);
      }

      .line mat-form-field:nth-child(2) {
        grid-row: 2;
        grid-column: 1 / -1;
      }
    }
  `,
})
export class LinkList {
  readonly links = input.required<SiteLink[]>();
  readonly most = input.required<number>();
  readonly changed = output<SiteLink[]>();
  protected readonly moved = moved;

  protected change = (index: number, part: Partial<SiteLink>) =>
    this.changed.emit(this.links().map((x, i) => (i === index ? { ...x, ...part } : x)));
  protected drop = (index: number) => this.changed.emit(this.links().filter((_, i) => i !== index));
  protected add = () => this.changed.emit([...this.links(), { name: '', link: '' }]);
}
