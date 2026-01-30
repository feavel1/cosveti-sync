<script lang="ts">
	import { useTiptapSync } from '$lib/index.js';
	import { api } from '$convex/_generated/api.js';
	import type { ConvexClient } from 'convex/browser';
	import { useConvexClient } from 'convex-svelte';
	import Editor from './Editor.svelte';

	// I left the convex client setup outside of the package because
	// some might not be using the convex-svelte package to setup their client.

	const convex: ConvexClient = useConvexClient();

	const { isSyncEnabled, extension, isLoading, initialContent, create } = $derived(
		useTiptapSync(api.tiptapSyncSvelte, 'test-doc-id')
	);

	let editor = $state<Editor>();
</script>

<h1>Welcome to your library project</h1>
<p>Create your package using @sveltejs/package and preview/showcase your work with SvelteKit</p>
<p>Visit <a href="https://svelte.dev/docs/kit">svelte.dev/docs/kit</a> to read the documentation</p>

{#if $isLoading}
	Loading...
{:else if !$initialContent}
	<button
		onclick={() => {
			create({ type: 'doc', content: [] });
		}}
		>Create doc
	</button>
{:else if $extension != undefined}
	<div class="py-4 text-center text-xl font-bold">
		Shadcn Example
		<button
			onclick={() => {
				isSyncEnabled.update((n) => !n);
				console.log($isSyncEnabled);
			}}
		>
			{#if $isSyncEnabled}Pause Sync{:else}Resume Sync{/if}
		</button>
		<div class="z-50 mt-12 size-full w-screen rounded-md border border-dashed bg-background">
			<Editor
				class="h-120 max-h-screen overflow-y-scroll pr-2 pl-6"
				additionalExtensions={$extension}
				content={$initialContent}
				bind:editor
			/>
		</div>
	</div>
{/if}
