import { toaster } from '../ui/toaster';

/** User-facing message for a failed category/app-setting IPC call. */
const describeCategoryError = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('UNIQUE constraint failed: Categories.name')) {
        return '已存在同名分类。';
    }
    return message;
};

export const showErrorToast = (title: string, error: unknown) =>
    toaster.create({
        title,
        description: describeCategoryError(error),
        type: 'error',
        closable: true,
    });
