import { InjectionToken } from '@angular/core';

/** Read from `config.json` when the page opens, so one build serves every server and merchant. */
export interface AppConfig {
  /** Address of the API, such as `https://api.example.com`. Empty: the same address as this page. */
  apiUrl: string;
  /** Sent as `X-Merchant`. Empty: each person names the shop at the login, and new shops can be opened. */
  merchant: string;
}

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');

export async function loadConfig(): Promise<AppConfig> {
  const response = await fetch('config.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`config.json answered ${response.status}`);
  const { apiUrl = '', merchant = '' } = (await response.json()) as Partial<AppConfig>;
  return { apiUrl: apiUrl.replace(/\/+$/, ''), merchant };
}
