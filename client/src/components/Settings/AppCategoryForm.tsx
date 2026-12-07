import { Box, Button, chakra, Flex, Grid, Input, InputGroup, Table, Text } from '@chakra-ui/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AiOutlineSearch } from 'react-icons/ai';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { AppIcon } from '../AppIcon';
import { ColorSwatch } from '../ColorSwatch';
import { SelectionBar } from '../SelectionBar';
import { IndeterminateCheckbox } from '../TrackItemTable/IndeterminateCheckbox';
import { NativeSelect } from '../ui/native-select';
import { toaster } from '../ui/toaster';
import { filterApps } from './AppCategoryForm.utils';
import { showErrorToast } from './categoryErrors';
import { SavedSign, useReportSaved } from './SavedSign';
import { SettingsPanel } from './SettingRow';

// The list grows with every app ever used; the filter finds the rest.
const VISIBLE_APPS = 30;

const NO_CATEGORY = '';

const pluralizeApps = (count: number) => `${count} 个应用`;

const appSavedKey = (appName: string) => `appCategory.${appName}`;

// The cell's own inset, the width of the "Saved" sign (see SavedSign) and the gap after it.
const CATEGORY_HEADING_INSET = 'calc(0.5rem + 3.75rem + 0.5rem)';

export const AppCategoryForm = () => {
    const appSettings = useStoreState((state) => state.appSettings);
    const categories = useStoreState((state) => state.categories);
    const fetchAppSettings = useStoreActions((actions) => actions.fetchAppSettings);
    const setCategoryForApp = useStoreActions((actions) => actions.setCategoryForApp);
    const setCategoryForApps = useStoreActions((actions) => actions.setCategoryForApps);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [bulkCategory, setBulkCategory] = useState(NO_CATEGORY);
    const [isApplying, setIsApplying] = useState(false);
    const reportSaved = useReportSaved();
    const tickAllCellRef = useRef<HTMLTableCellElement>(null);
    const assignedCount = appSettings.filter((app) => app.categoryId).length;
    const { visible, total } = useMemo(() => filterApps(appSettings, query, VISIBLE_APPS), [appSettings, query]);

    // CategoryForm, rendered next to this one, loads the categories.
    useEffect(() => {
        fetchAppSettings().catch((error) => showErrorToast('无法加载应用列表', error));
    }, [fetchAppSettings]);

    // Only apps in the list can be ticked, so a narrower filter also narrows what the bulk action changes.
    const selectedVisible = visible.filter((app) => selected.has(app.name));
    const allSelected = visible.length > 0 && selectedVisible.length === visible.length;
    const hasSelection = selectedVisible.length > 0;

    const toggleApp = (appName: string) => {
        setSelected((current) => {
            const next = new Set(current);
            if (!next.delete(appName)) {
                next.add(appName);
            }
            return next;
        });
    };

    const toggleAll = () => {
        setSelected(allSelected ? new Set() : new Set(visible.map((app) => app.name)));
    };

    const handleCategoryChange = async (appName: string, categoryId: string) => {
        try {
            await setCategoryForApp({ appName, categoryId: categoryId ? parseInt(categoryId, 10) : null });
            reportSaved(appSavedKey(appName));
        } catch (error) {
            showErrorToast(`无法为 ${appName} 设置分类`, error);
        }
    };

    const applyToSelected = async () => {
        const appNames = selectedVisible.map((app) => app.name);
        const categoryId = bulkCategory ? parseInt(bulkCategory, 10) : null;
        const categoryName = categories.find((category) => category.id === categoryId)?.name;
        setIsApplying(true);
        try {
            await setCategoryForApps({ appNames, categoryId });
            toaster.create({
                title: categoryName
                    ? `已将 ${pluralizeApps(appNames.length)} 设为“${categoryName}”`
                    : `已清除 ${pluralizeApps(appNames.length)} 的分类`,
                type: 'success',
                duration: 4000,
                closable: true,
            });
            setSelected(new Set());
        } catch (error) {
            showErrorToast(`无法为 ${pluralizeApps(appNames.length)} 设置分类`, error);
        } finally {
            setIsApplying(false);
        }
    };

    if (categories.length === 0) {
        return (
            <SettingsPanel mt={4}>
                <Box px={4} py={3}>
                    <Text as="h3" fontWeight="medium">
                        各应用的分类
                    </Text>
                    <Text color="fg.muted" textStyle="xs" mt={0.5}>
                        已记录 {total} 个应用。请先在上方添加分类，然后在此为每个应用选择分类。
                    </Text>
                </Box>
            </SettingsPanel>
        );
    }

    const categoryOptions = (
        <>
            <option value={NO_CATEGORY}>无分类</option>
            {categories.map((category) => (
                <option key={category.id} value={category.id}>
                    {category.name}
                </option>
            ))}
        </>
    );

    return (
        <SettingsPanel mt={4}>
            {/* The card's top row. While apps are ticked the bar for them is drawn over it, and the title and
                the filter field keep their place unseen. The row is as high as they make it at any width, so
                the table under it stays where it is when the first box is ticked. */}
            <Grid templateColumns="minmax(0, 1fr)" px={4} py={3}>
                <Flex
                    gridArea="1 / 1"
                    alignItems="center"
                    justifyContent="space-between"
                    gap={3}
                    visibility={hasSelection ? 'hidden' : undefined}
                >
                    <Box>
                        <Text as="h3" fontWeight="medium">
                            各应用的分类
                        </Text>
                        <Text color="fg.muted" textStyle="xs" mt={0.5}>
                            {total === 0
                                ? '没有匹配的应用。'
                                : visible.length < total
                                  ? `显示 ${total} 个应用中的前 ${visible.length} 个。使用筛选查找其他应用。`
                                  : `${total} 个应用中有 ${assignedCount} 个已设置分类。勾选多个应用可批量设置。`}
                        </Text>
                    </Box>
                    <InputGroup w="14rem" startElement={<AiOutlineSearch />} startElementProps={{ color: 'fg.muted' }}>
                        <Input
                            placeholder="筛选应用"
                            aria-label="筛选应用"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                        />
                    </InputGroup>
                </Flex>
                {hasSelection && (
                    <Flex gridArea="1 / 1" alignItems="center" minW={0}>
                        <SelectionBar
                            label="为所选应用设置分类"
                            counted={pluralizeApps(selectedVisible.length)}
                            onClear={() => setSelected(new Set())}
                            focusAfterClear={() =>
                                tickAllCellRef.current?.querySelector<HTMLElement>('input[type="checkbox"]')
                            }
                        >
                            <chakra.label htmlFor="bulk-category" color="fg.muted">
                                分类
                            </chakra.label>
                            <NativeSelect
                                id="bulk-category"
                                // Sets this select apart from the one in each row.
                                aria-label="所选应用的分类"
                                value={bulkCategory}
                                onChange={(e) => setBulkCategory(e.target.value)}
                                w="11rem"
                                bg="bg"
                            >
                                {categoryOptions}
                            </NativeSelect>
                            <Button
                                onClick={applyToSelected}
                                loading={isApplying}
                                // The count is in the same bar; the full name is for screen readers and
                                // speech input.
                                aria-label={`应用到 ${pluralizeApps(selectedVisible.length)}`}
                            >
                                应用
                            </Button>
                        </SelectionBar>
                    </Flex>
                )}
            </Grid>
            <Box borderTopWidth="1px" borderColor="border">
                <Table.Root size="sm">
                    {/* The table's layout is fixed. The widths are set on the columns, not on the heading cells. */}
                    <Table.ColumnGroup>
                        <Table.Column w="2.75rem" />
                        <Table.Column />
                        <Table.Column w="20.25rem" />
                    </Table.ColumnGroup>
                    <Table.Header>
                        <Table.Row>
                            <Table.ColumnHeader ref={tickAllCellRef} ps={4}>
                                <IndeterminateCheckbox
                                    aria-label="勾选列表中的所有应用"
                                    checked={allSelected}
                                    indeterminate={hasSelection && !allSelected}
                                    onChange={toggleAll}
                                />
                            </Table.ColumnHeader>
                            <Table.ColumnHeader>应用</Table.ColumnHeader>
                            {/* The select ends at the card's inner edge, where the switches, the number
                                fields and Apply end. Before it is the place of the "Saved" sign, and the
                                heading is set in past that place, so it starts where the select starts. */}
                            <Table.ColumnHeader ps={CATEGORY_HEADING_INSET} pe={4}>
                                分类
                            </Table.ColumnHeader>
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {visible.map((app) => (
                            <Table.Row
                                key={app.id}
                                data-selected={selected.has(app.name) || undefined}
                                css={{ '&[data-selected]': { background: 'var(--chakra-colors-brand-subtle)' } }}
                            >
                                <Table.Cell ps={4}>
                                    <IndeterminateCheckbox
                                        aria-label={`勾选 ${app.name}`}
                                        checked={selected.has(app.name)}
                                        onChange={() => toggleApp(app.name)}
                                    />
                                </Table.Cell>
                                <Table.Cell>
                                    <Flex alignItems="center" gap={2} minW={0}>
                                        <ColorSwatch color={app.color} />
                                        <AppIcon app={app.name} color={app.color} />
                                        <Text truncate>{app.name}</Text>
                                    </Flex>
                                </Table.Cell>
                                <Table.Cell pe={4}>
                                    <Flex alignItems="center" gap={2}>
                                        {/* Before the select, as it stands before a switch. Its place is
                                            kept while it is not shown, so the select does not move. */}
                                        <SavedSign name={appSavedKey(app.name)} />
                                        <NativeSelect
                                            aria-label={`${app.name} 的分类`}
                                            value={app.categoryId || NO_CATEGORY}
                                            onChange={(e) => handleCategoryChange(app.name, e.target.value)}
                                            flex="1"
                                            minW={0}
                                        >
                                            {categoryOptions}
                                        </NativeSelect>
                                    </Flex>
                                </Table.Cell>
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table.Root>
            </Box>
        </SettingsPanel>
    );
};
