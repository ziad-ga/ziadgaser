<script lang="ts">
  import type { ProjectData, SectionData } from '../../lib/view';
  import SectionHeader from './SectionHeader.svelte';
  import ProjectCard from './ProjectCard.svelte';

  let { section, projects }: { section: SectionData; projects: ProjectData[] } = $props();
</script>

<SectionHeader {section} />

<!-- A plain grid, not the professional view's scroll rail. The reference
     retro design lays campaigns out as a stage-select board, and it shipped
     carousel arrows that could not move a grid — so they are gone rather
     than left as dead controls. -->
<ul class="grid grid-cols-1 gap-8 pt-4 md:grid-cols-2 lg:grid-cols-3">
  {#each projects as project (project.id)}
    <li class="contents">
      <ProjectCard {project} />
    </li>
  {/each}
</ul>
