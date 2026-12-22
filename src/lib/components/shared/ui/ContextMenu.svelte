<script module lang="ts">
  export interface MenuItem {
    label:      string;
    icon?:      any;
    onClick:    () => void;
    danger?:    boolean;
    disabled?:  boolean;
    separator?: never;
    children?:  MenuEntry[];
  }
  export interface MenuSeparator { separator: true }
  export type MenuEntry = MenuItem | MenuSeparator;
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { nextMenuItemIndex } from "#lib/core/ui/menuNavigation.ts";

  interface Props {
    x:       number;
    y:       number;
    items:   MenuEntry[];
    scrollable?: boolean;
    onClose: () => void;
  }

  let { x, y, items, scrollable = false, onClose }: Props = $props();

  let focused  = $state(-1);
  let el       = $state<HTMLDivElement | undefined>(undefined);
  let measured = $state(false);
  let maxMenuHeight = $state(0);
  let pos      = $state({ left: 0, top: 0 });
  let subOpen  = $state(-1);
  let subEls   = $state<(HTMLDivElement | null)[]>([]);
  let subFocused = $state(-1);
  let previousFocus: HTMLElement | null = null;

  const actionable = $derived(
    items
      .map((_, i) => i)
      .filter((i) => !("separator" in items[i]) && !(items[i] as MenuItem).disabled)
  );

  $effect(() => { if (actionable.length && focused === -1) focused = actionable[0]; });

  function getZoom(): number {
    const raw = parseFloat(document.documentElement.style.zoom || "1") || 1;
    return raw > 10 ? raw / 100 : raw;
  }

  // Moved to the body, so a transformed or unzoomed ancestor can't shift or shrink it.
  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return { destroy() { node.remove(); } };
  }

  $effect(() => {
    if (!el) return;
    let frame = 0;

    const updatePosition = () => {
      const zoom = getZoom();
      const vw = window.innerWidth / zoom;
      const vh = window.innerHeight / zoom;
      const sx = x / zoom;
      const sy = y / zoom;
      maxMenuHeight = Math.max(80, vh - 8);

      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!el) return;
        const menuW = el.offsetWidth;
        const menuH = el.offsetHeight;
        pos = {
          left: Math.max(4, sx + menuW > vw ? sx - menuW : sx),
          top: Math.max(4, sy + menuH > vh ? sy - menuH : sy),
        };
        measured = true;
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", updatePosition);
    };
  });

  $effect(() => {
    if (subOpen < 0) return;
    const sub = subEls[subOpen];
    if (!sub) return;
    requestAnimationFrame(() => {
      const zoom = getZoom();
      const vw   = window.innerWidth / zoom;
      const rect = sub.getBoundingClientRect();
      if (rect.right / zoom > vw) sub.classList.add("sub-flip");
      else sub.classList.remove("sub-flip");
    });
  });

  function mainButton(index: number): HTMLButtonElement | null {
    return el?.querySelector<HTMLButtonElement>(`[data-menu-item-index="${index}"]`) ?? null;
  }

  function focusMain(index: number): void {
    if (index < 0) {
      focused = -1;
      requestAnimationFrame(() => el?.focus());
      return;
    }
    focused = index;
    subFocused = -1;
    requestAnimationFrame(() => mainButton(index)?.focus());
  }

  function submenuButtons(): HTMLButtonElement[] {
    const submenu = subOpen >= 0 ? subEls[subOpen] : null;
    return submenu ? Array.from(submenu.querySelectorAll<HTMLButtonElement>(".item:not(:disabled)")) : [];
  }

  function focusSubmenu(index: number): void {
    const buttons = submenuButtons();
    if (!buttons.length) return;
    subFocused = index;
    requestAnimationFrame(() => buttons[subFocused]?.focus());
  }

  function openSubmenu(index: number, moveFocus: boolean): void {
    const item = items[index];
    if (!item || "separator" in item || !item.children?.length) return;
    focused = index;
    subOpen = index;
    subFocused = -1;
    if (moveFocus) requestAnimationFrame(() => focusSubmenu(0));
  }

  function closeMenu(restoreFocus = true): void {
    const target = previousFocus;
    onClose();
    if (restoreFocus && target?.isConnected) {
      requestAnimationFrame(() => {
        if (target.isConnected) target.focus();
      });
    }
  }

  onMount(() => {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => {
      if (actionable.length) focusMain(actionable[0]);
      else el?.focus();
    });
    return () => cancelAnimationFrame(frame);
  });

  function onMouseDown(e: MouseEvent) {
    const inMain = el?.contains(e.target as Node);
    const inSub  = subOpen >= 0 && subEls[subOpen]?.contains(e.target as Node);
    if (!inMain && !inSub) closeMenu(false);
  }

  function onTouchStartOutside(e: TouchEvent) {
    const inMain = el?.contains(e.target as Node);
    const inSub  = subOpen >= 0 && subEls[subOpen]?.contains(e.target as Node);
    if (!inMain && !inSub) closeMenu(false);
  }

  function onFocusIn(e: FocusEvent) {
    if (!el?.contains(e.target as Node)) closeMenu(false);
  }

  function onKey(e: KeyboardEvent) {
    if (!el?.contains(document.activeElement)) return;
    const activeSubmenu = subOpen >= 0 && !!subEls[subOpen]?.contains(document.activeElement);
    const mainKeys = ["ArrowDown", "ArrowUp", "Home", "End"];

    if (e.key === "Escape") {
      e.stopPropagation();
      if (activeSubmenu || subOpen >= 0) {
        const parent = subOpen;
        subOpen = -1;
        focusMain(parent);
      } else if (el?.contains(document.activeElement)) {
        closeMenu();
      }
      return;
    }

    if (activeSubmenu) {
      if (mainKeys.includes(e.key)) {
        e.preventDefault();
        const buttons = submenuButtons();
        const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = e.key === "Home"
          ? 0
          : e.key === "End"
            ? buttons.length - 1
            : nextMenuItemIndex(current, buttons.map((_, index) => index), e.key === "ArrowDown" ? 1 : -1);
        focusSubmenu(next);
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const parent = subOpen;
        subOpen = -1;
        focusMain(parent);
      }
      return;
    }

    if (mainKeys.includes(e.key)) {
      e.preventDefault();
      const next = e.key === "Home"
        ? actionable[0] ?? -1
        : e.key === "End"
          ? actionable[actionable.length - 1] ?? -1
          : nextMenuItemIndex(focused, actionable, e.key === "ArrowDown" ? 1 : -1);
      focusMain(next);
      return;
    }

    if (e.key === "ArrowLeft" && subOpen >= 0) {
      e.preventDefault();
      const parent = subOpen;
      subOpen = -1;
      focusMain(parent);
      return;
    }

    if (e.key === "ArrowRight" && focused >= 0) {
      const item = items[focused];
      if (item && !("separator" in item) && item.children?.length) {
        e.preventDefault();
        openSubmenu(focused, true);
      }
    }
  }

  $effect(() => {
    document.addEventListener("mousedown",  onMouseDown,         true);
    document.addEventListener("touchstart", onTouchStartOutside, true);
    document.addEventListener("keydown",    onKey,               true);
    document.addEventListener("focusin",     onFocusIn,           true);
    return () => {
      document.removeEventListener("mousedown",  onMouseDown,         true);
      document.removeEventListener("touchstart", onTouchStartOutside, true);
      document.removeEventListener("keydown",    onKey,               true);
      document.removeEventListener("focusin",     onFocusIn,           true);
    };
  });
