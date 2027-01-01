export type Place = 'none' | 'folder' | 'server' | 'storage';

interface BackupState {
  /** False when the script is not installed on the database server, or has stopped. */
  scriptRuns: boolean;
  /** The server has not looked at the last change yet. */
  waiting: boolean;
  runWaiting: boolean;
  applyError: string | null;
  warning: string | null;
  /** For another server: this line lets the backup in there. */
  publicKey: string | null;
  lastBackupAt: string | null;
  backupError: string | null;
  lastCheckAt: string | null;
  checkError: string | null;
  lastTestAt: string | null;
  testError: string | null;
}

export interface BackupSettings {
  place: Place;
  folder: string | null;
  serverHost: string | null;
  serverPort: number;
  serverUser: string | null;
  serviceAddress: string | null;
  bucket: string | null;
  region: string;
  bucketInPath: boolean;
  accessKey: string | null;
  /** The keys themselves never come back. */
  hasSecretKey: boolean;
  hasTelegramToken: boolean;
  /** In Bangladesh, such as "02:30". */
  times: string[];
  keepDays: number;
  telegramChatId: string | null;
  heartbeatUrl: string | null;
  state: BackupState;
}

export const toForm = (x: BackupSettings) => ({
  place: x.place,
  folder: x.folder ?? '',
  serverHost: x.serverHost ?? '',
  serverPort: x.serverPort,
  serverUser: x.serverUser ?? '',
  serviceAddress: x.serviceAddress ?? '',
  bucket: x.bucket ?? '',
  region: x.region,
  bucketInHost: !x.bucketInPath,
  accessKey: x.accessKey ?? '',
  secretKey: '',
  times: x.times,
  keepDays: x.keepDays,
  telegramToken: '',
  telegramChatId: x.telegramChatId ?? '',
  heartbeatUrl: x.heartbeatUrl ?? '',
});

/** An empty key keeps the saved one, which null says to the API. Without a chat there is no Telegram, so its key goes. */
export const fromForm = ({
  bucketInHost,
  secretKey,
  telegramToken,
  ...x
}: ReturnType<typeof toForm>) => ({
  ...x,
  bucketInPath: !bucketInHost,
  secretKey: secretKey.trim() || null,
  telegramToken: x.telegramChatId ? telegramToken.trim() || null : '',
});
