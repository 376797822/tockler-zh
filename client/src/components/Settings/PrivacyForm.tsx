import { Button, Dialog, Portal, Textarea } from '@chakra-ui/react';
import { ChangeEvent, FocusEvent, useEffect, useRef, useState } from 'react';
import { MANAGED_NOTE, useManagedPolicy } from '../../hooks/useManagedPolicy';
import { Logger } from '../../logger';
import {
    countItemsOlderThan,
    getIsCrashReportingEnabled,
    getRecordingSettings,
    RecordingSettings,
    saveIsCrashReportingEnabled,
    saveRecordingSettings,
    UrlDetail,
} from '../../services/settings.api';
import '../../types/electron-bridge';
import { NativeSelect } from '../ui/native-select';
import { Switch } from '../ui/switch';
import {
    effectiveRetention,
    keepsLess,
    linesToList,
    listToLines,
    RecordingChange,
    retentionChoices,
    retentionLabel,
} from './PrivacyForm.util';
import { useReportSaved } from './SavedSign';
import { SettingRow, SettingsPanel, SettingsSection } from './SettingRow';

const URL_DETAILS: { value: UrlDetail; label: string }[] = [
    { value: 'full', label: '完整地址' },
    { value: 'page', label: '不含 ? 后的参数' },
    { value: 'site', label: '仅站点域名' },
    { value: 'none', label: '不记录' },
];

/** A shorter period that would delete records, waiting for a yes. */
interface PendingRetention {
    days: number;
    count: number;
}

