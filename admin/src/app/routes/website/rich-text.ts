import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';

const TOOLS = [
  { icon: 'format_bold', name: 'bold' },
  { icon: 'format_italic', name: 'italic' },
  { icon: 'format_underlined', name: 'underline' },
  { icon: 'title', name: 'formatBlock', value: 'h2' },
  { icon: 'notes', name: 'formatBlock', value: 'p' },
  { icon: 'format_list_bulleted', name: 'insertUnorderedList' },
  { icon: 'format_list_numbered', name: 'insertOrderedList' },
];

/**
 * A text with headings, lists and links, in HTML. The browser does the editing, so nothing has to
 * be downloaded for it. The API takes out whatever could run as script.
 */
@Component({
  selector: 'app-rich-text',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  template: `
    <div class="tools" role="toolbar" [attr.aria-label]="label() | translate">
      @for (tool of tools; track tool.icon) {
        <button
          matIconButton
          type="button"
          [attr.aria-label]="'write.' + tool.icon | translate"
          (mousedown)="$event.preventDefault()"
          (click)="apply(tool.name, tool.value)"
        >
          <mat-icon [svgIcon]="tool.icon" />
        </button>
      }
      <button
        matIconButton
        type="button"
        [attr.aria-label]="'write.link' | translate"
        (mousedown)="$event.preventDefault()"
        (click)="openLink()"
      >
        <mat-icon svgIcon="link" />
      </button>
    </div>
    @if (range) {
      <div class="link">
        <input
          #address
          type="url"
          placeholder="https://"
          [attr.aria-label]="'site.link' | translate"
          (keydown.enter)="$event.preventDefault(); link(address.value)"
        />
        <button matButton type="button" (click)="link(address.value)">
          {{ 'write.add_link' | translate }}
        </button>
      </div>
    }
    <div
      #page
      class="page"
      contenteditable="true"
      role="textbox"
      aria-multiline="true"
      tabindex="0"
      [attr.aria-label]="label() | translate"
      (input)="tell()"
      (paste)="paste($event)"
    ></div>
  `,
  styles: `
    :host {
      display: block;
      border: 1px solid var(--line);
      border-radius: min(var(--radius), 8px);
    }

    .tools,
    .link {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 4px;
      border-bottom: 1px solid var(--line);
    }

    .link input {
      flex: 1;
      min-width: 0;
      padding: 8px;
      font: inherit;
      color: inherit;
      background: transparent;
      border: 1px solid var(--line);
      border-radius: 6px;
    }

    .page {
      min-height: 260px;
      padding: 12px 16px;
      overflow-wrap: anywhere;
    }

    .page:focus-visible {
      outline: 2px solid var(--pri);
    }
  `,
})
export class RichText {
  readonly label = input.required<string>();
  /** What the editor begins with. Later changes come from the person who types. */
  readonly value = input.required<string>();
  readonly changed = output<string>();
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');
  protected readonly tools = TOOLS;
  /** Where a link will go, while its address is typed. */
  protected range: Range | null = null;

  constructor() {
    effect(() => {
      const page = this.page().nativeElement;
      // Parsed in a document of its own, where nothing loads or runs, and only then moved here.
      const parsed = new DOMParser().parseFromString(this.value(), 'text/html');
      if (page.innerHTML !== parsed.body.innerHTML) page.replaceChildren(...cleaned(parsed.body));
    });
  }

  protected apply(command: string, value?: string) {
    this.page().nativeElement.focus();
    // Called old by the standard, but every browser has it and nothing has taken its place.
    document.execCommand(command, false, value);
    this.tell();
  }

  protected openLink() {
    const selection = getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    this.range =
      !this.range && range && this.page().nativeElement.contains(range.startContainer)
        ? range
        : null;
  }

  protected link(address: string) {
    const range = this.range;
    this.range = null;
    if (!range || !address.trim()) return;
    const selection = getSelection()!;
    this.page().nativeElement.focus();
    selection.removeAllRanges();
    selection.addRange(range);
    if (range.collapsed) document.execCommand('insertText', false, address.trim());
    if (range.collapsed) selection.modify('extend', 'backward', 'word');
    this.apply('createLink', address.trim());
  }

  /** Only the words: what other pages and Word bring along would spoil the look of the website. */
  protected paste(event: ClipboardEvent) {
    event.preventDefault();
    document.execCommand('insertText', false, event.clipboardData?.getData('text/plain') ?? '');
  }

  protected tell() {
    const page = this.page().nativeElement;
    this.changed.emit(page.textContent?.trim() ? page.innerHTML : '');
  }
}

/** The API has cleaned it when it was saved. This is for posts from before that. */
function cleaned(body: HTMLElement): Node[] {
  body.querySelectorAll('script, style, iframe, object, embed, form').forEach(x => x.remove());
  for (const element of body.querySelectorAll('*'))
    for (const { name, value } of [...element.attributes])
      if (name.startsWith('on') || /^\s*(javascript|data):/i.test(value))
        element.removeAttribute(name);
  return [...body.childNodes];
}
