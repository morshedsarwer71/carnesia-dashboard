import { HttpClient, HttpContext } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';
import {
  Agent,
  Box,
  ChannelKeys,
  ChannelKind,
  Channels,
  ChatLine,
  ChatPage,
  ChatText,
  InboxState,
} from './support.models';

const API = '/api/v1/admin/support';

@Service()
export class SupportApi {
  private readonly http = inject(HttpClient);

  // These are asked every few seconds, so a lost connection must not bring a message each time.
  chats = (box: Box, text: string) => this.look<ChatLine[]>('chats', { box, text });
  state = () => this.look<InboxState>('state');
  chat = (id: number, before?: number) =>
    this.look<ChatPage>(`chats/${id}`, before ? { before } : {});

  answer = (id: number, text: string, isNote: boolean) =>
    firstValueFrom(this.http.post<ChatText>(`${API}/chats/${id}/messages`, { text, isNote }));
  change = (id: number, change: { agentId?: string; isClosed?: boolean; phone?: string }) =>
    this.send('put', `chats/${id}`, change);

  turnMe = (on: boolean) => this.send('put', `me/${on}`);
  agents = () => firstValueFrom(this.http.get<Agent[]>(`${API}/agents`));
  turn = (agent: string, on: boolean) => this.send('put', `agents/${agent}/${on}`);

  channels = () => firstValueFrom(this.http.get<Channels>(`${API}/channels`));
  connect = (kind: ChannelKind, keys: ChannelKeys) => this.send('post', `channels/${kind}`, keys);
  disconnect = (kind: ChannelKind) => this.send('delete', `channels/${kind}`);

  private look = <T>(path: string, params: Record<string, string | number> = {}) =>
    firstValueFrom(
      this.http.get<T>(`${API}/${path}`, {
        params,
        context: new HttpContext().set(SHOWS_OWN_ERROR, true),
      })
    );

  private send = (method: 'post' | 'put' | 'delete', path: string, body: unknown = null) =>
    firstValueFrom(this.http.request(method, `${API}/${path}`, { body, responseType: 'text' }));
}
