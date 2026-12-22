import { button, element, openDialog } from './dom';

export function showEnvelopeModal(label: string, wish: string, amountText: string, onClose: () => void): void {
  const dialog = element('dialog', 'modal envelope-modal');
  const finish = (): void => {
    onClose();
    dialog.close();
  };
  const close = button('Gấp bao lì xì', 'button primary envelope-close-btn');
  close.addEventListener('click', finish);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    finish();
  });
  dialog.append(
    element('p', 'envelope-eyebrow', 'LỘC XUÂN'),
    element('h2', '', label),
    element('strong', 'reward', amountText),
    element('p', 'envelope-wish', wish || 'Chúc bạn một năm mới bình an và rạng rỡ.'),
    close,
  );
  openDialog(dialog);
}
