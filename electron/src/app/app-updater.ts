import { app } from 'electron';
import { autoUpdater, UpdateCheckResult, UpdateInfo } from 'electron-updater';
import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { config } from '../utils/config';
import { managedPolicy } from '../utils/managed-policy';
import { showNotification } from './notification';

import { getCurrentState } from '../background/watchStates/watchAndPropagateState';
import { State } from '../enums/state';
import { logManager } from '../utils/log-manager';
import WindowManager from './window-manager';

const logger = logManager.getLogger('AppUpdater');

const ONE_MINUTE_MS = 60 * 1000;
const ONE_HOUR_MS = 60 * ONE_MINUTE_MS;

const CHECK_INTERVAL_MS = ONE_HOUR_MS * 8;

// Flag to track if update is in progress to prevent multiple checks/downloads
let updateInProgress = false;

function isAutoUpdatableBuild() {
    const platform = process.platform;

    // Only specific targets are auto-updatable:
    // - macOS: DMG
    // - Linux: AppImage
    // - Windows: NSIS

    // Check if we are running a packaged app (not in development)
    if (!app.isPackaged) {
        return false;
    }

    // electron-updater reads its feed config from this file. Local and unpacked builds
    // do not have it, and every update check would fail with ENOENT.
    if (!existsSync(join(process.resourcesPath, 'app-update.yml'))) {
        logger.debug('No app-update.yml in resources, not auto-updatable.');
        return false;
    }

    // For macOS, we can only auto-update DMG builds
    if (platform === 'darwin') {
        return true;
    }

    // For Linux, only AppImage is auto-updatable
    if (platform === 'linux') {
        if (process.env.APPIMAGE) {
            logger.debug('Running as AppImage, auto-updatable.');
            return true;
        }

        logger.debug('Not running as AppImage, not auto-updatable.');
        return false;
    }

    // For Windows, only NSIS installer builds are auto-updatable
    if (platform === 'win32') {
        // The MSI has no such uninstaller. An administrator updates it, and the updater would put a second
        // copy beside it.
        const isSetupInstall = existsSync(join(dirname(process.execPath), `Uninstall ${app.getName()}.exe`));
        return !process.env.PORTABLE_EXECUTABLE_DIR && isSetupInstall;
    }

    return false;
}

export default class AppUpdater {
    static dialogIsOpen = false;

    static init() {
        // Disable automatic downloads to prevent race conditions
        autoUpdater.autoDownload = false;
        autoUpdater.logger = logger;

        // Add additional configuration
        autoUpdater.allowDowngrade = false;
        autoUpdater.allowPrerelease = false;
        autoUpdater.forceDevUpdateConfig = false;

        // Increase timeout for slow connections
        autoUpdater.requestHeaders = {
            'Cache-Control': 'no-cache',
        };

        autoUpdater.on('checking-for-update', () => {
            logger.debug('Checking for update...');
        });

        autoUpdater.on('update-available', (info: UpdateInfo) => {
            logger.debug(`Update ${info.version} available, starting download...`);

            showNotification({
                body: `正在下载 Tockler ${info.version}`,
                title: '发现新版本',
                silent: true,
            });

            if (!updateInProgress) {
                updateInProgress = true;
                logger.debug('Downloading update - initiating download process...');

                // Try to download with allowPrerelease option
                autoUpdater
                    .downloadUpdate()
                    .then(() => {
                        logger.debug('Download initiated successfully');
                    })
                    .catch((err) => {
                        updateInProgress = false;
                        logger.error('Error downloading update:', err);
                    });
            } else {
                logger.debug('Update already in progress, not starting new download.');
            }
        });

        autoUpdater.on('update-not-available', () => {
            logger.debug('No update available');
            updateInProgress = false;
        });

        autoUpdater.on('download-progress', (progressInfo) => {
            logger.debug(`Downloaded: ${Math.round(progressInfo.percent)}% `);
        });

        autoUpdater.on('update-downloaded', async (info: UpdateInfo) => {
            logger.debug(`Downloaded Tockler version ${info.version}`);
            updateInProgress = false;

            WindowManager.setTrayIconToUpdate();

            showNotification({
                body: `新版本已下载完成，准备安装`,
                title: '发现新版本',
                silent: true,
            });
        });

        autoUpdater.on('error', (e) => {
            updateInProgress = false;

            logger.error('AutoUpdater error:', e);
            showNotification({
                title: 'Tockler 更新错误',
                body: e ? (e as Error).stack || '' : '未知错误',
            });
        });

        setInterval(() => AppUpdater.checkForNewVersions(), CHECK_INTERVAL_MS);
    }

    static checkForNewVersions() {
        const isAutoUpdateEnabled = managedPolicy.autoUpdate ?? config.persisted.get('isAutoUpdateEnabled') ?? true;

        const canAutoUpdate = isAutoUpdatableBuild();

        if (!canAutoUpdate) {
            logger.debug('Auto update not available for this build type.');
            return;
        }

        if (isAutoUpdateEnabled && getCurrentState() === State.Online) {
            logger.debug('Checking for updates.');
            autoUpdater.checkForUpdates().catch((err) => {
                logger.error('Error checking for updates:', err);
            });
        } else {
            logger.debug('Auto update disabled.');
        }
    }

    static async checkForUpdatesManual() {
        logger.debug('Checking for updates manually');

        if (managedPolicy.autoUpdate === false) {
            showNotification({ body: '您的组织负责安装 Tockler 更新。', silent: true });
            return;
        }

        const canAutoUpdate = isAutoUpdatableBuild();

        if (!canAutoUpdate) {
            showNotification({
                body: `当前构建类型不支持自动更新，请前往 https://github.com/MayGo/tockler/releases 手动检查更新。`,
                title: '无法自动更新',
                silent: true,
            });
            return;
        }

        if (updateInProgress) {
            showNotification({
                body: `更新正在进行中。`,
                title: '正在更新',
                silent: true,
            });
            return;
        }

        showNotification({ body: `正在检查更新...`, silent: true });

        try {
            const result: UpdateCheckResult | null = await autoUpdater.checkForUpdates();

            if (result?.updateInfo?.version) {
                const latestVersion = result.updateInfo.version;
                logger.debug(`Update result ${latestVersion}`);
                const currentVersionString = app.getVersion();

                if (currentVersionString === latestVersion) {
                    showNotification({
                        body: `已是最新版本！当前版本：${currentVersionString}`,
                        silent: true,
                    });
                }
                // If there's an update, the update-available event will handle it
            }
        } catch (e) {
            logger.error('Error checking updates', e);
            showNotification({
                title: 'Tockler 错误',
                body: e ? (e as Error).stack || '' : '未知错误',
            });
        }
    }
}
