import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { apiInterceptor, errorInterceptor } from './api.interceptors';
import { AuthService } from './auth.service';
import { APP_CONFIG } from './config';
import { readJson, writeJson } from './storage';

const API = 'https://api.test/api/v1/admin';
const session = (token: string, minutesOld: number) => ({
  token,
  refreshToken: `${token}-refresh`,
  username: 'admin',
  receivedAt: Date.now() - minutesOld * 60_000,
});
const settled = () => new Promise(resolve => setTimeout(resolve));

describe('login tokens', () => {
  let http: HttpClient;
  let api: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor, apiInterceptor])),
        provideHttpClientTesting(),
        provideRouter([{ path: 'login', children: [] }]),
        provideTranslateService(),
        { provide: APP_CONFIG, useValue: { apiUrl: 'https://api.test', merchant: 'two' } },
      ],
    });
    http = TestBed.inject(HttpClient);
    api = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => api.verify());

  const get = () => firstValueFrom(http.get('/api/v1/admin/brands'));

  it('sends the token and the merchant', async () => {
    writeJson('admin-session', session('fresh', 1));
    const answer = get();
    await settled();
    const call = api.expectOne(`${API}/brands`);
    expect(call.request.headers.get('Authorization')).toBe('Bearer fresh');
    expect(call.request.headers.get('X-Merchant')).toBe('two');
    call.flush([]);
    expect(await answer).toEqual([]);
  });

  it('renews an old token once for calls that overlap', async () => {
    writeJson('admin-session', session('old', 20));
    const answers = [get(), get()];
    await settled();
    const renewal = api.expectOne(`${API}/auth/refresh`);
    expect(renewal.request.body).toEqual({ refreshToken: 'old-refresh' });
    renewal.flush({ token: 'new', refreshToken: 'new-refresh' });
    await settled();
    const calls = api.match(`${API}/brands`);
    expect(calls.map(x => x.request.headers.get('Authorization'))).toEqual([
      'Bearer new',
      'Bearer new',
    ]);
    calls.forEach(x => x.flush([]));
    await Promise.all(answers);
  });

  it('takes the token that another tab has just renewed', async () => {
    writeJson('admin-session', session('new', 0));
    expect(await auth.renew('old')).toBe('new');
  });

  it('tries a refused call again with a new token', async () => {
    writeJson('admin-session', session('fresh', 1));
    const answer = get();
    await settled();
    api.expectOne(`${API}/brands`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await settled();
    api.expectOne(`${API}/auth/refresh`).flush({ token: 'new', refreshToken: 'new-refresh' });
    await settled();
    api.expectOne(`${API}/brands`).flush([1]);
    expect(await answer).toEqual([1]);
  });

  it('keeps the login when the connection is lost, and ends it when the API refuses', async () => {
    writeJson('admin-session', session('old', 20));
    const offline = get().catch(x => x.status);
    await settled();
    api.expectOne(`${API}/auth/refresh`).error(new ProgressEvent('error'));
    expect(await offline).toBe(0);
    expect(auth.hasSession).toBe(true);

    const refused = get().catch(x => x.status);
    await settled();
    api.expectOne(`${API}/auth/refresh`).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(await refused).toBe(401);
    expect(readJson('admin-session')).toBeNull();
  });
});
