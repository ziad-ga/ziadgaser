<script lang="ts">
  import { ICON_VIEWBOX, icons, type IconName } from '../lib/icons';

  let {
    name,
    class: className = '',
    label,
  }: { name: IconName; class?: string; label?: string } = $props();

  const body = $derived(icons[name]);
</script>

<svg
  viewBox={ICON_VIEWBOX}
  class={className}
  role={label ? 'img' : 'presentation'}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
  focusable="false">{@html body}</svg
>
