import { button, copyText, element, openDialog } from './dom';
import { icon } from './icons';

export async function showShareModal(link: string): Promise<void> {
  const { default: QRCode } = await import('qrcode');
  const qrDataUrl = await QRCode.toDataURL(link, { width: 320, margin: 2, color: { dark: '#34151b', light: '#fff8e5' } });
  const dialog = element('dialog', 'modal share-modal');

  const header = element('header', 'share-modal-head');
  const title = element('h2', '', 'Đường dẫn cây mai của bạn');
  const closeIcon = button('', 'icon-button share-modal-x');
  closeIcon.setAttribute('aria-label', 'Đóng hộp thoại chia sẻ');
  closeIcon.append(icon('X'));
  closeIcon.addEventListener('click', () => dialog.close());
  header.append(title, closeIcon);

  const linkField = element('input');
  linkField.readOnly = true;
  linkField.value = link;
  linkField.setAttribute('aria-label', 'Đường dẫn cây mai');
  linkField.addEventListener('click', () => linkField.select());

  const qrFrame = element('div', 'share-qr-frame');
  const qr = element('img');
  qr.alt = 'Mã QR cây mai';
  qr.src = qrDataUrl;
  qrFrame.append(qr);

  const copy = button('', 'button primary share-btn-copy');
  const copyLabel = element('span', '', 'Sao chép đường dẫn');
  copy.append(icon('Copy'), copyLabel);
  copy.addEventListener('click', () => {
    void copyText(link).then(ok => {
      copy.replaceChildren(icon(ok ? 'Check' : 'Copy'), element('span', '', ok ? 'Đã sao chép' : 'Không thể sao chép'));
    });
  });

  const share = button('', 'button share-btn-send');
  share.append(icon('Share2'), element('span', '', 'Gửi ngay'));
  share.addEventListener('click', () => {
    if (navigator.share) {
      void navigator.share({ title: 'Cây mai lì xì', url: link }).catch(() => undefined);
      return;
    }
    void copyText(link).then(ok => {
      if (ok) share.replaceChildren(icon('Check'), element('span', '', 'Đã sao chép'));
    });
  });

  const download = button('', 'button share-btn-download');
  download.append(icon('Download'), element('span', '', 'Tải mã QR'));
  download.addEventListener('click', () => {
    const anchor = element('a');
    anchor.href = qrDataUrl;
    anchor.download = 'cay-mai-li-xi-qr.png';
    anchor.click();
  });

  const close = button('Đóng', 'button share-btn-close');
  close.addEventListener('click', () => dialog.close());

  const secondaryRow = element('div', 'share-actions-row');
  secondaryRow.append(share, download);

  const actions = element('div', 'share-actions');
  actions.append(copy, secondaryRow, close);

  dialog.append(header, linkField, qrFrame, actions);
  openDialog(dialog);
}
