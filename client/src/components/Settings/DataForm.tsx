import { yupResolver } from '@hookform/resolvers/yup';
import { useContext, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useDebouncedCallback } from 'use-debounce';
import * as yup from 'yup';
import { RootContext } from '../../RootContext';
import { DatabaseLockRow } from './DatabaseLockRow';
import { useReportSaved } from './SavedSign';
import { changedFields } from './savedSign.util';
import { NumberWithUnit, SettingRow, SettingsPanel, SettingsSection } from './SettingRow';

const schema = yup
    .object({
        idleAfterSeconds: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('空闲判定时间必须是数字')
            .label('空闲判定时间'),
        backgroundJobInterval: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('检查间隔必须是数字')
            .label('检查间隔'),
    })
    .required();

export const DataForm = () => {
    const { dataSettings, updateDataSettings } = useContext(RootContext);
    const reportSaved = useReportSaved();

    const {
        watch,
        reset,
        setValue,
        formState: { errors, isDirty, isValid, isValidating },
        register,
    } = useForm<yup.InferType<typeof schema>>({
        mode: 'onChange',
        // The form edits only the schema's fields; the other settings ride along as default values.
        defaultValues: dataSettings,
        resolver: yupResolver(schema),
    });

    // Settings load asynchronously, so this form may have mounted with the defaults. Show the saved values once
    // they arrive; otherwise editing one field would save the defaults for all the others.
    useEffect(() => {
        reset(dataSettings);
    }, [dataSettings, reset]);

    const watchAllFields = watch();

    const debouncedUpdate = useDebouncedCallback(
        (value) => {
            console.info('Save values: ', value);
            // The whole form is saved at once; the sign goes beside the fields whose saved value changes.
            const changed = changedFields(dataSettings, value);
            updateDataSettings(value);
            changed.forEach((field) => reportSaved(`data.${field}`));
        },
        1000,
        { leading: false, trailing: true },
    );

    useEffect(() => {
        // While the resolver runs, `isValid` still describes the previous values, and reset() would cancel the run.
        if (isValidating) {
            return;
        }
        if (isDirty && isValid) {
            const formValues = watchAllFields;
            debouncedUpdate(formValues);
            reset(formValues);
        } else if (isDirty) {
            debouncedUpdate.cancel();
        }
    }, [watchAllFields, isDirty, isValid, isValidating, debouncedUpdate, reset]);

    return (
        <SettingsSection id="tracking" title="追踪" description="设置 Tockler 如何记录您的活动。">
            <SettingsPanel>
                <SettingRow
                    label="活动窗口检查间隔"
                    labelSuffix="（秒）"
                    description="每隔多久记录一次当前活动的应用及其窗口标题。默认为 3 秒。"
                    error={errors.backgroundJobInterval?.message}
                    savedValue={dataSettings.backgroundJobInterval}
                    savedUnit="秒"
                    savedKey="data.backgroundJobInterval"
                    onRestore={() =>
                        setValue('backgroundJobInterval', dataSettings.backgroundJobInterval, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                >
                    <NumberWithUnit unit="秒" {...register('backgroundJobInterval')} />
                </SettingRow>
                <SettingRow
                    label="空闲判定时间"
                    labelSuffix="（秒）"
                    description="当超过此时间没有任何键盘或鼠标输入时，时间轴将显示为“空闲”。"
                    error={errors.idleAfterSeconds?.message}
                    savedValue={dataSettings.idleAfterSeconds}
                    savedUnit="秒"
                    savedKey="data.idleAfterSeconds"
                    onRestore={() =>
                        setValue('idleAfterSeconds', dataSettings.idleAfterSeconds, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                >
                    <NumberWithUnit unit="秒" {...register('idleAfterSeconds')} />
                </SettingRow>
                <DatabaseLockRow />
            </SettingsPanel>
        </SettingsSection>
    );
};
