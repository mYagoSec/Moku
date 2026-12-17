<script lang="ts">
  import type { FilterNode } from "#lib/server-adapters/types.ts";
  import { t } from "#lib/i18n/index.svelte.ts";

  interface Props { nodes: FilterNode[]; onChange: (nodes: FilterNode[]) => void }
  let { nodes, onChange }: Props = $props();

  function patchAtPath(list: FilterNode[], path: number[], update: (node: FilterNode) => FilterNode): FilterNode[] {
    const [head, ...tail] = path;
    return list.map((node, index) => {
      if (index !== head) return node;
      if (!tail.length) return update(node);
      if (node.__typename !== "GroupFilter") return node;
      return { ...node, children: patchAtPath(node.children, tail, update) };
    });
  }
  function patch(path: number[], update: (node: FilterNode) => FilterNode) {
    onChange(patchAtPath(nodes, path, update));
  }
  function valueOf(event: Event): string {
    return (event.currentTarget as HTMLInputElement | HTMLSelectElement).value;
  }
</script>

{#snippet renderNodes(items: FilterNode[], prefix: number[])}
  {#each items as node, index (prefix.join(".") + "." + index + "." + node.__typename + "." + node.name)}
    {@const path = [...prefix, index]}
    {#if node.__typename === "HeaderFilter"}
      <div class="filterHeader">{node.name}</div>
    {:else if node.__typename === "SeparatorFilter"}
      <div class="filterSeparator"></div>
    {:else if node.__typename === "GroupFilter"}
      <details class="filterGroup" open>
        <summary>{node.name || t("browse.source.moreFilters")}</summary>
        <div class="filterChildren">{@render renderNodes(node.children, path)}</div>
      </details>
    {:else if node.__typename === "SelectFilter"}
      <label class="filterControl">
        <span class="filterName">{node.name}</span>
        <select value={node.state} onchange={(event) => patch(path, (current) => current.__typename === "SelectFilter" ? { ...current, state: Number(valueOf(event)) } : current)}>
          {#each node.values as option, optionIndex}<option value={optionIndex}>{option}</option>{/each}
        </select>
      </label>
    {:else if node.__typename === "TextFilter"}
      <label class="filterControl">
        <span class="filterName">{node.name}</span>
        <input type="text" value={node.state} oninput={(event) => patch(path, (current) => current.__typename === "TextFilter" ? { ...current, state: valueOf(event) } : current)} />
      </label>
    {:else if node.__typename === "CheckBoxFilter"}
      <label class="filterCheckbox">
        <input type="checkbox" checked={node.state} onchange={(event) => patch(path, (current) => current.__typename === "CheckBoxFilter" ? { ...current, state: (event.currentTarget as HTMLInputElement).checked } : current)} />
        <span>{node.name}</span>
      </label>
    {:else if node.__typename === "TriStateFilter"}
      <label class="filterControl">
        <span class="filterName">{node.name}</span>
        <select value={node.state} onchange={(event) => patch(path, (current) => current.__typename === "TriStateFilter" ? { ...current, state: Number(valueOf(event)) } : current)}>
          <option value={0}>{t("browse.source.filterIgnore")}</option><option value={1}>{t("browse.source.filterInclude")}</option><option value={2}>{t("browse.source.filterExclude")}</option>
        </select>
      </label>
    {:else if node.__typename === "SortFilter"}
      <div class="filterControl">
        <span class="filterName">{node.name}</span>
        <div class="sortControl">
          <select value={node.hasState ? (node.index ?? -1) : -1} onchange={(event) => {
            const selected = Number(valueOf(event));
            patch(path, (current) => current.__typename === "SortFilter"
              ? { ...current, hasState: selected >= 0, index: selected >= 0 ? selected : null, ascending: selected >= 0 ? (current.ascending ?? true) : null }
              : current);
          }}>
            <option value={-1}>{t("browse.source.defaultSort")}</option>
            {#each node.values as option, optionIndex}<option value={optionIndex}>{option}</option>{/each}
          </select>
          {#if node.hasState}
            <button type="button" class="sortDirection" onclick={() => patch(path, (current) => current.__typename === "SortFilter" ? { ...current, ascending: !(current.ascending ?? true) } : current)} title={t("browse.source.toggleSortDirection")}>
              {(node.ascending ?? true) ? "↑" : "↓"}
            </button>
          {/if}
        </div>
      </div>
    {/if}
  {/each}
{/snippet}

<div class="filterTree">{@render renderNodes(nodes, [])}</div>

<style>
  .filterTree { display: flex; flex-direction: column; gap: 7px; }
  .filterHeader { padding-top: 5px; color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); font-weight: var(--weight-semibold); letter-spacing: var(--tracking-wider); text-transform: uppercase; }
  .filterSeparator { height: 1px; margin: 3px 0; background: var(--border-dim); }
  .filterGroup { border: 1px solid var(--border-dim); border-radius: var(--radius-md); padding: 7px 9px; }
  .filterGroup > summary { color: var(--text-secondary); font-family: var(--font-ui); font-size: var(--text-xs); font-weight: var(--weight-medium); cursor: pointer; }
  .filterChildren { display: flex; flex-direction: column; gap: 7px; padding: 9px 0 0 9px; margin-top: 7px; border-top: 1px solid var(--border-dim); }
  .filterControl { display: grid; grid-template-columns: minmax(120px, 1fr) minmax(150px, 1.3fr); align-items: center; gap: 12px; min-width: 0; }
  .filterName { overflow: hidden; color: var(--text-muted); font-size: var(--text-xs); text-overflow: ellipsis; }
  .filterControl input[type="text"], .filterControl select, .sortControl select { min-width: 0; width: 100%; padding: 6px 8px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-primary); font: inherit; font-size: var(--text-xs); }
  .filterControl input:focus, .filterControl select:focus, .sortControl select:focus { outline: none; border-color: var(--border-strong); }
  .filterCheckbox { display: flex; align-items: center; gap: 8px; color: var(--text-muted); font-size: var(--text-xs); cursor: pointer; }
  .filterCheckbox input { accent-color: var(--accent); }
  .sortControl { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .sortDirection { flex: 0 0 30px; height: 29px; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-primary); cursor: pointer; }
</style>
