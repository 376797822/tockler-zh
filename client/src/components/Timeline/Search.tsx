import { Box, Button, HStack, IconButton, Text } from '@chakra-ui/react';

import { Switch } from '../ui/switch';
import { toaster } from '../ui/toaster';
import { Tooltip } from '../ui/tooltip';
import { OnDatesChangeProps } from '@datepicker-react/hooks';
import { DateTime } from 'luxon';
import { memo, useEffect, useRef, useState } from 'react';
import { AiOutlineLeft, AiOutlineRight } from 'react-icons/ai';
import { Logger } from '../../logger';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { TIMERANGE_MODE_TODAY } from '../../store/mainStore';
import { DateRangeInput } from '../Datepicker';
import { consumeQuietPause } from './liveViewNotice';
import { getTodayTimerange } from './timeline.utils';

// The note is on the line from the `lg` width, always with its first word: "Paused" alone read as recording
// having stopped. Where the range controls share that line and leave it little room (the default window), it
// drops the time.
const ROOM_FOR_PAUSE_NOTE = '@media (min-width: 992px)';
const ROOM_FOR_PAUSE_TIME = '@media (min-width: 992px) and (max-width: 1079px), (min-width: 1160px)';

const getDayBefore = (d: DateTime) => d.minus({ days: 1 });
const getDayAfter = (d: DateTime) => d.plus({ days: 1 });

export const Search = memo(() => {
    const timerange = useStoreState((state) => state.timerange);
    const timerangeMode = useStoreState((state) => state.timerangeMode);
    const liveView = useStoreState((state) => state.liveView);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);
    const loadTimerange = useStoreActions((actions) => actions.loadTimerange);

    // The Live button shows the state. A notice is only needed when live view changes without the button being
    // pressed (dragging the range or working in the table pauses it), and never for the state at launch.
    const toggledByButtonRef = useRef(false);
    const previousLiveViewRef = useRef(liveView);
    // When following stopped, for the note beside the switch.
    // A view that opens paused (from a search result, or after coming back to the page) was paused just now.
    const [pausedAt, setPausedAt] = useState<DateTime | null>(() => (liveView ? null : DateTime.now()));
    useEffect(() => {
        if (previousLiveViewRef.current === liveView) {
            return;
        }
        previousLiveViewRef.current = liveView;
        setPausedAt(liveView ? null : DateTime.now());
        if (toggledByButtonRef.current) {
            toggledByButtonRef.current = false;
            return;
        }
        if (!liveView && consumeQuietPause()) {
            return;
        }
        if (timerangeMode === TIMERANGE_MODE_TODAY) {
            if (liveView) {
                toaster.create({
                    title: '已恢复跟随当前时间',
                    type: 'info',
                    duration: 3000,
                    closable: true,
                });
            } else {
                toaster.create({
                    title: '已停止跟随当前时间',
                    description: '浏览时图表将保持静止，记录仍在后台继续。',
                    type: 'info',
                    duration: 6000,
                    closable: true,
                    action: { label: '立即跟随', onClick: () => setLiveView(true) },
                });
            }
        }
    }, [liveView, timerangeMode, setLiveView]);

    const showLiveViewButton = timerangeMode === TIMERANGE_MODE_TODAY;

    const toggleLiveView = () => {
        const newLiveView = !liveView;
        toggledByButtonRef.current = true;
        setLiveView(newLiveView);

        // Log the user action
        Logger.debug(`User toggled live view to: ${newLiveView ? 'enabled' : 'disabled'}`);
    };

    const handleOnDatesChange = (data: OnDatesChangeProps) => {
        Logger.debug('TIMERANGE:', data);

        const { startDate, endDate } = data;

        if (!startDate || !endDate) {
            console.error('NO startDate or endDate');
            return;
        }
        const newTimerange = [DateTime.fromJSDate(startDate).startOf('day'), DateTime.fromJSDate(endDate).endOf('day')];
        loadTimerange(newTimerange);
    };

    const selectToday = () => {
        loadTimerange(getTodayTimerange());
        setLiveView(true);
    };

    const goBackOneDay = () => {
        const beginDate = getDayBefore(timerange[0]);
        const endDate = getDayBefore(timerange[1]);
        loadTimerange([beginDate, endDate]);
    };

    const goForwardOneDay = () => {
        const beginDate = getDayAfter(timerange[0]);
        const endDate = getDayAfter(timerange[1]);
        loadTimerange([beginDate, endDate]);
    };

    const isOneDay = timerange[0].hasSame(timerange[1], 'day');
    const showsToday = isOneDay && timerange[0].hasSame(DateTime.now(), 'day');
    const endsToday = timerange[1].startOf('day') >= DateTime.now().startOf('day');

    return (
        <HStack gap={2} flexWrap="wrap" role="group" aria-label="日期">
            <HStack gap={1.5}>
                <Tooltip content="前一天">
                    <IconButton onClick={goBackOneDay} variant="outline" aria-label="前一天">
                        <AiOutlineLeft />
                    </IconButton>
                </Tooltip>
                <DateRangeInput
                    startDate={timerange[0].toJSDate()}
                    endDate={timerange[1].toJSDate()}
                    onDatesChange={handleOnDatesChange}
                    maxBookingDate={new Date()}
                />
                <Tooltip content={endsToday ? '之后暂无记录' : '后一天'}>
                    <IconButton
                        onClick={goForwardOneDay}
                        variant="outline"
                        aria-label="后一天"
                        // Nothing is recorded after today, and the date picker does not offer those days either.
                        disabled={endsToday}
                    >
                        <AiOutlineRight />
                    </IconButton>
                </Tooltip>
            </HStack>
            <HStack gap={1.5}>
                {/* The arrow beside the date goes back a day; "Today" is the one day worth a button of its own.
                    It is a command, not a state: with today on show there is nowhere for it to go, and it rests. */}
                <Tooltip
                    content={showsToday ? '当前已显示今天' : '跳转到今天'}
                    positioning={{ placement: 'bottom' }}
                >
                    <Button onClick={selectToday} variant="outline" disabled={showsToday}>
                        今天
                    </Button>
                </Tooltip>
            </HStack>
            {/* One control, the switch, in both states. A second control beside it said the same thing twice,
                and a button in its place changed shape under the pointer; each was tried and sent back. */}
            {showLiveViewButton && (
                <Tooltip
                    positioning={{ placement: 'top' }}
                    content={
                        liveView
                            ? '开启：图表随时间自动推进，不影响记录。点击可暂停跟随。'
                            : '关闭：图表保持当前位置，记录仍在继续。点击可跟随当前时间。'
                    }
                >
                    <Box>
                        <Switch checked={liveView} onChange={toggleLiveView}>
                            实时跟随
                        </Switch>
                    </Box>
                </Tooltip>
            )}
            {/* The switch also goes off by itself, when a row is ticked or an item opened: the words say what
                state the view is in, whoever changed it. "View", because recording goes on. */}
            {showLiveViewButton && !liveView && (
                <Text
                    textStyle="xs"
                    color="fg.muted"
                    whiteSpace="nowrap"
                    // Shown where the line has room for it, not in a narrow window.
                    css={{ display: 'none', [ROOM_FOR_PAUSE_NOTE]: { display: 'block' } }}
                    role="status"
                >
                    视图已暂停
                    <Box as="span" css={{ display: 'none', [ROOM_FOR_PAUSE_TIME]: { display: 'inline' } }}>
                        {' '}
                        于 {(pausedAt ?? DateTime.now()).toFormat('HH:mm')}
                    </Box>
                </Text>
            )}
        </HStack>
    );
});
