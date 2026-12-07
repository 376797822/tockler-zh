import { Button, Menu, Portal } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { Logger } from '../../logger';
import { exportReport, ReportKind } from '../../services/trackItem.api';
import { CALENDAR_MODE } from '../../SummaryContext.util';
import { ChevronDownIcon } from '../ui/icons';
import { toaster } from '../ui/toaster';

const REPORTS: { kind: ReportKind; label: string }[] = [
    { kind: 'task', label: '每日任务' },
    { kind: 'category', label: '每日分类' },
    { kind: 'app', label: '每日应用' },
    { kind: 'status', label: '每日在线与空闲时间' },
];

/** Saves the time of the month or year on show as a CSV file, added up per day. */
export const ReportMenu = ({ selectedDate, mode }: { selectedDate: DateTime; mode: CALENDAR_MODE }) => {
    const unit = mode === CALENDAR_MODE.MONTH ? 'month' : 'year';

    const save = async (kind: ReportKind) => {
        try {
            await exportReport({ from: selectedDate.startOf(unit), to: selectedDate.endOf(unit), kind });
        } catch (error) {
            Logger.error('Could not save the report', error);
            toaster.create({ type: 'error', title: '报告未能保存', description: String(error) });
        }
    };

    return (
        <Menu.Root>
            <Menu.Trigger asChild>
                <Button variant="outline">
                    导出报告
                    <ChevronDownIcon />
                </Button>
            </Menu.Trigger>
            <Portal>
                <Menu.Positioner>
                    <Menu.Content>
                        {REPORTS.map(({ kind, label }) => (
                            <Menu.Item key={kind} value={kind} onSelect={() => void save(kind)}>
                                {label}
                            </Menu.Item>
                        ))}
                    </Menu.Content>
                </Menu.Positioner>
            </Portal>
        </Menu.Root>
    );
};
