import { HttpBackend, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Service, computed, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import { APP_CONFIG } from './config';
import { SettingsService } from './settings.service';
import { readJson, writeJson } from './storage';

/** What `auth/staff-login` and `auth/refresh` answer. */
interface TokenPair {
  token: string;
  refreshToken: string;
}

interface Session extends TokenPair {
  username: string;
  /** When this browser received it. The server's own clock may differ. */
  receivedAt: number;
}

export interface User {
  username: string;
  name: string;
  email: string | null;
  role: string;
  storeName: string | null;
  permissions: ReadonlySet<string>;
}

interface Profile {
  username: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  storeName: string | null;
}

const KEY = 'admin-session';
/** The API's token lasts 15 minutes; it is renewed a little earlier. */
const TOKEN_AGE = 14 * 60_000;
const AUTH = '/api/v1/admin/auth';

@Service()
export class AuthService {
  private readonly config = inject(APP_CONFIG);
  private readonly settings = inject(SettingsService);
  /** Goes around the interceptors, which themselves ask this service for a token. */
  private readonly http = new HttpClient(inject(HttpBackend));

  private readonly currentUser = signal<User | null>(null);
  private renewing: Promise<string> | null = null;

  readonly user = this.currentUser.asReadonly();
  readonly loggedIn = computed(() => this.currentUser() !== null);

  /** The merchant's super admin, who alone may change what holds for the whole shop. */
  readonly isAdmin = computed(() => this.currentUser()?.role === 'Admin');

  get hasSession() {
    return this.session !== null;
  }

  /** True when the user holds one of these permissions, or when none is asked for. */
  can(...anyOf: string[]): boolean {
    const user = this.currentUser();
    return !!user && (anyOf.length === 0 || anyOf.some(x => user.permissions.has(x)));
  }

  async login(username: string, password: string) {
    const pair = await this.post<TokenPair>('staff-login', { username, password });
    this.save(pair, username);
    await this.loadUser();
  }

  /** Reads who is logged in and what they may do. */
  async loadUser() {
    const token = await this.token();
    const options = { headers: this.headers(token) };
    const { profile, access } = await firstValueFrom(
      forkJoin({
        profile: this.http.get<Profile>(this.url('staff-profile'), options),
        access: this.http.get<{ role: string; permissions: string[] }>(
          this.url('permissions'),
          options
        ),
      })
    ).catch(err => {
      if (err instanceof HttpErrorResponse && err.status === 401) this.forget();
      throw err;
    });
    this.settings.useFor(profile.username);
    this.currentUser.set({
      username: profile.username,
      name: [profile.firstName, profile.lastName].filter(Boolean).join(' ') || profile.username,
      email: profile.email,
      storeName: profile.storeName,
      role: access.role,
      permissions: new Set(access.permissions),
    });
  }

  /** A token that is still good, renewed first when it is old. */
  async token(): Promise<string> {
    const session = this.session;
    if (!session) throw new Error('Not logged in');
    const age = Date.now() - session.receivedAt;
    // A negative age means that the clock of this computer was turned back.
    return age >= 0 && age < TOKEN_AGE ? session.token : this.renew(session.token);
  }

  /** Replaces a token that is old or that the API refused. Calls that overlap share one renewal. */
  renew(old: string): Promise<string> {
    this.renewing ??= this.renewAcrossTabs(old).finally(() => (this.renewing = null));
    return this.renewing;
  }

  async logout() {
    const session = this.session;
    this.forget();
    if (!session) return;
    await firstValueFrom(
      this.http.post(
        this.url('logout'),
        { refreshToken: session.refreshToken },
        { headers: this.headers(session.token) }
      )
    ).catch(err => console.warn('The API did not confirm the logout', err?.status));
  }

  /** Calls back when another tab of this browser logs out or logs in as someone else. */
  onOtherTab(changed: () => void) {
    let username = this.session?.username;
    window.addEventListener('storage', event => {
      if (event.key !== KEY) return;
      const now = this.session?.username;
      if (now !== (username ?? this.currentUser()?.username)) changed();
      username = now;
    });
  }

  /** Two tabs must not use the same refresh token, so one waits for the other. */
  private renewAcrossTabs(old: string): Promise<string> {
    const work = async () => {
      const session = this.session;
      if (!session) throw new Error('Not logged in');
      if (session.token !== old) return session.token;
      try {
        const pair = await this.post<TokenPair>('refresh', { refreshToken: session.refreshToken });
        this.save(pair, session.username);
        return pair.token;
      } catch (err) {
        // Only a clear refusal ends the login. A lost connection does not.
        if (err instanceof HttpErrorResponse && err.status === 401) this.forget();
        throw err;
      }
    };
    return navigator.locks ? navigator.locks.request(KEY, work) : work();
  }

  private get session() {
    return readJson<Session>(KEY);
  }

  private save({ token, refreshToken }: TokenPair, username: string) {
    writeJson(KEY, { token, refreshToken, username, receivedAt: Date.now() } satisfies Session);
  }

  private forget() {
    writeJson(KEY, null);
    this.currentUser.set(null);
  }

  private post<T>(path: string, body: unknown) {
    return firstValueFrom(this.http.post<T>(this.url(path), body, { headers: this.headers() }));
  }

  private url(path: string) {
    return `${this.config.apiUrl}${AUTH}/${path}`;
  }

  private headers(token?: string): Record<string, string> {
    return {
      ...(this.config.merchant && { 'X-Merchant': this.config.merchant }),
      ...(token && { Authorization: `Bearer ${token}` }),
    };
  }
}