const SettingsRows = ({ initial }: { initial: RecordingSettings }) => {
    const policy = useManagedPolicy();
    const reportSaved = useReportSaved();
    const [settings, setSettings] = useState(initial);
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState<PendingRetention | null>(null);
    const cancelRef = useRef<HTMLButtonElement>(null!);

    const save = async (change: RecordingChange, savedKey: string) => {
        try {
            // Only what changed is sent: the main process keeps the rest.
            setSettings(await saveRecordingSettings(change));
            setError(null);
            reportSaved(savedKey);
        } catch (cause) {
            Logger.error('Could not save the recording settings', cause);
            setError('上一次更改未生效');
        }
    };

    const retention = effectiveRetention(settings.retentionDays, policy.retentionDays);

    const changeRetention = async (event: ChangeEvent<HTMLSelectElement>) => {
        const days = Number(event.target.value);
        if (!keepsLess(days, retention)) {
            await save({ retentionDays: days }, 'privacy.retention');
            return;
        }
        try {
            const count = await countItemsOlderThan(days);
            if (count > 0) {
                setPending({ days, count });
            } else {
                await save({ retentionDays: days }, 'privacy.retention');
            }
        } catch (cause) {
            Logger.error('Could not count the old records', cause);
            setError('无法统计旧记录数量');
        }
    };

    const saveList = (key: 'excludedApps' | 'excludedText') => (event: FocusEvent<HTMLTextAreaElement>) => {
        const list = linesToList(event.target.value);
        if (listToLines(list) !== listToLines(settings[key])) {
            void save({ [key]: list }, `privacy.${key}`);
        }
    };

    const managed = (isManaged: boolean) => (isManaged ? ` ${MANAGED_NOTE}` : '');
    const alsoManaged = (list: string[] | undefined) =>
        list?.length ? ` 您的组织还排除了：${list.join(', ')}。` : '';

    return (
        <>
            <SettingRow
                label="记录窗口标题"
                description={`关闭后仅记录当前处于前台的应用名称。${managed(policy.recordTitles !== undefined)}`}
                error={error ?? undefined}
                savedKey="privacy.recordTitles"
                disabled={policy.recordTitles !== undefined}
            >
                <Switch
                    checked={policy.recordTitles ?? settings.recordTitles}
                    disabled={policy.recordTitles !== undefined}
                    onChange={(event) => void save({ recordTitles: event.target.checked }, 'privacy.recordTitles')}
                />
            </SettingRow>
            {window.electronBridge.platform === 'darwin' && (
                <SettingRow
                    label="浏览器地址"
                    description={`记录网页地址的详细程度。${managed(policy.urlDetail !== undefined)}`}
                    savedKey="privacy.urlDetail"
                    disabled={policy.urlDetail !== undefined}
                >
                    <NativeSelect
                        w="14rem"
                        value={policy.urlDetail ?? settings.urlDetail}
                        disabled={policy.urlDetail !== undefined}
                        onChange={(event) =>
                            void save({ urlDetail: event.target.value as UrlDetail }, 'privacy.urlDetail')
                        }
                    >
                        {URL_DETAILS.map(({ value, label }) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </NativeSelect>
                </SettingRow>
            )}
            <SettingRow
                label="不记录的应用"
                description={`每行一个应用名称，与时间轴中显示的相同。此前已记录的内容会保留。${alsoManaged(policy.excludedApps)}`}
                savedKey="privacy.excludedApps"
            >
                <Textarea
                    w="14rem"
                    rows={3}
                    defaultValue={listToLines(settings.excludedApps)}
                    onBlur={saveList('excludedApps')}
                />
            </SettingRow>
            <SettingRow
                label="排除关键词"
                description={`每行一个。窗口标题或网址中包含任意关键词时将不予记录。${alsoManaged(policy.excludedText)}`}
                savedKey="privacy.excludedText"
            >
                <Textarea
                    w="14rem"
                    rows={3}
                    defaultValue={listToLines(settings.excludedText)}
                    onBlur={saveList('excludedText')}
                />
            </SettingRow>
            <SettingRow
                label="记录保留时间"
                description={`超过保留时间的记录（包括任务）将被删除。${
                    policy.retentionDays
                        ? ` 您的组织最多允许保留 ${retentionLabel(policy.retentionDays)}。`
                        : ''
                }`}
                savedKey="privacy.retention"
            >
                <NativeSelect w="14rem" value={retention} onChange={(event) => void changeRetention(event)}>
                    {retentionChoices(settings.retentionDays, policy.retentionDays).map((days) => (
                        <option key={days} value={days}>
                            {retentionLabel(days)}
                        </option>
                    ))}
                </NativeSelect>
            </SettingRow>
            <Dialog.Root
                open={pending !== null}
                initialFocusEl={() => cancelRef.current}
                role="alertdialog"
                placement="center"
                size="sm"
                onOpenChange={(event) => {
                    if (!event.open) {
                        setPending(null);
                    }
                }}
            >
                <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                        <Dialog.Content>
                            <Dialog.Header>
                                <Dialog.Title textStyle="md" fontWeight="semibold">
                                    删除更早的记录？
                                </Dialog.Title>
                            </Dialog.Header>
                            <Dialog.Body>
                                <Dialog.Description>
                                    共有 {pending?.count.toLocaleString('zh-CN')} 条记录早于{' '}
                                    {retentionLabel(pending?.days ?? 0)}。它们将被立即删除且无法恢复。此后，达到该保留期限的记录也将自动删除。
                                </Dialog.Description>
                            </Dialog.Body>
                            <Dialog.Footer>
                                <Button variant="outline" ref={cancelRef} onClick={() => setPending(null)}>
                                    取消
                                </Button>
                                <Button
                                    colorPalette="red"
                                    onClick={() => {
                                        if (pending) {
                                            void save({ retentionDays: pending.days }, 'privacy.retention');
                                        }
                                        setPending(null);
                                    }}
                                >
                                    删除
                                </Button>
                            </Dialog.Footer>
                        </Dialog.Content>
                    </Dialog.Positioner>
                </Portal>
            </Dialog.Root>
        </>
    );
};

/** What is recorded, how long it is kept, and what leaves the computer. */
export const PrivacyForm = () => {
    const policy = useManagedPolicy();
    const reportSaved = useReportSaved();
    const [recording, setRecording] = useState<RecordingSettings | null>(null);

    useEffect(() => {
        getRecordingSettings()
            .then(setRecording)
            .catch((error) => Logger.error('Could not read the recording settings', error));
    }, []);

    const isCrashManaged = policy.crashReports !== undefined;

    return (
        <SettingsSection
            id="privacy"
            title="隐私"
            description="设置记录哪些内容、保留多久以及哪些信息会离开这台电脑。"
        >
            <SettingsPanel>
                {recording && <SettingsRows initial={recording} />}
                <SettingRow
                    label="发送崩溃报告"
                    description={`通过 Sentry 向开发者发送错误、警告及系统版本信息。重新开启需要重启应用。${isCrashManaged ? ` ${MANAGED_NOTE}` : ''}`}
                    savedKey="privacy.crashReports"
                    disabled={isCrashManaged}
                >
                    <Switch
                        defaultChecked={getIsCrashReportingEnabled()}
                        disabled={isCrashManaged}
                        onChange={(event) => {
                            saveIsCrashReportingEnabled(event.target.checked);
                            reportSaved('privacy.crashReports');
                        }}
                    />
                </SettingRow>
            </SettingsPanel>
        </SettingsSection>
    );
};
