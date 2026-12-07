import { Box, Button, Field, Flex, Heading, IconButton, Input, Text } from '@chakra-ui/react';

import { toaster } from '../ui/toaster';
import { DateTime } from 'luxon';
import randomcolor from 'randomcolor';
import { memo, useEffect, useRef, useState } from 'react';
import { AiOutlineClose } from 'react-icons/ai';
import { TIME_FORMAT, TIME_FORMAT_SHORT } from '../../constants';
import { Logger } from '../../logger';
import { ColorPicker } from './ColorPicker';
import { TimelineItemEditDeleteButton } from './TimelineItemEditDeleteButton';

import { HStack } from '@chakra-ui/react';
import { ITrackItem, SelectedTrackItem } from '../../@types/ITrackItem';
import { TrackItemType } from '../../enum/TrackItemType';
import { changeColorForApp } from '../../services/appSettings.api';
import { deleteByIds, saveTrackItem, updateTrackItemColor } from '../../services/trackItem.api';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { clockDuration, formatDurationInternal, ITEM_TYPES } from '../../utils';
import { NativeSelect } from '../ui/native-select';
import { useSetVisibleRange } from './useSetVisibleRange';

// A new task's start is its neighbour's end rounded up to a second; its end is the current minute.
const DRAFT_SNAP_MS = 1500;
const DRAFT_NOW_MS = 90 * 1000;
// What is shown either side of a task when the range is set to show all of it.
const VIEW_MARGIN_MS = 5 * 60 * 1000;

const formatTime = (date: number, format: string) => DateTime.fromMillis(date).toFormat(format);

const ReadOnlyRow = ({ label, value }: { label: string; value: string }) => (
    <>
        <Text as="dt" color="fg.muted">
            {label}
        </Text>
        <Text as="dd" m={0} wordBreak="break-word">
            {value}
        </Text>
    </>
);

const NO_ITEMS: ITrackItem[] = [];

type ColorScope = 'ONLY_THIS' | 'NEW_ITEMS' | 'ALL_ITEMS';

const COLOR_SCOPE_ONLY_THIS: ColorScope = 'ONLY_THIS';

