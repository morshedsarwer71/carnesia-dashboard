export type Channel = 'website' | 'messenger' | 'instagram' | 'whatsapp';

/** The lists of chats, in the order in which an agent looks at them. */
export const BOXES = ['mine', 'nobody', 'all', 'closed'] as const;
export type Box = (typeof BOXES)[number];

export interface ChatLine {
  id: number;
  channel: Channel;
  name: string;
  phone: string | null;
  /** From a login or from WhatsApp, not just typed in. */
  isPhoneSure: boolean;
  agentId: string | null;
  agent: string | null;
  isClosed: boolean;
  lastAt: string;
  customerAt: string;
  lastText: string;
  unread: number;
}

export interface ChatText {
  id: number;
  fromCustomer: boolean;
  /** Null when the shop wrote it in the app of the channel. */
  author: string | null;
  isNote: boolean;
  text: string;
  attachmentKind: string | null;
  attachmentUrl: string | null;
  at: string;
  /** Why the customer did not get it. */
  problem: string | null;
}

export interface ChatPage {
  chat: ChatLine;
  messages: ChatText[];
  hasOlder: boolean;
}

export interface InboxState {
  isOn: boolean;
  mine: number;
  nobody: number;
}

export interface Agent {
  userId: string;
  name: string;
  isOn: boolean;
  open: number;
}

export type ChannelKind = 'facebook' | 'whatsapp';

export interface ChannelState {
  kind: ChannelKind;
  connected: boolean;
  name: string;
  instagram: boolean;
  hookPath: string | null;
  verifyToken: string | null;
  isHeard: boolean;
}

export interface Channels {
  merchant: string;
  channels: ChannelState[];
}

export interface ChannelKeys {
  id: string;
  businessId: string;
  token: string;
  appSecret: string;
}

/** Meta takes answers only this long after the customer wrote. */
const WINDOW_MS = 24 * 3600_000;

/** Whether Meta will refuse an answer because the customer wrote too long ago. */
export const isTooLate = (chat: Pick<ChatLine, 'channel' | 'customerAt'>, now = Date.now()) =>
  chat.channel !== 'website' && now - new Date(chat.customerAt).getTime() > WINDOW_MS;

/** The older messages stay, and what came again takes the place of the one before. */
export function merged(before: ChatText[], now: ChatText[]): ChatText[] {
  const all = new Map([...before, ...now].map(x => [x.id, x]));
  return [...all.values()].sort((a, b) => a.id - b.id);
}
