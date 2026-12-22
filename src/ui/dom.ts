export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(label: string, className = ''): HTMLButtonElement {
  const node = element('button', className, label);
  node.type = 'button';
  return node;
}

export function input(labelText: string, type = 'text', value = ''): { wrapper: HTMLLabelElement; control: HTMLInputElement } {
  const wrapper = element('label');
  const control = element('input');
  control.type = type;
  control.value = value;
  wrapper.append(document.createTextNode(labelText), control);
  return { wrapper, control };
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function openDialog(dialog: HTMLDialogElement): void {
  document.body.append(dialog);
  dialog.showModal();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
}