export const TimelineItemEdit = memo(() => {
    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);
    const fetchTimerange = useStoreActions((actions) => actions.fetchTimerange);
    const logItems = useStoreState((state) => state.timeItems[TrackItemType.LogTrackItem]) ?? NO_ITEMS;
    const statusItems = useStoreState((state) => state.timeItems[TrackItemType.StatusTrackItem]) ?? NO_ITEMS;
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const setVisibleRange = useSetVisibleRange();
    const showError = (title: string, error: unknown) =>
        toaster.create({
            title,
            description: error instanceof Error ? error.message : String(error),
            type: 'error',
            closable: true,
        });

    const [state, setState] = useState<{
        trackItem: SelectedTrackItem | null;
        colorScope: ColorScope;
    }>({
        trackItem: selectedTimelineItem,
        colorScope: COLOR_SCOPE_ONLY_THIS,
    });

    const { trackItem, colorScope } = state;

    const deleteTimelineItem = async () => {
        const id = trackItem?.id;
        Logger.debug('Delete timeline trackItem', id);

        if (id) {
            try {
                await deleteByIds([id]);
            } catch (error) {
                showError('无法删除该项目', error);
                return;
            }
            Logger.debug('Deleted timeline items', id);
            fetchTimerange();
            setSelectedTimelineItem(null);
        } else {
            Logger.error('No ids, not deleting from DB');
        }
    };

    const readOnly = selectedTimelineItem?.taskName !== TrackItemType.LogTrackItem;

    const saveTimelineItem = async () => {
        Logger.debug('Updating color for trackItem', trackItem, colorScope);
        if (!trackItem) {
            Logger.error('No trackItem');
            return;
        }
        try {
            const color = trackItem.color || randomcolor();
            if (colorScope === 'ALL_ITEMS') {
                await changeColorForApp(trackItem.app, color);
                await updateTrackItemColor(trackItem.app, color);
            } else if (colorScope === 'NEW_ITEMS') {
                await changeColorForApp(trackItem.app, color);
                await saveTrackItem(trackItem as ITrackItem);
            } else {
                await saveTrackItem(trackItem as ITrackItem);
            }
        } catch (error) {
            Logger.error('Saving track item failed', error);
            // Keep the editor open so the changes aren't lost.
            showError('无法保存该项目', error);
            return;
        }

        setSelectedTimelineItem(null);
        fetchTimerange();
    };

    const clearTimelineItem = () => setSelectedTimelineItem(null);

    useEffect(() => {
        Logger.debug('Selected timelineitem changed:', selectedTimelineItem);

        setState({
            trackItem: selectedTimelineItem,
            colorScope: COLOR_SCOPE_ONLY_THIS,
        });
    }, [selectedTimelineItem]);

    const changeColorHandler = (color) => {
        Logger.debug('Changed color:', color);

        setState((oldState) => {
            if (!oldState.trackItem) return oldState;
            return {
                ...oldState,
                trackItem: {
                    ...oldState.trackItem,
                    color,
                } as ITrackItem,
            };
        });
    };

    const changeAppName = (e) => {
        const { value }: { value: string } = e.target;
        Logger.debug('Changed app name:', value);
        setNameMissing(false);

        setState((oldState) => {
            if (!oldState.trackItem) return oldState;
            return {
                ...oldState,
                trackItem: {
                    ...oldState.trackItem,
                    app: value,
                } as ITrackItem,
            };
        });
    };

    const changeTime = (attr) => (timeStr: string) => {
        Logger.debug('Changed app time:', timeStr);
        const [hours, minutes, seconds = 0] = timeStr.split(':').map(Number);
        if (Number.isNaN(hours) || Number.isNaN(minutes)) {
            return;
        }
        const oldDate = DateTime.fromJSDate(new Date(state.trackItem?.[attr] || 0));
        const newDate = oldDate.startOf('day').set({ hour: hours, minute: minutes, second: seconds });

        setState((oldState) => {
            if (!oldState.trackItem) return oldState;
            return {
                ...oldState,
                trackItem: {
                    ...oldState.trackItem,
                    [attr]: newDate.toMillis(),
                } as ITrackItem,
            };
        });
    };

    const changeAppTitle = (e) => {
        const { value } = e.target;
        Logger.debug('Changed app title:', value);

        setState((oldState) => {
            if (!oldState.trackItem) return oldState;
            return {
                ...oldState,
                trackItem: {
                    ...oldState.trackItem,
                    title: value,
                } as ITrackItem,
            };
        });
    };

    const closeEdit = () => {
        Logger.debug('Close TimelineItem');
        clearTimelineItem();
    };

    const changeColorScopeHandler = (e) => {
        const { value } = e.target;
        Logger.debug('Changed color scope:', value);

        setState((oldState) => ({
            ...oldState,
            colorScope: value,
        }));
    };

    // Keyboard focus moves into the editor when it opens.
    const firstFieldRef = useRef<HTMLInputElement>(null);
    const openedKey = selectedTimelineItem
        ? `${selectedTimelineItem.id ?? 'new'}-${selectedTimelineItem.taskName}`
        : null;
    useEffect(() => {
        if (openedKey) {
            firstFieldRef.current?.focus({ preventScroll: true });
        }
    }, [openedKey]);

    const [isSaving, setIsSaving] = useState(false);
    // Set by a press of the save button without a task name; typing a name clears it.
    const [nameMissing, setNameMissing] = useState(false);
    useEffect(() => {
        setNameMissing(false);
    }, [openedKey]);
    const saveBasedOnColorOptionHandler = async () => {
        // The button stays enabled, like Send on the Support page: a press says what is missing.
        if (!readOnly && !state.trackItem?.app.trim()) {
            setNameMissing(true);
            firstFieldRef.current?.focus();
            return;
        }
        setIsSaving(true);
        try {
            await saveTimelineItem();
        } finally {
            setIsSaving(false);
        }
    };

    if (!selectedTimelineItem || !trackItem) {
        Logger.debug('No trackItem');
        return null;
    }

    const colorChanged = selectedTimelineItem.color !== trackItem.color;
    const isCreating = !selectedTimelineItem.id;
    const isInvalidRange = !readOnly && trackItem.endDate <= trackItem.beginDate;
    const typeLabel = (trackItem.taskName && ITEM_TYPES[trackItem.taskName]) || '任务';

    const heading = isCreating ? '新建任务' : readOnly ? `${typeLabel}详情` : '编辑任务';
    const durationText = `时长 ${formatDurationInternal(clockDuration(trackItem.beginDate, trackItem.endDate))}`;
    const endsInFuture = trackItem.endDate > Date.now() + 60_000;
    // A bar cut off by the range has no handle on that side: say so, and offer the range that shows all of it.
    const startsBeforeView = trackItem.beginDate < visibleTimerange[0].toMillis();
    const endsAfterView = trackItem.endDate > visibleTimerange[1].toMillis();
    const edgeOutOfView =
        startsBeforeView && endsAfterView
            ? '该任务在可见范围之前开始，并在可见范围之后结束。'
            : startsBeforeView
              ? '该任务在可见范围之前开始。'
              : endsAfterView
                ? '该任务在可见范围之后结束。'
                : null;
    // What a new task's times were taken from, in the words of what is on screen.
    const startsAtTaskEnd = logItems.some((item) => Math.abs(trackItem.beginDate - item.endDate) < DRAFT_SNAP_MS);
    const endsNow = Math.abs(trackItem.endDate - Date.now()) < DRAFT_NOW_MS;
    const draftOrigin = `开始时间为${startsAtTaskEnd ? '当前视图上一条任务的结束时间' : '可见范围的开始时间'}，结束时间为${endsNow ? '当前时间' : '可见范围的结束时间'}。`;
    const showWholeTask = () => {
        setVisibleRange(
            [
                DateTime.fromMillis(trackItem.beginDate - VIEW_MARGIN_MS),
                DateTime.fromMillis(trackItem.endDate + VIEW_MARGIN_MS),
            ],
            { pinsPosition: true },
        );
    };
    // A task may be logged for a time when Tockler was not running; the chart shows that in another lane, so the
    // panel says it beside the times it concerns.
    const nothingRecorded =
        !readOnly &&
        !isInvalidRange &&
        !endsInFuture &&
        !statusItems.some((item) => item.beginDate < trackItem.endDate && item.endDate > trackItem.beginDate);
    const overlapping = readOnly
        ? undefined
        : logItems.find(
              (item) =>
                  item.id !== trackItem.id && item.beginDate < trackItem.endDate && item.endDate > trackItem.beginDate,
          );

    // Times recorded to the second are shown and edited to the second, so the duration always adds up.
    const hasSeconds = (date: number) => DateTime.fromMillis(date).second !== 0;
    const showSeconds = hasSeconds(trackItem.beginDate) || hasSeconds(trackItem.endDate);
    const timeFormat = showSeconds ? TIME_FORMAT : TIME_FORMAT_SHORT;
    const timeProps = { type: 'time', step: showSeconds ? 1 : 60 } as const;
    // One width with and without seconds, so the fields sit in the same place in both forms.
    const timeWidth = '8rem';

    const colourControls = (
        <HStack flexWrap="wrap">
            <ColorPicker
                color={trackItem.color}
                onChange={changeColorHandler}
                label={readOnly ? `${trackItem.app} 的颜色` : '颜色'}
            />
            {colorChanged && (
                <NativeSelect
                    value={colorScope}
                    onChange={changeColorScopeHandler}
                    aria-label="将新颜色应用于"
                    w="15rem"
                >
                    <option value="ONLY_THIS">仅应用于此项</option>
                    <option value="NEW_ITEMS">应用于此项及后续项目</option>
                    <option value="ALL_ITEMS">应用于“{trackItem.app}”的所有项目</option>
                </NativeSelect>
            )}
        </HStack>
    );
    const colourField = (
        <Field.Root w="auto">
            <Field.Label>颜色</Field.Label>
            {colourControls}
        </Field.Root>
    );

    return (
        <Box>
            <Flex alignItems="center" justifyContent="space-between" gap={3} mb={3}>
                <Flex alignItems="baseline" gap={2} flexWrap="wrap">
                    <Heading as="h2" size="md">
                        {heading}
                    </Heading>
                    {readOnly && (
                        <Text color="fg.muted" textStyle="xs">
                            自动记录的项目。您可以更改其颜色或将其删除。
                        </Text>
                    )}
                </Flex>
                <IconButton variant="ghost" size="xs" aria-label="关闭编辑器" onClick={closeEdit}>
                    <AiOutlineClose />
                </IconButton>
            </Flex>
            {readOnly ? (
                <Box
                    as="dl"
                    display="grid"
                    gridTemplateColumns="max-content minmax(0, 1fr)"
                    alignItems="center"
                    columnGap={4}
                    rowGap={1.5}
                    m={0}
                >
                    <ReadOnlyRow label={typeLabel} value={trackItem.app} />
                    {trackItem.title && trackItem.title !== trackItem.app && (
                        <ReadOnlyRow label="窗口标题" value={trackItem.title} />
                    )}
                    {trackItem.url && <ReadOnlyRow label="网址" value={trackItem.url} />}
                    <ReadOnlyRow
                        label="时间"
                        value={`${formatTime(trackItem.beginDate, TIME_FORMAT)}–${formatTime(trackItem.endDate, TIME_FORMAT)} (${durationText})`}
                    />
                    {/* The one thing that can be changed is a row of the same list, under the others. */}
                    <Text as="dt" color="fg.muted">
                        颜色
                    </Text>
                    <Box as="dd" m={0}>
                        {colourControls}
                    </Box>
                </Box>
            ) : (
                <>
                    <Flex gap={3} flexWrap="wrap" alignItems="flex-start">
                        <Field.Root flex="1 1 11rem" required invalid={nameMissing}>
                            <Field.Label>
                                任务
                                <Field.RequiredIndicator />
                            </Field.Label>
                            <Input
                                ref={firstFieldRef}
                                value={trackItem.app}
                                placeholder="例如：客户项目"
                                onChange={changeAppName}
                            />
                            <Field.ErrorText>请输入任务名称。</Field.ErrorText>
                        </Field.Root>
                        <Field.Root flex="2 1 14rem">
                            <Field.Label>描述</Field.Label>
                            <Input value={trackItem.title} placeholder="工作内容" onChange={changeAppTitle} />
                        </Field.Root>
                        <Field.Root w={timeWidth} invalid={isInvalidRange}>
                            <Field.Label>开始</Field.Label>
                            <Input
                                {...timeProps}
                                value={formatTime(trackItem.beginDate, timeFormat)}
                                onChange={(e) => changeTime('beginDate')(e.target.value)}
                            />
                        </Field.Root>
                        <Field.Root w={timeWidth} invalid={isInvalidRange}>
                            <Field.Label>结束</Field.Label>
                            <Input
                                {...timeProps}
                                value={formatTime(trackItem.endDate, timeFormat)}
                                onChange={(e) => changeTime('endDate')(e.target.value)}
                            />
                        </Field.Root>
                        {colourField}
                    </Flex>
                    {isInvalidRange ? (
                        <Text color="fg.error" textStyle="xs" role="alert" mt={2}>
                            结束时间必须晚于开始时间。
                        </Text>
                    ) : (
                        <Text color="fg.muted" textStyle="xs" mt={2}>
                            {durationText}
                            {endsInFuture ? '。结束时间晚于当前时间。' : ''}
                            {/* Where a new task's times come from, so the filled-in fields are not a riddle. */}
                            {isCreating
                                ? `。${draftOrigin} 您可以在此处修改时间，或在图表中拖动条形边缘。`
                                : edgeOutOfView
                                  ? `。${edgeOutOfView} 请在此处的输入框中修改时间。`
                                  : '。在图表中拖动条形边缘即可调整时间。'}
                            {/* After the sentences, not inside one. */}
                            {!isCreating && edgeOutOfView && (
                                <Button variant="outline" size="sm" ml={2} color="fg" onClick={showWholeTask}>
                                    显示完整任务
                                </Button>
                            )}
                            {overlapping &&
                                ` 与“${overlapping.app}”（${formatTime(overlapping.beginDate, TIME_FORMAT_SHORT)}–${formatTime(overlapping.endDate, TIME_FORMAT_SHORT)}）时间重叠；保存后两者都会保留。`}
                            {/* On a line of its own, after the line that says where the times came from: a note,
                                not a warning about a range the form picked itself. */}
                            {nothingRecorded && (
                                <Box as="span" display="block" mt={0.5}>
                                    该时间段内没有记录到任何活动。
                                </Box>
                            )}
                        </Text>
                    )}
                </>
            )}

            <Flex gap={2} mt={4} alignItems="center">
                {!isCreating && <TimelineItemEditDeleteButton deleteItem={deleteTimelineItem} />}
                <Box flex={1} />
                {readOnly && !colorChanged && (
                    <Text color="fg.muted" textStyle="xs">
                        请选择其他颜色以保存。
                    </Text>
                )}
                <Button variant="outline" onClick={closeEdit}>
                    取消
                </Button>
                <Button
                    onClick={saveBasedOnColorOptionHandler}
                    disabled={isInvalidRange || (readOnly && !colorChanged)}
                    loading={isSaving}
                >
                    {isCreating ? '创建任务' : readOnly ? '保存颜色' : '保存'}
                </Button>
            </Flex>
        </Box>
    );
});
