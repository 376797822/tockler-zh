import { ConfirmDeleteButton } from '../ConfirmDeleteButton';

export function TimelineItemEditDeleteButton({ deleteItem }: { deleteItem: () => void }) {
    return (
        <ConfirmDeleteButton
            title="确定删除此项？"
            description="删除后将从时间线中永久移除，且无法撤销。"
            onConfirm={deleteItem}
        >
            删除
        </ConfirmDeleteButton>
    );
}
