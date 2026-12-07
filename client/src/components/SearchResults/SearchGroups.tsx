import { Box, Flex, Table, Text, VisuallyHidden } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { DATE_TIME_DISPLAY_FORMAT_SHORT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { Logger } from '../../logger';
import { groupItems, ItemGroup, ItemGroupKey, ItemGroupsResult } from '../../services/trackItem.api';
import { formatDurationCompact } from '../../utils';
import { themedColor } from '../../color.util';
import { AppIcon } from '../AppIcon';
import { ColorSwatch } from '../ColorSwatch';
import { useColorMode } from '../ui/color-mode';
import { OverflowTextCell } from '../TrackItemTable/OverflowText';
import { TriangleDownIcon } from '../ui/icons';
import { RowChevron, ShowItemsName } from './ShowItemsRow';
import { SHOW_ITEMS_ROW } from './showItemsRowStyle';

/** The most groups listed. Groups are sorted by time, so what is left out is the short tail. */
const GROUP_LIMIT = 100;

const COLUMN_NAMES: Record<string, { name: string; title: string; groups: string }> = {
    [TrackItemType.AppTrackItem]: { name: '应用', title: '标题', groups: '个应用' },
    [TrackItemType.LogTrackItem]: { name: '任务', title: '描述', groups: '个任务' },
    [TrackItemType.StatusTrackItem]: { name: '状态', title: '标题', groups: '个状态' },
};

// Columns that only a wide window has room for: the titles need the space first.
const WIDE_ONLY = { base: 'none', xl: 'table-cell' };

// The line height of a heading with a sort button in it, as the list of items has: the two tables' headers are
// then one height, and the rows do not jump on a change of view.
const HEADER_LINE = '1.5rem';

const formatShare = (share: number) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);

interface SearchGroupsProps {
    timerange: DateTime[];
    taskName: string;
    searchText: string;
    groupBy: ItemGroupKey;
    /** The time of every result together; each group's share is of this. */
    totalDuration: number;
    /** Lists the items of one group. */
    onOpenGroup: (group: ItemGroup) => void;
}

const EMPTY: ItemGroupsResult = { groups: [], groupCount: 0 };

