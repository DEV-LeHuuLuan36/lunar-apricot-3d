import type { Draft, Envelope } from '../types/tree';
import { MAX_ENVELOPES, MIN_ENVELOPES } from '../state/draftFactory';
import { formatVnd, parseAmount, sanitizeText } from '../state/validators';
import { button, element, input } from './dom';
import { icon, type IconName } from './icons';
import type { TreeProgress } from './treeProgress';

export type DrawerTab = 'settings' | 'links';

export interface DrawerActions {
  commit(draft: Draft): void;
  publish(draft: Draft): void;
  shuffle(draft: Draft): void;
  randomize(draft: Draft): void;
  add(): void;
  remove(index: number): void;
  loadLinks(): Promise<TreeProgress[]>;
  copyLink(treeId: string): void;
  clone(treeId: string): void;
}

export class ConfigDrawer {
  readonly root = element('aside', 'creator-drawer');
  private readonly settingsPane = element('section', 'drawer-pane');
  private readonly linksPane = element('section', 'drawer-pane');
  private readonly footer = element('footer', 'drawer-footer');
  private draft: Draft;
  private linksLoaded = false;
  private linkRows: TreeProgress[] = [];
  private tab: DrawerTab = 'settings';

  constructor(initial: Draft, private readonly actions: DrawerActions) {
    this.draft = structuredClone(initial);
    this.renderShell();
    this.renderSettings();
  }

  update(next: Draft): void {
    this.draft = structuredClone(next);
    if (this.tab === 'settings') this.renderSettings();
  }

  open(): void {
    this.root.classList.add('is-open');
    this.root.setAttribute('aria-hidden', 'false');
  }

  close(): void {
    this.root.classList.remove('is-open');
    this.root.setAttribute('aria-hidden', 'true');
  }

  private renderShell(): void {
    const header = element('header', 'drawer-head');
    const heading = element('div', 'drawer-heading');
    heading.append(element('span', 'drawer-kicker', 'MÙA XUÂN CỦA BẠN'), element('h2', '', 'Gửi một cành mai'));

    const close = button('', 'icon-button drawer-close');
    close.setAttribute('aria-label', 'Đóng phần thiết lập');
    close.append(icon('X'));
    close.addEventListener('click', () => this.root.dispatchEvent(new CustomEvent('drawer-close', { bubbles: true })));
    header.append(heading, close);

    const tabs = element('div', 'drawer-tabs');
    tabs.setAttribute('role', 'tablist');
    const settings = button('Thiết lập cây', 'drawer-tab');
    settings.setAttribute('role', 'tab');
    settings.setAttribute('aria-selected', 'true');
    settings.addEventListener('click', () => void this.setTab('settings'));

    const links = button('Link đã tạo', 'drawer-tab');
    links.setAttribute('role', 'tab');
    links.setAttribute('aria-selected', 'false');
    links.addEventListener('click', () => void this.setTab('links'));

    tabs.append(settings, links);
    this.root.setAttribute('aria-label', 'Thiết lập cây mai lì xì');
    this.root.setAttribute('aria-hidden', 'true');
    this.root.append(header, tabs, this.settingsPane, this.linksPane, this.footer);
    this.linksPane.classList.add('hidden');
  }

  private async setTab(tab: DrawerTab): Promise<void> {
    if (this.tab === tab) return;
    this.tab = tab;
    const tabs = this.root.querySelectorAll<HTMLButtonElement>('.drawer-tab');
    tabs.forEach((item, index) => item.setAttribute('aria-selected', String(index === (tab === 'settings' ? 0 : 1))));
    this.settingsPane.classList.toggle('hidden', tab !== 'settings');
    this.footer.classList.toggle('hidden', tab !== 'settings');
    this.linksPane.classList.toggle('hidden', tab !== 'links');
    if (tab === 'settings') {
      this.renderSettings();
      return;
    }
    if (tab === 'links' && !this.linksLoaded) {
      this.linksPane.replaceChildren(element('div', 'link-loading', 'Đang mở những cành mai bạn đã gửi…'));
      try {
        this.linkRows = await this.actions.loadLinks();
      } catch {
        this.linkRows = [];
      }
      this.linksLoaded = true;
      this.renderLinks();
    }
  }

