import type { DatabaseLockStatus } from '../../services/settings.api';

/** Who can still get at the key, in the terms of the operating system the app runs on. */
export const KEY_PROTECTION_NOTES: Record<DatabaseLockStatus['keyProtection'], string> = {
    keychain:
        '密钥保存在您的 macOS 钥匙串中，仅提供给 Tockler 使用，其他程序访问前会向您请求授权。',
    'user-account':
        'Windows 将密钥绑定到您的账户：其他账户无法使用，但以您身份运行的程序仍可访问。',
    keyring: '密钥保存在您的桌面密钥环中，当前会话中的其他程序也可以请求访问。',
};

/** The reason a change failed, without the full stop the row adds itself. */
export const lockErrorText = (error: unknown) =>
    (error instanceof Error ? error.message : String(error)).replace(/^Error: /, '').replace(/\.$/, '');
