import { Box, Button, ButtonGroup, Flex, HStack, IconButton, Input, Popover, Portal, Text } from '@chakra-ui/react';
import { LuCheck, LuChevronDown } from 'react-icons/lu';
import { RxZoomIn, RxZoomOut } from 'react-icons/rx';
import { NativeSelect } from '../ui/native-select';
import { Tooltip } from '../ui/tooltip';
import { DateTime } from 'luxon';
import { memo, useEffect, useState } from 'react';
import { ITrackItem } from '../../@types/ITrackItem';
import { TIME_FORMAT_SHORT } from '../../constants';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { TIMERANGE_MODE_TODAY } from '../../store/mainStore';
import { getCenteredTimerange, getRecordedRange } from './timeline.utils';
import { useSetVisibleRange } from './useSetVisibleRange';

// The chart cannot show less than five minutes.
const MINUTE_MS = 60 * 1000;
const MIN_TIMERANGE_DURATION_MS = 5 * MINUTE_MS;

interface Preset {
    id: string;
    label: string;
    hint: string;
    /** The range the preset shows. Left out for the one preset that depends on where the view is now. */
    range?: [DateTime, DateTime];
    onClick: () => void;
}

const DAY_FORMAT = 'ccc d LLL';
// Beside a time field the month is left out: the date fields above the row have it.
const DAY_BESIDE_FIELD = 'ccc d';

// Presets offered in the "More" menu of a wide window.
const MORE_PRESETS = new Set(['AM', 'PM', 'EVENING', 'HOUR']);
// One outline around a row of options, like the other switches between views.
const JOINED = {
    '& > button': { borderRadius: 0 },
    '& > button:first-of-type': {
        borderStartStartRadius: 'var(--chakra-radii-md)',
        borderEndStartRadius: 'var(--chakra-radii-md)',
    },
    '& > button:last-of-type': {
        borderStartEndRadius: 'var(--chakra-radii-md)',
        borderEndEndRadius: 'var(--chakra-radii-md)',
    },
    '& > button + button': { marginInlineStart: '-1px' },
};
// From this window width the presets are buttons on the line of the date controls, and the two time fields open
// from the last of them. Under it the presets are a select on a line of their own, with the fields beside it.
const WIDE_ENOUGH_FOR_BUTTONS = '@media (min-width: 1080px)';
// The length of the range the app opens with, which follows the clock.
const RECENT_HOURS = 2;

/** "08:00 to 18:00" for a range; the last minute of an hour or of the day reads as the hour it leads to. */
const clockSpan = ([start, end]: [DateTime, DateTime]) => {
    const roundedEnd = end.plus({ minutes: 1 }).startOf('minute');
    const endsOnTheHour = end.second === 59 && end.minute === 59;
    const endText = !endsOnTheHour
        ? end.toFormat(TIME_FORMAT_SHORT)
        : roundedEnd.hasSame(start, 'day')
          ? roundedEnd.toFormat(TIME_FORMAT_SHORT)
          : '24:00';
    return `${start.toFormat(TIME_FORMAT_SHORT)} 至 ${endText}`;
};