  private renderSettings(): void {
    const fields = element('div', 'drawer-fields');
    fields.append(this.textField('Tên cây', this.draft.title, 80, value => {
      this.draft.title = value;
      this.commit();
    }));
    fields.append(this.textField('Tên người gửi', this.draft.senderName, 60, value => {
      this.draft.senderName = value;
      this.commit();
    }));

    const countLine = element('div', 'envelope-section-title');
    countLine.append(element('div', 'envelope-count', `${this.draft.envelopes.length} / ${MAX_ENVELOPES} bao`));
    const add = button('', 'button add-envelope');
    add.append(icon('Plus'), element('span', '', 'Thêm bao lì xì'));
    add.disabled = this.draft.envelopes.length >= MAX_ENVELOPES;
    add.addEventListener('click', () => this.actions.add());
    countLine.append(add);

    const cards = element('div', 'envelope-cards');
    this.draft.envelopes.forEach((envelope, index) => cards.append(this.envelopeEditor(envelope, index)));
    this.settingsPane.replaceChildren(fields, countLine, cards);

    const total = this.draft.envelopes.reduce((sum, envelope) => sum + envelope.amount, 0);
    const totals = element('div', 'budget-display');
    totals.append(element('span', '', 'Tổng lộc trao gửi'), element('strong', '', formatVnd(total)));
    const tools = element('div', 'drawer-tools');
    tools.append(
      this.action('Chia lộc ngẫu nhiên', 'WandSparkles', () => this.actions.randomize(structuredClone(this.draft))),
      this.action('Trộn vị trí', 'Shuffle', () => this.actions.shuffle(structuredClone(this.draft))),
    );
    const publish = this.action('Tạo đường dẫn quà tặng', 'ArrowRight', () => this.actions.publish(structuredClone(this.draft)), 'publish-button', true);
    this.footer.replaceChildren(totals, tools, publish);
  }

  private renderLinks(): void {
    this.linksPane.replaceChildren();
    if (this.linkRows.length === 0) {
      const empty = element('div', 'empty-links');
      const plant = element('span', 'empty-icon');
      plant.append(icon('Sprout'));
      empty.append(
        plant,
        element('h3', '', 'Chưa có đường dẫn quà tặng'),
        element('p', '', 'Những cây mai bạn đã xuất bản sẽ nở ở đây. Hãy tạo cành mai đầu tiên để gửi lộc.'),
        this.action('Thiết lập cây đầu tiên', 'Settings2', () => void this.setTab('settings')),
      );
      this.linksPane.append(empty);
      return;
    }
    const list = element('div', 'created-links');
    for (const tree of this.linkRows) {
      const row = element('article', 'created-link');
      const opened = element('div', 'link-progress');
      opened.append(element('span', '', `${tree.opened} / ${tree.envelopeCount} bao đã mở`));
      const progress = element('progress');
      progress.max = tree.envelopeCount;
      progress.value = tree.opened;
      progress.setAttribute('aria-label', `${tree.opened} trong ${tree.envelopeCount} bao đã mở`);
      row.append(
        element('h3', '', tree.title),
        element('p', '', `${formatVnd(tree.totalAmount)} · ${new Intl.DateTimeFormat('vi-VN').format(tree.createdAt)}`),
        opened,
        progress,
      );
      const actions = element('div', 'link-actions');
      actions.append(
        this.action('Sao chép link', 'Copy', () => this.actions.copyLink(tree.treeId)),
        this.action('Tạo cây mới từ bản này', 'RotateCcw', () => {
          this.actions.clone(tree.treeId);
          void this.setTab('settings');
        }),
      );
      row.append(actions);
      list.append(row);
    }
    this.linksPane.append(list);
  }

