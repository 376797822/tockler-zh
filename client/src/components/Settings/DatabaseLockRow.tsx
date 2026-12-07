import { Button } from '@chakra-ui/react';
import { ChangeEvent, useEffect, useState } from 'react';
import { MANAGED_NOTE, useManagedPolicy } from '../../hooks/useManagedPolicy';
import { Logger } from '../../logger';
import { DatabaseLockStatus, getDatabaseLock, saveRecoveryKey, setDatabaseLock } from '../../services/settings.api';
import { Switch } from '../ui/switch';
import { KEY_PROTECTION_NOTES, lockErrorText } from './DatabaseLockRow.util';
import { useReportSaved } from './SavedSign';
import { SettingRow } from './SettingRow';

const SAVED_KEY = 'data.databaseLock';
const RECOVERY_SAVED_KEY = 'data.recoveryKey';

type Change = { kind: 'idle' } | { kind: 'busy'; locking: boolean } | { kind: 'failed'; message: string };

/** The switch that encrypts the database file, so only Tockler can read what it recorded. */
export const DatabaseLockRow = () => {
    const [status, setStatus] = useState<DatabaseLockStatus | null>(null);
    const [change, setChange] = useState<Change>({ kind: 'idle' });
    // Counts the times the switch had to be put back to what the database really is.
    const [resets, setResets] = useState(0);
    const reportSaved = useReportSaved();
    const isRequired = useManagedPolicy().requireDatabaseLock === true;

    useEffect(() => {
        const load = async () => {
            try {
                setStatus(await getDatabaseLock());
            } catch (error) {
                Logger.error('Failed to read the database lock', error);
            }
        };
        void load();
    }, []);

    const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const locking = event.target.checked;
        setChange({ kind: 'busy', locking });
        try {
            setStatus(await setDatabaseLock(locking));
            setChange({ kind: 'idle' });
            reportSaved(SAVED_KEY);
        } catch (error) {
            Logger.error('Failed to change the database lock', error);
            setChange({
                kind: 'failed',
                message: `无法${locking ? '锁定' : '解锁'}数据库：${lockErrorText(error)}`,
            });
            setResets((count) => count + 1);
        }
    };

    const onSaveRecoveryKey = async () => {
        try {
            if (await saveRecoveryKey()) {
                reportSaved(RECOVERY_SAVED_KEY);
            }
        } catch (error) {
            Logger.error('Failed to save the recovery key', error);
            setChange({ kind: 'failed', message: `无法保存恢复密钥：${lockErrorText(error)}` });
        }
    };

    const busy = change.kind === 'busy';
    const unavailable = status?.unavailableReason ?? null;

    let progress: string | null = null;
    if (change.kind === 'busy') {
        progress = change.locking ? '正在加密数据库…' : '正在解密数据库…';
    }

    const lockRow = (
        <SettingRow
            label="锁定数据库"
            description={
                <>
                    加密保存您活动记录的数据库文件，使其他数据库工具或脚本无法读取，即使复制文件也无法使用。
                    {status ? KEY_PROTECTION_NOTES[status.keyProtection] : ''} 如果密钥丢失，只有恢复密钥才能重新打开记录。
                    {isRequired ? ` ${MANAGED_NOTE}` : ''}
                    {unavailable && <span style={{ display: 'block' }}>此处不可用：{unavailable}</span>}
                    {progress && (
                        <span role="status" style={{ display: 'block' }}>
                            {progress}
                        </span>
                    )}
                </>
            }
            error={change.kind === 'failed' ? change.message : undefined}
            savedKey={SAVED_KEY}
        >
            {/* The switch keeps its own on/off state, like the other switches of the page, and is made anew
                whenever that state has to follow the database: once the lock is known, and after a failed
                change. Driving it with `checked` loses the first click after the value arrives. */}
            <Switch
                key={`${status === null ? 'loading' : status.locked}-${resets}`}
                defaultChecked={status?.locked ?? false}
                onChange={(event) => void onChange(event)}
                disabled={
                    status === null || busy || (isRequired && status.locked) || (unavailable !== null && !status.locked)
                }
            />
        </SettingRow>
    );

    return (
        <>
            {lockRow}
            {status?.locked && (
                <SettingRow
                    label="恢复密钥"
                    description="将密钥保存到文件并妥善保管在电脑之外。重装系统或更换电脑后，任何同时拥有数据库文件和恢复密钥的人都可以重新打开数据库。"
                    savedKey={RECOVERY_SAVED_KEY}
                >
                    <Button variant="outline" disabled={busy} onClick={() => void onSaveRecoveryKey()}>
                        保存…
                    </Button>
                </SettingRow>
            )}
        </>
    );
};
