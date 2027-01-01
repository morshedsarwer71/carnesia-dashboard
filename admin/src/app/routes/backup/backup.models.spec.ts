import { BackupSettings, fromForm, toForm } from './backup.models';

describe('backup form', () => {
  const saved = {
    place: 'storage',
    bucketInPath: true,
    times: ['02:30'],
    telegramChatId: '42',
  } as BackupSettings;

  it('keeps the saved keys when their fields stay empty', () => {
    expect(fromForm(toForm(saved))).toMatchObject({
      bucketInPath: true,
      secretKey: null,
      telegramToken: null,
    });
  });

  it('takes the key of Telegram away with the chat', () => {
    expect(fromForm({ ...toForm(saved), telegramChatId: '' }).telegramToken).toBe('');
  });
});
