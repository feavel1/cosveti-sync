<script lang="ts">
	// this is just a demo,
	// I suggest go with prebuilt tiptap editors for svelte like Edra or ShadEditor

	import { onMount, onDestroy } from 'svelte';
	import { Editor } from '@tiptap/core';

	let {
		editor = $bindable(),
		editable = true,
		content,
		class: className,
		additionalExtensions
	} = $props();

	onMount(() => {
		editor = new Editor({
			extensions: [
				// your extentions
				additionalExtensions
			],
			content,
			editable
		});
	});
	onDestroy(() => {
		editor?.destroy();
	});
</script>

<div bind:this={editor} role="button" tabindex="0" class={className}></div>
