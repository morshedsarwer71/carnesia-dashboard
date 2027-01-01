import { HttpResourceRef } from '@angular/common/http';
import { Signal, computed, effect, inject, linkedSignal, numberAttribute } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from '@core/message.service';

const SEARCH_DELAY = 300;
const PAGE_SIZE = 25;

/** An address may hold anything, so what is no number counts as not given. */
export const asNumber = (value: unknown) => {
  const number = numberAttribute(value, 0);
  return Number.isInteger(number) && number > 0 ? number : null;
};
export const asText = (x?: string) => x ?? '';

export const asPage = (x: unknown) => asNumber(x) ?? 1;
export const asPageSize = (x: unknown) => Math.min(asNumber(x) ?? PAGE_SIZE, 100);

/**
 * A list that the API gives in pages. Its filters and page live in the address, so the back button
 * and a shared link keep them. Make one where the page component is created.
 */
export class PagedList<T> {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly messages = inject(MessageService);
  private typing?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly list: HttpResourceRef<T[] | undefined>,
    readonly page: Signal<number>,
    readonly size: Signal<number>
  ) {
    // Deleting the last line of the last page leaves a page that no longer exists.
    effect(() => {
      const last = Math.max(1, Math.ceil(this.total() / this.size()));
      if (this.list.hasValue() && this.page() > last) this.show({ page: last }, true);
    });
  }

  /** The rows before stay on the page while the next ones load. */
  readonly rows = linkedSignal<T[] | undefined, T[]>({
    source: () => (this.list.hasValue() ? this.list.value() : undefined),
    computation: (now, before) => now ?? before?.value ?? [],
  });
  readonly total = linkedSignal<number | null, number>({
    source: () => {
      const count = this.list.headers()?.get('X-Total-Count');
      return count == null ? null : Number(count);
    },
    computation: (now, before) => now ?? before?.value ?? 0,
  });
  readonly loading = computed(() => this.list.isLoading());
  readonly empty = computed(() => this.rows().length === 0 && !this.loading());
  readonly problem = computed(() => {
    const error = this.list.error();
    return error ? this.messages.textOf(error) : '';
  });

  reload = () => this.list.reload();

  search(text: string) {
    clearTimeout(this.typing);
    this.typing = setTimeout(
      () => this.show({ text: text.trim() || null, page: null }, true),
      SEARCH_DELAY
    );
  }

  filter(change: Record<string, string | number | null>) {
    this.show({ ...change, page: null });
  }

  turn({ pageIndex, pageSize }: PageEvent) {
    const page = pageSize === this.size() ? pageIndex + 1 : 1;
    this.show({
      page: page === 1 ? null : page,
      size: pageSize === PAGE_SIZE ? null : pageSize,
    });
  }

  private show(queryParams: Record<string, unknown>, replaceUrl = false) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}
