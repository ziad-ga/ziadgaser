<script lang="ts">
  // Ported from nourgaser2.0, minus the `swatch-row` and `neofetch` kinds
  // (that project's theme catalog and neofetch command are out of scope), plus
  // a `dim` kind for the help footer and other asides.
  import type { TermLine } from '../../lib/ngxos/core/registry';

  let { line }: { line: TermLine } = $props();
</script>

{#if line.kind === 'plain'}
  <p class="ngx-line ngx-line--plain">{line.text}</p>
{:else if line.kind === 'accent'}
  <p class="ngx-line ngx-line--accent">{line.text}</p>
{:else if line.kind === 'error'}
  <p class="ngx-line ngx-line--error">{line.text}</p>
{:else if line.kind === 'dim'}
  <p class="ngx-line ngx-line--dim">{line.text}</p>
{:else if line.kind === 'ascii'}
  <pre class="ngx-line ngx-line--ascii">{line.text}</pre>
{:else if line.kind === 'kv'}
  <p class="ngx-line ngx-line--kv">
    <span class="ngx-kv-key">{line.key}</span><span class="ngx-kv-value">{line.value}</span>
  </p>
{/if}

<style>
  .ngx-line {
    margin: 0;
    padding: 2px 0;
    white-space: pre-wrap;
    word-break: break-word;
    line-height: var(--term-leading);
  }

  .ngx-line--plain {
    color: var(--term-text);
  }

  .ngx-line--accent {
    color: var(--term-text-accent);
  }

  .ngx-line--error {
    color: var(--term-text-error);
  }

  .ngx-line--dim {
    color: var(--term-text-dim);
  }

  /* `ascii` carries preformatted blocks — script sources, banners, boot
     logs — so it must not wrap the way the prose kinds do. */
  .ngx-line--ascii {
    color: var(--term-text-accent);
    font-family: inherit;
    white-space: pre;
    overflow-x: auto;
    margin: 0;
  }

  .ngx-line--kv {
    display: flex;
    gap: var(--term-space-2);
    color: var(--term-text);
  }

  .ngx-kv-key {
    color: var(--term-text-accent);
    flex-shrink: 0;
  }
</style>
