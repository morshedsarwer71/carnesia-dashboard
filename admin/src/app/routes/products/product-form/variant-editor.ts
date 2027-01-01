import { Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { VariantDraft } from './variants';

/** Colours and sizes, and the SKU and price of each pair. */
@Component({
  selector: 'app-variant-editor',
  imports: [MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, TranslatePipe],
  templateUrl: './variant-editor.html',
  styleUrl: './variant-editor.scss',
})
export class VariantEditor {
  readonly draft = input.required<VariantDraft>();
  /** True after the first try to save, when what is missing may be marked. */
  readonly tried = input(false);

  protected price(text: string) {
    return text === '' ? null : Number(text);
  }
}