/** Search results added up per app, or per app and title, longest first. */
export const SearchGroups = ({
    timerange,
    taskName,
    searchText,
    groupBy,
    totalDuration,
    onOpenGroup,
}: SearchGroupsProps) => {
    const isDark = useColorMode().colorMode === 'dark';
    const [result, setResult] = useState<ItemGroupsResult>(EMPTY);
    const [isLoaded, setIsLoaded] = useState(false);
    const from = timerange[0].toMillis();
    const to = timerange[1].toMillis();

    useEffect(() => {
        let isCurrent = true;
        // Typing should not send a query per key.
        const timer = setTimeout(() => {
            groupItems({
                from: DateTime.fromMillis(from),
                to: DateTime.fromMillis(to),
                taskName,
                searchStr: searchText,
                groupBy,
                limit: GROUP_LIMIT,
            })
                .then((groups) => {
                    if (isCurrent) {
                        setResult(groups);
                        setIsLoaded(true);
                    }
                })
                .catch((error) => {
                    Logger.error('Grouping the search results failed', error);
                    if (isCurrent) {
                        setResult(EMPTY);
                        setIsLoaded(true);
                    }
                });
        }, 300);

        return () => {
            isCurrent = false;
            clearTimeout(timer);
        };
    }, [from, to, taskName, searchText, groupBy]);

    const names = COLUMN_NAMES[taskName] ?? COLUMN_NAMES[TrackItemType.AppTrackItem];
    const byTitle = groupBy === 'title';
    const { groups, groupCount } = result;
    const groupNoun = byTitle ? '个标题' : names.groups;

    return (
        <>
            <Box overflowX="auto" borderTopWidth="1px" borderColor="border">
                <Table.Root size="md" minW={byTitle ? '46rem' : '34rem'}>
                    <Table.Header>
                        <Table.Row>
                            {/* Capped, so a name is never a long way from its numbers. */}
                            <Table.ColumnHeader
                                w={byTitle ? '14rem' : { base: undefined, xl: '22rem' }}
                                lineHeight={HEADER_LINE}
                            >
                                {names.name}
                            </Table.ColumnHeader>
                            {byTitle && <Table.ColumnHeader lineHeight={HEADER_LINE}>{names.title}</Table.ColumnHeader>}
                            <Table.ColumnHeader w="5.5rem" textAlign="right" lineHeight={HEADER_LINE}>
                                条目数
                            </Table.ColumnHeader>
                            <Table.ColumnHeader w="10rem" display={WIDE_ONLY} lineHeight={HEADER_LINE}>
                                最后记录
                            </Table.ColumnHeader>
                            {/* The groups come longest first; the mark says so, as in the list of items. */}
                            <Table.ColumnHeader
                                w="7rem"
                                textAlign="right"
                                aria-sort="descending"
                                lineHeight={HEADER_LINE}
                            >
                                总时长 <TriangleDownIcon boxSize={2.5} aria-hidden />
                            </Table.ColumnHeader>
                            {/* The bar has the width a button with words in every row used to take. */}
                            <Table.ColumnHeader
                                w={
                                    byTitle
                                        ? { base: '5rem', lg: '15.5rem', xl: '19.5rem' }
                                        : { base: '5rem', lg: '15.5rem', xl: 'auto' }
                                }
                                lineHeight={HEADER_LINE}
                            >
                                占比
                            </Table.ColumnHeader>
                            {/* Over the mark that a row opens. The whole row is the control, so the column
                                needs no heading on screen. */}
                            <Table.ColumnHeader w="2.5rem" lineHeight={HEADER_LINE}>
                                <VisuallyHidden>查看条目</VisuallyHidden>
                            </Table.ColumnHeader>
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {groups.length === 0 && (
                            <Table.Row>
                                <Table.Cell colSpan={byTitle ? 7 : 6} textAlign="center" py={10}>
                                    <Text fontWeight="medium">
                                        {!isLoaded
                                            ? '正在统计…'
                                            : searchText
                                              ? `未找到“${searchText}”的结果`
                                              : '暂无结果'}
                                    </Text>
                                    {isLoaded && (
                                        <Text color="fg.muted" mt={1}>
                                            请尝试其他关键词、切换条目类型或扩大日期范围。
                                        </Text>
                                    )}
                                </Table.Cell>
                            </Table.Row>
                        )}
                        {groups.map((group) => {
                            const share = totalDuration > 0 ? Math.min(group.duration / totalDuration, 1) : 0;
                            const label = byTitle ? `${group.app}: ${group.title || '无标题'}` : group.app;
                            return (
                                <Table.Row
                                    key={`${group.app}\u0000${group.title ?? ''}`}
                                    css={SHOW_ITEMS_ROW}
                                    // A click anywhere in the row lists its items, the name's button included.
                                    onClick={() => onOpenGroup(group)}
                                >
                                    <Table.Cell whiteSpace="nowrap">
                                        <Flex alignItems="center" gap={2} minW={0}>
                                            <ColorSwatch color={group.color} />
                                            {taskName === TrackItemType.AppTrackItem && (
                                                <AppIcon app={group.app} color={group.color} />
                                            )}
                                            <ShowItemsName label={label} display="flex">
                                                {/* A span: a button may not hold a paragraph. */}
                                                <OverflowTextCell as="span" value={group.app} />
                                            </ShowItemsName>
                                        </Flex>
                                    </Table.Cell>
                                    {byTitle && (
                                        <Table.Cell whiteSpace="nowrap">
                                            <OverflowTextCell
                                                value={group.title ?? ''}
                                                highlight={searchText}
                                                lines={1}
                                            />
                                        </Table.Cell>
                                    )}
                                    <Table.Cell textAlign="right" fontVariantNumeric="tabular-nums">
                                        {group.count.toLocaleString('en-GB')}
                                    </Table.Cell>
                                    <Table.Cell
                                        whiteSpace="nowrap"
                                        fontVariantNumeric="tabular-nums"
                                        color="fg.muted"
                                        display={WIDE_ONLY}
                                    >
                                        {DateTime.fromMillis(group.lastEndDate).toFormat(
                                            DATE_TIME_DISPLAY_FORMAT_SHORT,
                                        )}
                                    </Table.Cell>
                                    <Table.Cell
                                        textAlign="right"
                                        whiteSpace="nowrap"
                                        fontVariantNumeric="tabular-nums"
                                        fontWeight="medium"
                                    >
                                        {formatDurationCompact(group.duration)}
                                    </Table.Cell>
                                    <Table.Cell>
                                        {/* The figure first, beside the time it is a share of; the bar then
                                            takes the rest of the row. */}
                                        <Flex alignItems="center" gap={3}>
                                            <Text
                                                w="2.5rem"
                                                textAlign="right"
                                                flexShrink={0}
                                                color="fg.muted"
                                                fontVariantNumeric="tabular-nums"
                                            >
                                                {formatShare(share)}
                                            </Text>
                                            <Box
                                                flex="1"
                                                h="6px"
                                                borderRadius="full"
                                                bg="bg.muted"
                                                overflow="hidden"
                                                display={{ base: 'none', lg: 'block' }}
                                                aria-hidden
                                            >
                                                <Box
                                                    h="100%"
                                                    borderRadius="full"
                                                    bg={group.color ? themedColor(group.color, isDark) : 'fg.subtle'}
                                                    style={{ width: `${Math.max(share * 100, 1)}%` }}
                                                />
                                            </Box>
                                        </Flex>
                                    </Table.Cell>
                                    <Table.Cell>
                                        <RowChevron />
                                    </Table.Cell>
                                </Table.Row>
                            );
                        })}
                    </Table.Body>
                </Table.Root>
            </Box>
            {groups.length > 0 && (
                <Text color="fg.muted" px={4} py={3}>
                    {groupCount > groups.length
                        ? `前 ${groups.length} ${groupNoun}（耗时最长），共 ${groupCount.toLocaleString('en-GB')} ${groupNoun}`
                        : `共 ${groupCount.toLocaleString('en-GB')} ${groupNoun}`}
                    {' · '}占比基于全部搜索结果总时长
                </Text>
            )}
        </>
    );
};
