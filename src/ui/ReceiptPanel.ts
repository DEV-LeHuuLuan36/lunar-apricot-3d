import { formatVnd } from '../state/validators';
import { button, element, openDialog } from './dom';

export interface ReceiptLine {
  label: string;
  amount: number;
  code: string;
}

export function buildReceiptList(lines: ReceiptLine[]): HTMLOListElement {
  const list = element('ol', 'receipt-list');
  for (const line of lines) {
    const item = element('li');
    item.append(element('span', '', line.label), element('strong', '', formatVnd(line.amount)), element('small', 'receipt-code', `Mã xác minh · ${line.code}`));
    list.append(item);
  }
  return list;
}

export function buildCompletionBanner(title: string, total: number, lines: ReceiptLine[]): HTMLElement {
  const banner = element('section', 'completion-banner');
  banner.append(
    element('p', 'eyebrow', 'MỘT MÙA LỘC TRỌN VẸN'),
    element('h2', '', 'Cây mai đã nở trọn mùa xuân'),
    element('p', 'completion-total', `${title} · Tổng lộc nhận được ${formatVnd(total)}`),
    element('p', '', 'Tất cả bao lì xì trên đường dẫn này đã được mở. Hãy xin người gửi một đường dẫn mới để nhận thêm lộc.'),
    buildReceiptList(lines),
  );
  return banner;
}

export function showReceiptHistory(title: string, total: number, lines: ReceiptLine[]): void {
  const dialog = element('dialog', 'modal receipt-modal');
  const close = button('Đóng', 'button share-btn-close');
  close.addEventListener('click', () => dialog.close());
  dialog.append(element('p', 'eyebrow', 'LỊCH SỬ HÁI LỘC'), element('h2', '', title), element('p', '', `${lines.length} bao đã mở · ${formatVnd(total)}`), buildReceiptList(lines), close);
  openDialog(dialog);
}
