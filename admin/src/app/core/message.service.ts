import { HttpErrorResponse } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';

/** Short messages at the bottom of the page. */
@Service()
export class MessageService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly translate = inject(TranslateService);

  done(key: string, params?: Record<string, unknown>) {
    this.snackBar.open(this.translate.instant(key, params), undefined, { duration: 3000 });
  }

  error(err: unknown) {
    this.snackBar.open(this.textOf(err), this.translate.instant('close'), {
      duration: 8000,
      politeness: 'assertive',
    });
  }

  /** The API's own words where it gives a reason the user can act on, otherwise ours. */
  textOf(err: unknown): string {
    if (!(err instanceof HttpErrorResponse)) return this.translate.instant('error.unknown');
    if (err.status === 0) return this.translate.instant('error.offline');
    if (err.status === 403) return this.translate.instant('error.forbidden');
    if (err.status === 413) return this.translate.instant('error.too_large');
    if (err.status === 429) return this.translate.instant('error.too_many');
    if (err.status >= 500) return this.translate.instant('error.server');
    return reasonOf(problemOf(err)) ?? this.translate.instant('error.unknown');
  }
}

interface Problem {
  title?: string;
  detail?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
}

/** The ProblemDetails of an error. A call that expects plain text receives it as a text. */
export function problemOf({ error }: HttpErrorResponse): Problem | null {
  if (typeof error !== 'string') return error;
  try {
    return JSON.parse(error) as Problem;
  } catch {
    return null;
  }
}

/** The first message of the field errors, or else what the API says about the whole. */
function reasonOf(problem: Problem | null): string | null {
  const field = Object.values(problem?.errors ?? {})[0]?.[0];
  return field ?? problem?.detail ?? problem?.title ?? null;
}
