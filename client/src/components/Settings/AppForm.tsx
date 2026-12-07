import { Button, Text } from '@chakra-ui/react';
import { ChangeEvent } from 'react';

import { MANAGED_NOTE, useManagedPolicy } from '../../hooks/useManagedPolicy';
import {
    checkForUpdates,
    getIsAutoUpdateEnabled,
    getIsLoggingEnabled,
    getMacAutoHideMenuBarEnabled,
    getNativeThemeChange,
    getOpenAtLogin,
    getUsePurpleTrayIcon,
    saveIsAutoUpdateEnabled,
    saveIsLoggingEnabled,
    saveMacAutoHideMenuBarEnabled,
    saveNativeThemeChange,
    saveOpenAtLogin,
    saveUsePurpleTrayIcon,
} from '../../services/settings.api';
import '../../types/electron-bridge';
import { useLogPath } from './logPath';
import { useReportSaved } from './SavedSign';
import { SettingActionRow, SettingRow, SettingsPanel, SettingsSection } from './SettingRow';
import { Switch } from '../ui/switch';

export const AppForm = () => {
    const isNativeThemeEnabled = getNativeThemeChange();
    const openAtLogin = getOpenAtLogin();
    const isAutoUpdateEnabled = getIsAutoUpdateEnabled();
    const isLoggingEnabled = getIsLoggingEnabled();
    const usePurpleTrayIcon = getUsePurpleTrayIcon();
    const macAutoHideMenuBarEnabled = getMacAutoHideMenuBarEnabled();
    const reportSaved = useReportSaved();
    const isUpdateManaged = useManagedPolicy().autoUpdate !== undefined;
    const onChangeNativeThemeChange = (event: ChangeEvent<HTMLInputElement>) => {
        saveNativeThemeChange(event.target.checked);
        reportSaved('general.nativeTheme');
    };
    const onChangeOpenAtLogin = (event: ChangeEvent<HTMLInputElement>) => {
        saveOpenAtLogin(event.target.checked);
        reportSaved('general.openAtLogin');
    };

    const onChangeAutoUpdate = (event: ChangeEvent<HTMLInputElement>) => {
        saveIsAutoUpdateEnabled(event.target.checked);
        reportSaved('general.autoUpdate');
    };
    const onChangeLogging = (event: ChangeEvent<HTMLInputElement>) => {
        saveIsLoggingEnabled(event.target.checked);
        reportSaved('general.logging');
    };
    const onChangeUsePurpleTrayIcon = (event: ChangeEvent<HTMLInputElement>) => {
        saveUsePurpleTrayIcon(event.target.checked);
        reportSaved('general.purpleTrayIcon');
    };
    const onChangeMacAutoHideMenuBarEnabled = (event: ChangeEvent<HTMLInputElement>) => {
        saveMacAutoHideMenuBarEnabled(event.target.checked);
        reportSaved('general.macAutoHideMenuBar');
    };

    const logPath = useLogPath();

    return (
        <SettingsSection id="general" title="通用">
            <SettingsPanel>
                <SettingRow
                    label="跟随系统主题"
                    description="随操作系统自动切换浅色和深色模式。"
                    savedKey="general.nativeTheme"
                >
                    <Switch defaultChecked={isNativeThemeEnabled} onChange={onChangeNativeThemeChange} />
                </SettingRow>
                <SettingRow
                    label="登录时启动 Tockler"
                    description="登录后立即开始记录。"
                    savedKey="general.openAtLogin"
                >
                    <Switch defaultChecked={openAtLogin} onChange={onChangeOpenAtLogin} />
                </SettingRow>
                <SettingRow
                    label="自动更新"
                    description={`在后台下载并安装新版本。${isUpdateManaged ? ` ${MANAGED_NOTE}` : ''}`}
                    savedKey="general.autoUpdate"
                    disabled={isUpdateManaged}
                >
                    <Switch
                        defaultChecked={isAutoUpdateEnabled}
                        disabled={isUpdateManaged}
                        onChange={onChangeAutoUpdate}
                    />
                </SettingRow>
                <SettingActionRow>
                    <Text flex="1" color="fg.muted">
                        检查结果将通过通知显示。
                    </Text>
                    <Button variant="outline" onClick={() => void checkForUpdates()}>
                        检查更新
                    </Button>
                </SettingActionRow>
                <SettingRow
                    label="紫色菜单栏图标"
                    description="使用彩色图标而非纯色图标。"
                    savedKey="general.purpleTrayIcon"
                >
                    <Switch defaultChecked={usePurpleTrayIcon} onChange={onChangeUsePurpleTrayIcon} />
                </SettingRow>
                <SettingRow
                    label="写入日志文件"
                    description={
                        <>
                            有助于报告问题。重启后生效。
                            <Text as="span" display="block" wordBreak="break-all" mt={0.5}>
                                {logPath ?? '…'}
                            </Text>
                        </>
                    }
                    savedKey="general.logging"
                >
                    <Switch defaultChecked={isLoggingEnabled} onChange={onChangeLogging} />
                </SettingRow>
                {window.electronBridge.platform === 'darwin' && (
                    <SettingRow
                        label="为隐藏的菜单栏调整弹窗位置"
                        description="如果 macOS 设置了自动隐藏和显示菜单栏，请开启此项。"
                        savedKey="general.macAutoHideMenuBar"
                    >
                        <Switch
                            defaultChecked={macAutoHideMenuBarEnabled}
                            onChange={onChangeMacAutoHideMenuBarEnabled}
                        />
                    </SettingRow>
                )}
            </SettingsPanel>
        </SettingsSection>
    );
};
