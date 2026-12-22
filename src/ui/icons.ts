import {
  createElement,
  Sprout,
  Settings2,
  ArrowRight,
  RotateCcw,
  Copy,
  Check,
  Share2,
  Download,
  Shuffle,
  WandSparkles,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  History,
  Trash2,
  Plus,
  X,
} from 'lucide';
import type { IconNode } from 'lucide';

export type IconName =
  | 'Plus'
  | 'Trash2'
  | 'Shuffle'
  | 'WandSparkles'
  | 'VolumeX'
  | 'Volume2'
  | 'Maximize2'
  | 'Minimize2'
  | 'History'
  | 'Copy'
  | 'Check'
  | 'Share2'
  | 'Download'
  | 'Settings2'
  | 'Sprout'
  | 'ArrowRight'
  | 'RotateCcw'
  | 'X';

const icons: Record<IconName, IconNode> = {
  Plus,
  Trash2,
  Shuffle,
  WandSparkles,
  VolumeX,
  Volume2,
  Maximize2,
  Minimize2,
  History,
  Copy,
  Check,
  Share2,
  Download,
  Settings2,
  Sprout,
  ArrowRight,
  RotateCcw,
  X,
};

export function icon(name: IconName, label?: string): SVGSVGElement {
  const svg = createElement(icons[name], {
    width: 18,
    height: 18,
    stroke: 'currentColor',
    'stroke-width': 1.75,
    ...(label ? { 'aria-label': label } : { 'aria-hidden': 'true' }),
  });
  svg.setAttribute('focusable', 'false');
  return svg as SVGSVGElement;
}
