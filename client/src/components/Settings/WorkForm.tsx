import { Button, Text } from '@chakra-ui/react';
import { yupResolver } from '@hookform/resolvers/yup';
import { useContext, useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useDebouncedCallback } from 'use-debounce';
import * as yup from 'yup';
import { RootContext } from '../../RootContext';
import { useReportSaved } from './SavedSign';
import { changedFields } from './savedSign.util';
import { notifyUser } from '../../services/settings.api';
import { NumberWithUnit, SettingActionRow, SettingRow, SettingsPanel, SettingsSection } from './SettingRow';
import { Switch } from '../ui/switch';
import { NativeSelect } from '../ui/native-select';

/** The hours a workday can end at, after midnight. */
const WORKDAY_END_HOURS = [1, 2, 3, 4, 5, 6, 7, 8];

const schema = yup
    .object({
        hoursToWork: yup
            .number()
            .required()
            .positive()
            .max(24)
            .typeError('工作时长必须是数字')
            .label('工作时长'),
        sessionLength: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('专注时段时长必须是数字')
            .label('专注时段时长'),
        notificationDuration: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('提醒持续时间必须是数字')
            .label('提醒持续时间'),
        minBreakTime: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('最短休息时间必须是数字')
            .label('最短休息时间'),
        reNotifyInterval: yup
            .number()
            .required()
            .integer()
            .typeError('提醒间隔必须是数字')
            .label('提醒间隔'),
        smallNotificationsEnabled: yup.boolean().label('通知'),
        workdayEndsAtHour: yup.number().required().oneOf(WORKDAY_END_HOURS).label('工作日结束时间'),
    })
    .required();

export const WorkForm = () => {
    const { workSettings, updateWorkSettings } = useContext(RootContext);
    const reportSaved = useReportSaved();

    const {
        watch,
        reset,
        setValue,
        formState: { errors, isDirty, isValid, isValidating },
        register,
        control,
    } = useForm<yup.InferType<typeof schema>>({
        mode: 'onChange',
        // The form edits only the schema's fields; the other settings ride along as default values.
        defaultValues: workSettings,
        resolver: yupResolver(schema),
    });

    // Settings load asynchronously, so this form may have mounted with the defaults. Show the saved values once
    // they arrive; otherwise editing one field would save the defaults for all the others.
    useEffect(() => {
        reset(workSettings);
    }, [workSettings, reset]);

    const watchAllFields = watch();

    const debouncedUpdate = useDebouncedCallback(
        (value) => {
            console.info('Save values: ', value);
            // The whole form is saved at once; the sign goes beside the fields whose saved value changes.
            const changed = changedFields(workSettings, value);
            updateWorkSettings(value);
            changed.forEach((field) => reportSaved(`work.${field}`));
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

    const smallNotificationsEnabled = watch('smallNotificationsEnabled');
    const minBreakTime = watch('minBreakTime');

    const remindersOff = !smallNotificationsEnabled;

    return (
        <SettingsSection
            id="workday"
            title="工作日与休息"
            description="一个专注时段指在电脑前连续工作的一段时间。菜单栏表盘会显示当天的在线时长以及当前专注时段的进度。"
        >
            <SettingsPanel>
                <SettingRow
                    label="工作时长"
                    labelSuffix="（小时）"
                    description="您计划每天工作的小时数。"
                    error={errors.hoursToWork?.message}
                    savedValue={workSettings.hoursToWork}
                    savedUnit="小时"
                    savedKey="work.hoursToWork"
                    onRestore={() =>
                        setValue('hoursToWork', workSettings.hoursToWork, { shouldValidate: true, shouldDirty: false })
                    }
                >
                    <NumberWithUnit unit="小时" {...register('hoursToWork')} />
                </SettingRow>
                <SettingRow
                    label="工作日结束时间"
                    description="选择一个您绝对不会工作的时间点。在概览的工作日视图中，午夜之后到该时间点之前的在线时间会计入前一天。"
                    savedKey="work.workdayEndsAtHour"
                >
                    <NativeSelect w="8.5rem" {...register('workdayEndsAtHour', { valueAsNumber: true })}>
                        {WORKDAY_END_HOURS.map((hour) => (
                            <option key={hour} value={hour}>
                                {String(hour).padStart(2, '0')}:00
                            </option>
                        ))}
                    </NativeSelect>
                </SettingRow>
                <SettingRow
                    label="专注时段时长"
                    labelSuffix="（分钟）"
                    description="连续工作多久后需要休息。"
                    error={errors.sessionLength?.message}
                    savedValue={workSettings.sessionLength}
                    savedUnit="分钟"
                    savedKey="work.sessionLength"
                    onRestore={() =>
                        setValue('sessionLength', workSettings.sessionLength, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                >
                    <NumberWithUnit unit="分钟" {...register('sessionLength')} />
                </SettingRow>
                <SettingRow
                    label="休息提醒"
                    description={`当专注时段超过设定时长时显示小提醒。少于 ${minBreakTime} 分钟的空闲时间不计为休息。`}
                    savedKey="work.smallNotificationsEnabled"
                >
                    {/* The switch draws its state from props, not from the hidden input, so it must be controlled. */}
                    <Controller
                        name="smallNotificationsEnabled"
                        control={control}
                        render={({ field: { onChange, onBlur, value, ref } }) => (
                            <Switch
                                checked={!!value}
                                onChange={(e) => onChange(e.target.checked)}
                                onBlur={onBlur}
                                ref={ref}
                            />
                        )}
                    />
                </SettingRow>
                <SettingRow
                    label="重复提醒间隔"
                    labelSuffix="（分钟）"
                    description="在未休息且继续工作时，每隔多久再次提醒。"
                    error={errors.reNotifyInterval?.message}
                    savedValue={workSettings.reNotifyInterval}
                    savedUnit="分钟"
                    savedKey="work.reNotifyInterval"
                    onRestore={() =>
                        setValue('reNotifyInterval', workSettings.reNotifyInterval, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                    disabled={remindersOff}
                >
                    <NumberWithUnit unit="分钟" {...register('reNotifyInterval')} disabled={remindersOff} />
                </SettingRow>
                <SettingRow
                    label="提醒显示时长"
                    description="每次提醒在屏幕上停留的时间。"
                    labelSuffix="（秒）"
                    error={errors.notificationDuration?.message}
                    savedValue={workSettings.notificationDuration}
                    savedUnit="秒"
                    savedKey="work.notificationDuration"
                    onRestore={() =>
                        setValue('notificationDuration', workSettings.notificationDuration, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                    disabled={remindersOff}
                >
                    <NumberWithUnit unit="秒" {...register('notificationDuration')} disabled={remindersOff} />
                </SettingRow>
                <SettingRow
                    label="最短休息时间"
                    labelSuffix="（分钟）"
                    description="离开电脑多久后结束当前专注时段。"
                    error={errors.minBreakTime?.message}
                    savedValue={workSettings.minBreakTime}
                    savedUnit="分钟"
                    savedKey="work.minBreakTime"
                    onRestore={() =>
                        setValue('minBreakTime', workSettings.minBreakTime, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                    disabled={remindersOff}
                >
                    <NumberWithUnit unit="分钟" {...register('minBreakTime')} disabled={remindersOff} />
                </SettingRow>
                <SettingActionRow>
                    <Button variant="outline" onClick={() => notifyUser(1999999)}>
                        显示示例提醒
                    </Button>
                    <Text color="fg.muted" textStyle="xs">
                        它会在屏幕边缘以一个小弹窗的形式出现。
                    </Text>
                </SettingActionRow>
            </SettingsPanel>
        </SettingsSection>
    );
};