</script>

<div bind:this={el} use:portal class="menu" class:scrollable role="menu" tabindex="-1"
  style="left:{pos.left}px;top:{pos.top}px;visibility:{measured ? 'visible' : 'hidden'};--context-menu-max-height:{maxMenuHeight}px"
  oncontextmenu={(e) => e.preventDefault()}>
  {#each items as item, i}
    {#if "separator" in item}
      <div class="sep"></div>
    {:else}
      {@const mi = item as MenuItem}
      {@const hasSub = !!mi.children?.length}
      <div class="item-wrap">
        <button
          class="item"
          class:danger={mi.danger}
          class:disabled={mi.disabled}
          class:focused={focused === i}
          class:has-sub={hasSub}
          data-menu-item-index={i}
          role="menuitem"
          aria-haspopup={hasSub ? "menu" : undefined}
          aria-expanded={hasSub ? subOpen === i : undefined}
          disabled={mi.disabled}
          onclick={() => {
            if (mi.disabled) return;
            if (hasSub) {
              if (subOpen === i) { subOpen = -1; focusMain(i); }
              else openSubmenu(i, true);
              return;
            }
            mi.onClick(); closeMenu();
          }}
          onfocus={() => { focused = i; }}
          onmouseenter={() => { if (!mi.disabled) { focused = i; subOpen = hasSub ? i : -1; } }}
        >
          <span class="icon" class:icon-danger={mi.danger}>
            {#if mi.icon}<mi.icon size={13} weight="light" />{/if}
          </span>
          <span class="label">{mi.label}</span>
          {#if hasSub}<span class="sub-arrow">›</span>{/if}
        </button>
        {#if hasSub && subOpen === i}
          <div bind:this={subEls[i]} class="menu submenu" role="menu" tabindex="-1" aria-label={mi.label}
            onmouseenter={() => { subOpen = i; }}>
            {#each mi.children as child}
              {#if "separator" in child}
                <div class="sep"></div>
              {:else}
                {@const sc = child as MenuItem}
                {@const subIndex = mi.children!.slice(0, mi.children!.indexOf(child)).filter(entry => !("separator" in entry) && !(entry as MenuItem).disabled).length}
                <button
                  class="item"
                  role="menuitem"
                  data-submenu-action-index={subIndex}
                  class:danger={sc.danger}
                  class:disabled={sc.disabled}
                  disabled={sc.disabled}
                  onclick={() => { if (!sc.disabled) { sc.onClick(); closeMenu(); } }}
                  onfocus={() => { subFocused = subIndex; }}
                >
                  <span class="icon" class:icon-danger={sc.danger}>
                    {#if sc.icon}<sc.icon size={13} weight="light" />{/if}
                  </span>
                  <span class="label">{sc.label}</span>
                </button>
              {/if}
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .menu {
    position: fixed; z-index: var(--z-popover);
    background: var(--bg-raised); border: 1px solid var(--border-base);
    border-radius: var(--radius-lg); padding: var(--sp-1); min-width: 190px;
    box-shadow: 0 0 0 1px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.35), 0 16px 40px rgba(0,0,0,0.25);
    animation: scaleIn 0.1s ease both; transform-origin: top left;
  }
  .menu.scrollable {
    max-height: var(--context-menu-max-height, calc(100vh - 8px));
    max-width: min(360px, calc(100vw - 16px));
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--border-strong) transparent;
  }
  .menu.scrollable .label { min-width: 0; overflow-wrap: anywhere; }
  .menu.scrollable::-webkit-scrollbar { width: 7px; }
  .menu.scrollable::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 7px; }

  .item-wrap { position: relative; }
  .submenu {
    position: absolute;
    left: 100%;
    top: 0;
    z-index: 1;
    animation: scaleIn 0.08s ease both;
    transform-origin: top left;
  }
  :global(.submenu.sub-flip) {
    left: auto;
    right: 100%;
    transform-origin: top right;
  }
  .item {
    display: flex; align-items: center; gap: var(--sp-2);
    width: 100%; padding: 5px var(--sp-2); border-radius: var(--radius-md);
    font-size: var(--text-sm); color: var(--text-secondary);
    text-align: left; cursor: pointer; background: none; border: none; outline: none;
    transition: background var(--t-fast), color var(--t-fast);
    position: relative;
  }
  .item:hover:not(.disabled), .item.focused:not(.disabled) { background: var(--bg-overlay); color: var(--text-primary); }
  .item.danger { color: var(--color-error); }
  .item.danger:hover:not(.disabled), .item.danger.focused:not(.disabled) { background: var(--color-error-bg); }
  .item:focus-visible:not(.disabled) { outline: 2px solid var(--accent); outline-offset: -2px; }
  .item.disabled { opacity: 0.3; cursor: default; pointer-events: none; }
  .icon { display: flex; align-items: center; justify-content: center; width: 18px; height: 18px; flex-shrink: 0; color: var(--text-faint); border-radius: var(--radius-sm); }
  .icon-danger { color: var(--color-error); opacity: 0.7; }
  .label { flex: 1; line-height: 1.3; }
  .sub-arrow { font-size: 14px; color: var(--text-faint); line-height: 1; margin-left: auto; padding-left: var(--sp-1); }
  .sep { height: 1px; background: var(--border-dim); margin: 3px var(--sp-1); }

  @keyframes scaleIn { from { opacity: 0; transform: scale(0.97) } to { opacity: 1; transform: scale(1) } }
</style>