export const VisibleRange = memo(() => {
    const timerange = useStoreState((state) => state.timerange);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const timeItems = useStoreState((state) => state.timeItems);
    const timerangeMode = useStoreState((state) => state.timerangeMode);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);
    const setVisibleTimerange = useStoreActions((actions) => actions.setVisibleTimerange);
    const setVisibleRange = useSetVisibleRange();

    // State for time inputs
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');

    // Flag to prevent infinite update loops
    const [updatingFromTimerange, setUpdatingFromTimerange] = useState(false);

    // The other presets and the two time fields open from the last segment of the presets.
    const [moreOpen, setMoreOpen] = useState(false);

    // Update time inputs when visibleTimerange changes
    useEffect(() => {
        if (visibleTimerange && visibleTimerange.length === 2) {
            setUpdatingFromTimerange(true);
            setStartTime(visibleTimerange[0].toFormat(TIME_FORMAT_SHORT));
            setEndTime(visibleTimerange[1].toFormat(TIME_FORMAT_SHORT));
            // Reset the flag after state updates
            setTimeout(() => setUpdatingFromTimerange(false), 0);
        }
    }, [visibleTimerange]);

    // Several days are loaded when the date range is longer than a day. Times alone no longer say which day they
    // belong to, and "AM" or "Evening" has no single meaning, so the fields name their day and the presets change.
    const isMultiDay = !timerange[0].hasSame(timerange[1], 'day');
    const dayStart = timerange[0].startOf('day');
    const dayEnd = timerange[0].endOf('day');

    const show = (range: [DateTime, DateTime], pinsPosition: boolean) => () => setVisibleRange(range, { pinsPosition });

    const rangePreset = (
        id: string,
        label: string,
        hint: string,
        range: [DateTime, DateTime],
        pinsPosition = true,
    ): Preset => ({ id, label, hint, range, onClick: show(range, pinsPosition) });

    const showHour = () => {
        const beginDate = visibleTimerange[0].startOf('hour');
        setVisibleRange([beginDate, beginDate.plus({ hours: 1 })], { pinsPosition: false });
    };

    // "Active hours" are the hours with something in them: a day of office hours drawn across 24 leaves two
    // thirds of the chart empty. "All day" is the whole 24.
    const allItems: ITrackItem[] = Object.values(timeItems).flatMap((items) => items ?? []);
    const wholeDay: [DateTime, DateTime] = [dayStart, dayEnd];
    const recorded = isMultiDay ? null : getRecordedRange(allItems, wholeDay, DateTime.now());
    const recordedIsWholeDay = !recorded || (recorded[0].hasSame(dayStart, 'minute') && recorded[1] >= dayEnd);

    // The range the app opens with: the last two hours, moving with the clock.
    const isToday = timerangeMode === TIMERANGE_MODE_TODAY;
    const visibleHours = visibleTimerange[1].diff(visibleTimerange[0]).as('hours');
    const showRecent = () => {
        const now = DateTime.now();
        setLiveView(true);
        setVisibleTimerange(getCenteredTimerange(timerange, [now.minus({ hours: RECENT_HOURS }), now], now));
    };

    const lastDayStart = timerange[1].startOf('day');
    const presets: Preset[] = isMultiDay
        ? [
              rangePreset(
                  'ALL',
                  '全部日期',
                  `${timerange[0].toFormat(DAY_FORMAT)} 至 ${timerange[1].toFormat(DAY_FORMAT)}`,
                  [dayStart, timerange[1].endOf('day')],
                  false,
              ),
              rangePreset('FIRST', '第一天', `${dayStart.toFormat(DAY_FORMAT)}, 00:00 至 24:00`, [dayStart, dayEnd]),
              rangePreset('LAST', '最后一天', `${lastDayStart.toFormat(DAY_FORMAT)}, 00:00 至 24:00`, [
                  lastDayStart,
                  timerange[1].endOf('day'),
              ]),
          ]
        : [
              ...(isToday
                  ? [
                        {
                            id: 'RECENT',
                            label: `最近 ${RECENT_HOURS} 小时`,
                            hint: `截至当前的最近 ${RECENT_HOURS} 小时，开启实时跟随时随时间推进`,
                            onClick: showRecent,
                        },
                    ]
                  : []),
              ...(recordedIsWholeDay
                  ? []
                  : [
                        rangePreset(
                            'ACTIVE',
                            '活跃时段',
                            `${clockSpan(recorded)}，有记录的时间段`,
                            recorded,
                            false,
                        ),
                    ]),
              rangePreset('ALL', '全天', '00:00 至 24:00', wholeDay, false),
              rangePreset('AM', '上午', '00:00 至 12:00', [dayStart, dayStart.set({ hour: 12 })]),
              rangePreset('PM', '下午', '12:00 至 24:00', [dayStart.set({ hour: 12 }), dayEnd]),
              rangePreset('EVENING', '晚上', '17:00 至 24:00', [dayStart.set({ hour: 17 }), dayEnd]),
              {
                  id: 'HOUR',
                  label: '1 小时',
                  hint: '从可见范围起始整点开始的 1 小时',
                  onClick: showHour,
              },
          ];

    // The preset the visible range matches, if any. The last two hours stay marked when following stops, for as
    // long as the range still ends at the current time.
    const endsNow = Math.abs(visibleTimerange[1].diffNow().as('seconds')) < 90;
    const showsRecent = isToday && endsNow && Math.abs(visibleHours - RECENT_HOURS) < 0.05;
    const isHours = (hours: number) => Math.abs(visibleHours - hours) < 0.05;
    const activePreset = presets.find(({ id, range }) => {
        if (range) {
            return visibleTimerange[0].hasSame(range[0], 'minute') && visibleTimerange[1].hasSame(range[1], 'minute');
        }
        return id === 'RECENT' ? showsRecent : !showsRecent && isHours(1);
    })?.id;
    // The presets that get a button of their own. The others open from the last segment of the same control,
    // so the row is not a line of eight buttons.
    const mainPresets = presets.filter(({ id }) => !MORE_PRESETS.has(id));
    const morePresets = presets.filter(({ id }) => MORE_PRESETS.has(id));
    const activeMore = morePresets.find(({ id }) => id === activePreset)?.id;
    const activeMoreLabel = morePresets.find(({ id }) => id === activePreset)?.label;

    // Apply the custom time range
    const updateCustomTimeRange = (newStartTime, newEndTime) => {
        if (!newStartTime || !newEndTime) return;

        try {
            const [startHours, startMinutes] = newStartTime.split(':').map(Number);
            const [endHours, endMinutes] = newEndTime.split(':').map(Number);

            if (isNaN(startHours) || isNaN(startMinutes) || isNaN(endHours) || isNaN(endMinutes)) {
                return;
            }

            // With several days loaded, each time stays on the day its field names.
            const beginDate = (isMultiDay ? visibleTimerange[0] : timerange[0]).startOf('day').set({
                hour: startHours,
                minute: startMinutes || 0,
            });

            const endDate = (isMultiDay ? visibleTimerange[1] : timerange[0]).startOf('day').set({
                hour: endHours,
                minute: endMinutes || 0,
            });

            // An end before the start can't be shown; the inputs flag it instead.
            if (endDate <= beginDate) {
                return;
            }

            setVisibleRange([beginDate, endDate], { pinsPosition: true });
        } catch (err) {
            console.error('Error parsing time inputs:', err);
        }
    };

    // Handler for time input changes - directly updates the timerange
    const handleTimeChange = (timeType) => (e) => {
        const timeStr = e.target.value;

        // Don't update if we're currently syncing from timerange changes
        if (updatingFromTimerange) return;

        if (timeType === 'start') {
            setStartTime(timeStr);
            updateCustomTimeRange(timeStr, endTime);
        } else {
            setEndTime(timeStr);
            updateCustomTimeRange(startTime, timeStr);
        }
    };

    // "HH:mm" strings compare correctly as text. Times on different days cannot be the wrong way round.
    const endsOnStartDay = visibleTimerange[0].hasSame(visibleTimerange[1], 'day');
    const isInvertedRange = !!startTime && !!endTime && endsOnStartDay && endTime <= startTime;
    const startDay = visibleTimerange[0].toFormat(DAY_FORMAT);
    const endDay = visibleTimerange[1].toFormat(DAY_FORMAT);

    // Zoom keeps the middle of the range where it is and lands on whole minutes.
    const zoomTo = (durationMs: number) => {
        const [start, end] = visibleTimerange;
        const midpoint = start.toMillis() + end.diff(start).milliseconds / 2;
        const toMinute = (ms: number) => DateTime.fromMillis(Math.round(ms / MINUTE_MS) * MINUTE_MS);
        setVisibleRange([toMinute(midpoint - durationMs / 2), toMinute(midpoint + durationMs / 2)], {
            pinsPosition: false,
        });
    };

    const zoomIn = () => {
        const currentDuration = visibleTimerange[1].diff(visibleTimerange[0]).milliseconds;
        zoomTo(Math.max(currentDuration / 2, MIN_TIMERANGE_DURATION_MS));
    };

    const zoomOut = () => {
        const currentDuration = visibleTimerange[1].diff(visibleTimerange[0]).milliseconds;
        const maxDuration = timerange[1].diff(timerange[0]).milliseconds;
        zoomTo(Math.min(currentDuration * 2, maxDuration));
    };

    const visibleDuration = visibleTimerange[1].diff(visibleTimerange[0]).milliseconds;
    const canZoomIn = visibleDuration > MIN_TIMERANGE_DURATION_MS;
    const canZoomOut = visibleDuration < timerange[1].diff(timerange[0]).milliseconds - 60_000;

    // The start and end of the range as two time fields. In a wide window they are in the panel that opens from
    // the presets; in a narrow one they stand on the line.
    const timeFields = (
        <HStack gap={1.5}>
            {isMultiDay && (
                <Text textStyle="sm" whiteSpace="nowrap" aria-hidden>
                    {visibleTimerange[0].toFormat(DAY_BESIDE_FIELD)}
                </Text>
            )}
            <Input
                type="time"
                width="5.75rem"
                aria-label={isMultiDay ? `可见范围开始时间（${startDay}）` : '可见范围开始时间'}
                value={startTime}
                aria-invalid={isInvertedRange || undefined}
                onChange={handleTimeChange('start')}
            />
            <Text color="fg.subtle" aria-hidden>
                –
            </Text>
            {isMultiDay && (
                <Text textStyle="sm" whiteSpace="nowrap" aria-hidden>
                    {visibleTimerange[1].toFormat(DAY_BESIDE_FIELD)}
                </Text>
            )}
            <Input
                type="time"
                width="5.75rem"
                aria-label={isMultiDay ? `可见范围结束时间（${endDay}）` : '可见范围结束时间'}
                value={endTime}
                aria-invalid={isInvertedRange || undefined}
                onChange={handleTimeChange('end')}
            />
        </HStack>
    );

    // What the last segment says: the preset chosen from its panel, the range itself when no preset matches it
    // (so the times set by hand or by dragging are still on the line), and otherwise "More".
    const shownRange = isMultiDay
        ? `${visibleTimerange[0].toFormat('ccc HH:mm')}–${visibleTimerange[1].toFormat('ccc HH:mm')}`
        : `${startTime}–${endTime}`;
    const moreLabel = activeMoreLabel ?? (activePreset ? '更多' : shownRange);
    const moreIsChosen = !!activeMore || !activePreset;

    return (
        <Flex alignItems="center" gap={2} flexWrap="wrap" role="group" aria-label="可见范围">
            {/* In a narrow window: the word, the two fields and the presets as one select. The fields and the
                group carry the full name for screen readers. */}
            <Flex alignItems="center" gap={2} css={{ [WIDE_ENOUGH_FOR_BUTTONS]: { display: 'none' } }}>
                <Text textStyle="sm" color="fg.muted" pr={1} whiteSpace="nowrap" aria-hidden>
                    范围
                </Text>
                {timeFields}
                <NativeSelect
                    w="8.25rem"
                    aria-label="范围预设"
                    value={activePreset ?? ''}
                    onChange={(event) => presets.find(({ id }) => id === event.target.value)?.onClick()}
                >
                    {!activePreset && <option value="">自定义</option>}
                    {presets.map(({ id, label }) => (
                        <option key={id} value={id}>
                            {label}
                        </option>
                    ))}
                </NativeSelect>
            </Flex>
            <ButtonGroup
                variant="outline"
                gap={0}
                display="none"
                css={{ [WIDE_ENOUGH_FOR_BUTTONS]: { display: 'inline-flex' }, ...JOINED }}
            >
                {mainPresets.map(({ id, label, hint, onClick }) => (
                    // The hint is the browser's own: a card above the button covered the date controls, and one
                    // below it covered the overview. This one waits and opens at the pointer.
                    <Button
                        key={id}
                        onClick={onClick}
                        title={hint}
                        variant={activePreset === id ? 'subtle' : 'outline'}
                        aria-pressed={activePreset === id}
                        // The chosen option sits above its neighbours so its border is not covered.
                        zIndex={activePreset === id ? 1 : undefined}
                        // Without a card to say which button the pointer is on, the fill says it.
                        _hover={activePreset === id ? undefined : { bg: 'bg.muted' }}
                    >
                        {label}
                    </Button>
                ))}
                {/* The other presets and the two time fields open from the last segment, so every way to set
                    the range by name or by the clock is in the one control. When one of its presets is in
                    effect the segment carries that name, and for a range no preset matches it carries the
                    times; either way it is drawn pressed. */}
                <Popover.Root
                    open={moreOpen}
                    onOpenChange={({ open }) => setMoreOpen(open)}
                    positioning={{ placement: 'bottom-end' }}
                >
                    <Popover.Trigger asChild>
                        <Button
                            variant={moreIsChosen ? 'subtle' : 'outline'}
                            zIndex={moreIsChosen ? 1 : undefined}
                            fontVariantNumeric="tabular-nums"
                            aria-label={
                                activeMoreLabel
                                    ? `更多范围，已选择 ${activeMoreLabel}`
                                    : activePreset
                                      ? '更多范围'
                                      : `更多范围，当前显示 ${shownRange}`
                            }
                        >
                            {moreLabel}
                            <LuChevronDown />
                        </Button>
                    </Popover.Trigger>
                    <Portal>
                        <Popover.Positioner>
                            <Popover.Content w="auto" minW="16rem" p={1.5} aria-label="更多范围">
                                {morePresets.length > 0 && (
                                    <Box
                                        as="ul"
                                        listStyleType="none"
                                        m={0}
                                        p={0}
                                        pb={1.5}
                                        mb={1.5}
                                        borderBottomWidth="1px"
                                    >
                                        {morePresets.map(({ id, label, hint, onClick }) => (
                                            <Box as="li" key={id}>
                                                <Button
                                                    variant="ghost"
                                                    w="100%"
                                                    justifyContent="flex-start"
                                                    gap={3}
                                                    px={2}
                                                    fontWeight="normal"
                                                    aria-pressed={activeMore === id}
                                                    onClick={() => {
                                                        onClick();
                                                        setMoreOpen(false);
                                                    }}
                                                >
                                                    <Box flex="1" textAlign="left">
                                                        {label}
                                                    </Box>
                                                    <Text color="fg.muted" textStyle="xs">
                                                        {hint}
                                                    </Text>
                                                    <Box w="1rem" color="brand.fg" aria-hidden>
                                                        {activeMore === id && <LuCheck />}
                                                    </Box>
                                                </Button>
                                            </Box>
                                        ))}
                                    </Box>
                                )}
                                <Box px={2} pb={1.5} role="group" aria-label="起止时间">
                                    <Text textStyle="xs" fontWeight="medium" color="fg.muted" mb={1.5} aria-hidden>
                                        起止时间
                                    </Text>
                                    {timeFields}
                                    {isInvertedRange && (
                                        <Text textStyle="xs" color="fg.error" mt={1.5} role="alert">
                                            结束时间必须晚于开始时间。
                                        </Text>
                                    )}
                                </Box>
                            </Popover.Content>
                        </Popover.Positioner>
                    </Portal>
                </Popover.Root>
            </ButtonGroup>
            {/* Bordered like the day arrows in the same card, so a zoom that has reached its limit shows it. */}
            <HStack gap={1.5} css={{ '& svg': { width: '1rem', height: '1rem' } }}>
                <Tooltip content="缩小">
                    <IconButton variant="outline" aria-label="缩小" onClick={zoomOut} disabled={!canZoomOut}>
                        <RxZoomOut />
                    </IconButton>
                </Tooltip>
                <Tooltip content="放大">
                    <IconButton variant="outline" aria-label="放大" onClick={zoomIn} disabled={!canZoomIn}>
                        <RxZoomIn />
                    </IconButton>
                </Tooltip>
            </HStack>
        </Flex>
    );
});
