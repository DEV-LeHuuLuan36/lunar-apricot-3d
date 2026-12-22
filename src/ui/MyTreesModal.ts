import type { DeviceTreeIndex } from '../services/treeRepository';
import { formatVnd } from '../state/validators';
import { button, copyText, element, openDialog } from './dom';

export function showMyTrees(items: DeviceTreeIndex[], openedFor: (treeId: string) => Promise<number>, linkFor: (id: string) => string, onClone: (treeId: string) => void): void {
  const dialog = element('dialog', 'modal my-trees-modal');
  dialog.append(element('h2', '', 'Link đã tạo'));
  if (items.length === 0) dialog.append(element('p', 'empty-copy', 'Bạn chưa xuất bản link cây mai nào. Cây mai đầu tiên của bạn sẽ xuất hiện ở đây.'));
  for (const item of items) {
    const row = element('article', 'tree-row');
    const progressText = element('p', '', `Đang tải tiến độ mở của ${item.title}…`);
    row.append(element('strong', '', item.title), progressText);
    void openedFor(item.treeId).then(opened => { progressText.textContent = `Đã mở ${opened}/${item.envelopeCount} bao lì xì · ${formatVnd(item.totalAmount)}`; }).catch(() => { progressText.textContent = `Đã gửi · ${item.envelopeCount} bao lì xì`; });
    const copy = button('Sao chép link');
    copy.addEventListener('click', () => { void copyText(linkFor(item.treeId)).then(ok => { copy.textContent = ok ? 'Đã sao chép' : 'Không thể sao chép'; }); });
    const clone = button('Tạo bản mới');
    clone.addEventListener('click', () => { onClone(item.treeId); dialog.close(); });
    row.append(copy, clone);
    dialog.append(row);
  }
  const close = button('Đóng');
  close.addEventListener('click', () => dialog.close());
  dialog.append(close);
  openDialog(dialog);
}