  private envelopeEditor(envelope: Envelope, index: number): HTMLElement {
    const card = element('article', 'envelope-card');
    const head = element('div', 'envelope-card-head');
    const indexBadge = element('span', 'envelope-index', String(index + 1).padStart(2, '0'));
    const title = element('span', 'envelope-card-title', envelope.label || `Bao lì xì ${index + 1}`);
    const remove = button('', 'icon-button remove-envelope');
    remove.setAttribute('aria-label', `Xóa bao lì xì ${index + 1}`);
    remove.append(icon('Trash2'));
    remove.disabled = this.draft.envelopes.length <= MIN_ENVELOPES;
    remove.addEventListener('click', () => this.actions.remove(index));
    head.append(indexBadge, title, remove);

    const label = this.textField('Tên bao', envelope.label, 50, value => {
      this.draft.envelopes[index] = { ...envelope, label: value };
      this.commit();
    });
    const amountField = this.amountField(envelope, index);
    const wishField = this.wishField(envelope, index);
    card.append(head, label, amountField, wishField);
    return card;
  }

  private amountField(envelope: Envelope, index: number): HTMLLabelElement {
    const { wrapper, control } = input('Số tiền (VND)', 'number', String(envelope.amount));
    wrapper.className = 'field';
    control.min = '0';
    control.max = '100000000';
    control.step = '1000';
    control.addEventListener('input', () => {
      const next = [...this.draft.envelopes];
      next[index] = { ...envelope, amount: Number(control.value) || 0 };
      this.draft = { ...this.draft, envelopes: next };
      this.updateBudgetOnly();
    });
    control.addEventListener('blur', () => this.commitAmount(control, index));
    control.addEventListener('change', () => this.commitAmount(control, index));
    return wrapper;
  }

  private commitAmount(control: HTMLInputElement, index: number): void {
    const current = this.draft.envelopes[index];
    if (!current) return;
    const amount = parseAmount(control.value);
    control.value = String(amount);
    this.draft.envelopes[index] = { ...current, amount };
    this.commit();
  }

  private wishField(envelope: Envelope, index: number): HTMLLabelElement {
    const label = element('label', 'field');
    label.append(element('span', '', 'Lời chúc'));
    const textarea = element('textarea');
    textarea.maxLength = 140;
    textarea.value = envelope.wish;
    textarea.addEventListener('blur', () => this.commitWish(textarea, index));
    textarea.addEventListener('change', () => this.commitWish(textarea, index));
    label.append(textarea);
    return label;
  }

  private commitWish(control: HTMLTextAreaElement, index: number): void {
    const current = this.draft.envelopes[index];
    if (!current) return;
    this.draft.envelopes[index] = { ...current, wish: sanitizeText(control.value, 140) };
    this.commit();
  }


  private textField(labelText: string, value: string, max: number, onCommit: (value: string) => void): HTMLLabelElement {
    const { wrapper, control } = input(labelText, 'text', value);
    wrapper.className = 'field';
    control.maxLength = max;
    control.addEventListener('blur', () => onCommit(sanitizeText(control.value, max)));
    control.addEventListener('change', () => onCommit(sanitizeText(control.value, max)));
    return wrapper;
  }

  private action(label: string, iconName: IconName, handler: () => void, className = '', trailingIcon = false): HTMLButtonElement {
    const buttonElement = button('', className ? `button ${className}` : 'button');
    const svg = icon(iconName);
    const text = element('span', '', label);
    if (trailingIcon) {
      buttonElement.append(text, svg);
    } else {
      buttonElement.append(svg, text);
    }
    buttonElement.addEventListener('click', handler);
    return buttonElement;
  }

  private updateBudgetOnly(): void {
    const total = this.draft.envelopes.reduce((sum, envelope) => sum + envelope.amount, 0);
    const totalLabel = this.footer.querySelector<HTMLElement>('.budget-display strong');
    if (totalLabel) totalLabel.textContent = formatVnd(total);
  }

  private commit(): void {
    this.actions.commit(structuredClone(this.draft));
  }
}
