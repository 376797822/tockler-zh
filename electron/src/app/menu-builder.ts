import { app, Menu, MenuItemConstructorOptions, shell } from 'electron';
import { config } from '../utils/config';
import AppUpdater from './app-updater';
import WindowManager from './window-manager';

const macOS = process.platform === 'darwin';

export default class MenuBuilder {
    buildMenu() {
        if (config.isDev) {
            this.setupDevelopmentEnvironment();
        }

        const template: any = [
            {
                label: '编辑',
                submenu: [
                    { role: 'undo' },
                    { role: 'redo' },
                    { type: 'separator' },
                    { role: 'cut' },
                    { role: 'copy' },
                    { role: 'paste' },
                    { role: 'pasteandmatchstyle' },
                    { role: 'delete' },
                    { role: 'selectall' },
                ],
            },
            {
                label: '视图',
                submenu: [
                    { role: 'resetzoom' },
                    { role: 'zoomin' },
                    { role: 'zoomout' },
                    { type: 'separator' },
                    { role: 'togglefullscreen' },
                    {
                        label: '退出全屏',
                        accelerator: 'Escape',
                        click() {
                            if (WindowManager.mainWindow) {
                                WindowManager.mainWindow.setFullScreen(false);
                            }
                        },
                    },
                ],
            },
            {
                role: 'window',
                submenu: [{ role: 'minimize' }, { role: 'close' }],
            },
            {
                role: 'help',
                submenu: [
                    {
                        label: '了解更多',
                        click() {
                            void shell.openExternal('https://github.com/MayGo/tockler');
                        },
                    },
                    {
                        label: '搜索问题',
                        click() {
                            void shell.openExternal('https://github.com/MayGo/tockler/issues');
                        },
                    },
                ],
            },
        ];

        if (config.isDev) {
            // View menu
            template[1].submenu.unshift(
                { role: 'reload' },
                { role: 'forcereload' },
                { role: 'toggledevtools' },
                { type: 'separator' },
            );
        }

        const PREFERENCES_ITEM = {
            label: '偏好设置',
            accelerator: macOS ? 'Command+,' : 'Control+',
            click() {
                if (WindowManager.mainWindow) {
                    WindowManager.mainWindow.webContents.send('side:preferences');
                }
            },
        };

        const CHECK_UPDATES_ITEM = {
            label: '检查更新...',
            click() {
                void AppUpdater.checkForUpdatesManual();
            },
        };

        if (process.platform === 'darwin') {
            // Edit menu
            template[0].submenu.push(
                { type: 'separator' },
                {
                    label: '语音',
                    submenu: [{ role: 'startspeaking' }, { role: 'stopspeaking' }],
                },
            );

            // Window menu
            template[2].submenu = [
                { role: 'close' },
                { role: 'minimize' },
                { role: 'zoom' },
                { type: 'separator' },
                { role: 'front' },
            ];
            const about = {
                label: app.name,
                submenu: [
                    { role: 'about' },
                    { type: 'separator' },
                    PREFERENCES_ITEM,
                    { type: 'separator' },
                    CHECK_UPDATES_ITEM,
                    { type: 'separator' },
                    { role: 'services', submenu: [] },
                    { type: 'separator' },
                    { role: 'hide' },
                    { role: 'hideothers' },
                    { role: 'unhide' },
                    { type: 'separator' },
                    { role: 'quit' },
                ],
            };
            template.unshift(about);
        } else {
            // Window menu
            template[2].submenu = [
                PREFERENCES_ITEM,
                { type: 'separator' },
                CHECK_UPDATES_ITEM,
                { type: 'separator' },
                { role: 'close' },
                { role: 'minimize' },
                { role: 'zoom' },
            ];
        }

        const menu = Menu.buildFromTemplate(template as MenuItemConstructorOptions[]);
        Menu.setApplicationMenu(menu);

        return menu;
    }

    setupDevelopmentEnvironment() {
        if (!WindowManager.mainWindow) {
            console.error('No main window found, cannot setup development environment');
            return;
        }

        // WindowManager.mainWindow.openDevTools();

        // WindowManager.mainWindow.webContents.on('context-menu', (e, props) => {
        //     const { x, y } = props;
        //     const menu = Menu.buildFromTemplate([
        //         {
        //             label: 'Inspect element',
        //             click: () => {
        //                 WindowManager.mainWindow.inspectElement(x, y);
        //             },
        //         },
        //     ]);
        //     menu.popup(WindowManager.mainWindow);
        // });
    }
}
