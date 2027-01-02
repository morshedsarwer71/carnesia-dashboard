import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { Records } from '@shared/record-dialog';
import { firstValueFrom } from 'rxjs';
import { DesignStudio } from './design-studio';
import { HomeBlocks } from './home-blocks';
import { LinkList } from './link-list';
import { COLOR_SETS, LinkGroup, Note, Outlet, SIGNS, hardToRead } from './look';
import { LookField, LookFields } from './look-fields';
import { LookPreview } from './look-preview';

const FONTS = ['Figtree', 'Inter', 'Nunito', 'Montserrat', 'Playfair'];
const DAYS = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const SHOP: LookField[] = [
  { key: 'name', max: 100 },
  { key: 'slogan', max: 200 },
  { key: 'logo', kind: 'picture', hint: 'design.logo_hint' },
  { key: 'icon', kind: 'picture', shape: 'icon', hint: 'design.icon_hint' },
  { key: 'phone', max: 30 },
  { key: 'phoneHours', max: 60, hint: 'design.phone_hours_hint' },
  { key: 'whatsApp', max: 25 },
  { key: 'email', max: 100 },
  { key: 'address', max: 300 },
  { key: 'founded', max: 4 },
];
const FOUND: LookField[] = [
  { key: 'title', max: 200, hint: 'design.title_hint' },
  { key: 'description', kind: 'long', max: 500, hint: 'design.description_hint' },
  { key: 'googleAnalytics', max: 22, hint: 'design.analytics_hint' },
  { key: 'metaPixel', max: 20 },
];
const color = (key: LookField['key']): LookField => ({ key, kind: 'color' });
const COLORS = [
  color('brandColor'),
  color('saleColor'),
  color('accentColor'),
  color('textColor'),
  color('pageColor'),
  color('softColor'),
  color('headerColor'),
  color('footerColor'),
];
const SHAPES: LookField[] = [
  { key: 'font', kind: 'choice', choices: FONTS },
  { key: 'headingFont', kind: 'choice', choices: FONTS },
  { key: 'corners', kind: 'choice', choices: ['Round', 'Soft', 'Sharp'] },
];
const TOP: LookField[] = [
  { key: 'menuCategories', kind: 'number', max: 12 },
  { key: 'searchHint', max: 60 },
  { key: 'hasTopBar', kind: 'switch', hint: 'design.top_bar_hint' },
];
const BOTTOM: LookField[] = [
  { key: 'footerCategories', kind: 'switch' },
  { key: 'paymentPicture', kind: 'picture', shape: 'banner' },
];
const FEATURES: LookField[] = [
  { key: 'hasWishlist', kind: 'switch' },
  { key: 'hasReviews', kind: 'switch' },
  { key: 'hasCombos', kind: 'switch' },
  { key: 'hasWhatsAppOrder', kind: 'switch', hint: 'design.whats_app_order_hint' },
  { key: 'hasChat', kind: 'switch' },
  { key: 'hasBlog', kind: 'switch' },
  { key: 'blogTitle', max: 60 },
];

/** Where a shop makes its website its own: what is changed here waits as a draft until it is published. */
@Component({
  selector: 'app-design',
  providers: [DesignStudio],
  imports: [
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatSelectModule,
    MatTabsModule,
    TranslatePipe,
    LoadProblem,
    HomeBlocks,
    LinkList,
    LookFields,
    LookPreview,
  ],
  templateUrl: './design.html',
  styleUrl: './design.scss',
})
export class DesignPage {
  protected readonly studio = inject(DesignStudio);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly records = inject(Records);

  protected readonly fields = { SHOP, FOUND, COLORS, SHAPES, TOP, BOTTOM, FEATURES };
  protected readonly colorSets = COLOR_SETS;
  protected readonly signs = SIGNS;
  protected readonly look = this.studio.look;
  protected readonly design = this.studio.design;
  protected readonly hard = computed(() => (this.look() ? hardToRead(this.look()!) : []));
  /** In words, for the line beside the buttons. */
  protected readonly state = computed(() =>
    this.studio.isChanged()
      ? 'design.not_saved'
      : this.design()?.hasDraft
        ? 'design.draft_waits'
        : 'design.all_published'
  );

  constructor() {
    void this.studio.load();
  }

  hasChanges = () => this.studio.isChanged();

  protected async save() {
    if (await this.studio.save()) this.messages.done('design.saved');
  }

  protected async publish() {
    if (await this.studio.publish()) this.messages.done('design.published');
  }

  /** Shows the draft on the website itself, in another tab. */
  protected async see() {
    // Opened at once: after the answer of the API the browser would take it for an advert.
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    if (this.studio.isChanged() && !(await this.studio.save())) return tab?.close();
    const { address, previewKey } = this.design()!;
    const url = previewKey ? `${address}/preview?key=${previewKey}` : `${address}/`;
    if (tab) tab.location.href = url;
  }

  protected async dropDraft() {
    const ask = { text: 'design.ask_drop', yes: 'design.drop_draft' };
    if (!(await firstValueFrom(this.confirm.ask(ask)))) return;
    if (!this.design()!.hasDraft) this.studio.look.set(this.design()!.look);
    else if (await this.studio.dropDraft()) this.messages.done('design.dropped');
  }

  protected async startAgain() {
    const ask = { text: 'design.ask_start', yes: 'design.start_again' };
    if (await firstValueFrom(this.confirm.ask(ask))) await this.studio.startAgain();
  }

  protected changeGroup(index: number, part: Partial<LinkGroup>) {
    this.studio.change({
      footerColumns: this.look()!.footerColumns.map((x, i) =>
        i === index ? { ...x, ...part } : x
      ),
    });
  }

  protected addGroup = () =>
    this.studio.change({
      footerColumns: [
        ...this.look()!.footerColumns,
        { title: '', links: [{ name: '', link: '' }] },
      ],
    });

  protected changeNote(index: number, part: Partial<Note>) {
    const notes = this.look()!.productNotes;
    this.studio.change({
      productNotes: notes.map((x, i) => (i === index ? { ...x, ...part } : x)),
    });
  }

  protected addNote = () =>
    this.studio.change({
      productNotes: [...this.look()!.productNotes, { sign: 'Shield', text: '' }],
    });

  protected without = <T>(list: T[], index: number) => list.filter((_, i) => i !== index);

  /** @param index -1 for a new one */
  protected editOutlet(index: number) {
    const outlets = this.look()!.outlets;
    const none = { address: '', addressBangla: null, closedOn: null, map: null, phone: null };
    return this.records.edit<Outlet>({
      title: index < 0 ? 'design.add_outlet' : 'design.edit_outlet',
      fields: [
        { key: 'name', label: 'design.outlet_name', required: true, maxLength: 100 },
        { key: 'city', label: 'design.city', required: true, maxLength: 60 },
        { key: 'address', label: 'design.address', kind: 'long', required: true, maxLength: 300 },
        { key: 'addressBangla', label: 'design.address_bangla', kind: 'long', maxLength: 300 },
        { key: 'phone', label: 'design.phone', maxLength: 30 },
        { key: 'map', label: 'design.map', maxLength: 500 },
        {
          key: 'closedOn',
          label: 'design.closed_on',
          kind: 'choice',
          choices: [
            { value: null, label: 'design.never_closed' },
            ...DAYS.map(x => ({ value: x, label: `design.day_${x}` })),
          ],
        },
      ],
      value: outlets[index] ?? { name: '', city: '', ...none },
      save: async x =>
        this.studio.change({
          outlets: index < 0 ? [...outlets, x] : outlets.map((y, i) => (i === index ? x : y)),
        }),
    });
  }
}
