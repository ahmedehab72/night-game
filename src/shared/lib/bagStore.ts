import { useSyncExternalStore } from 'react';
import { getItem } from '../data/catalog';

/**
 * Cart store (games and bundles). State lives in localStorage so the bag
 * survives reloads and page changes.
 */
export interface BagLine {
  slug: string;
  qty: number;
}

const KEY = 'gn-bag-v1';
const MAX_QTY = 9;

function load(): BagLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((l) => l && typeof l.slug === 'string' && getItem(l.slug) && Number.isInteger(l.qty) && l.qty > 0)
      .map((l) => ({ slug: l.slug, qty: Math.min(MAX_QTY, l.qty) }));
  } catch {
    return [];
  }
}

let lines: BagLine[] = load();
const listeners = new Set<() => void>();

function commit(next: BagLine[]) {
  lines = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    /* private mode / quota: the bag still works for this session */
  }
  listeners.forEach((l) => l());
}

export const bag = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  getSnapshot: () => lines,
  add(slug: string, qty = 1) {
    if (!getItem(slug)) return;
    const found = lines.find((l) => l.slug === slug);
    commit(
      found
        ? lines.map((l) => (l.slug === slug ? { ...l, qty: Math.min(MAX_QTY, l.qty + qty) } : l))
        : [...lines, { slug, qty: Math.min(MAX_QTY, qty) }]
    );
  },
  setQty(slug: string, qty: number) {
    commit(
      qty <= 0
        ? lines.filter((l) => l.slug !== slug)
        : lines.map((l) => (l.slug === slug ? { ...l, qty: Math.min(MAX_QTY, qty) } : l))
    );
  },
  remove(slug: string) {
    commit(lines.filter((l) => l.slug !== slug));
  },
  clear() {
    commit([]);
  },
};

export const bagCount = (l: BagLine[]) => l.reduce((n, x) => n + x.qty, 0);
export const bagSubtotal = (l: BagLine[]) =>
  l.reduce((sum, x) => sum + x.qty * (getItem(x.slug)?.price ?? 0), 0);

export function useBag() {
  return useSyncExternalStore(bag.subscribe, bag.getSnapshot, bag.getSnapshot);
}

/* ---------- Drawer open/close (shared by the nav and every "add" button) ---------- */
let drawerOpen = false;
const uiListeners = new Set<() => void>();
const setDrawer = (v: boolean) => {
  if (drawerOpen === v) return;
  drawerOpen = v;
  uiListeners.forEach((l) => l());
};

export const bagDrawer = {
  open: () => setDrawer(true),
  close: () => setDrawer(false),
  subscribe(cb: () => void) {
    uiListeners.add(cb);
    return () => {
      uiListeners.delete(cb);
    };
  },
  getSnapshot: () => drawerOpen,
};

export function useBagDrawer() {
  return useSyncExternalStore(bagDrawer.subscribe, bagDrawer.getSnapshot, bagDrawer.getSnapshot);
}
