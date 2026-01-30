<script lang="ts">
	// this is just a demo,
	// I suggest go with prebuilt tiptap editors for svelte like Edra or ShadEditor

	import { StarterKit } from '@tiptap/starter-kit';
	import BubbleMenu from '@tiptap/extension-bubble-menu';
	import { onMount, onDestroy } from 'svelte';
	import { Editor } from '@tiptap/core';

	let bubbleMenu = $state<HTMLElement>();
	let element = $state<HTMLElement>();

	let {
		editor = $bindable(),
		editable = true,
		content,
		class: className,
		additionalExtensions
	} = $props();

	onMount(() => {
		editor = new Editor({
			element: element,
			extensions: [
				StarterKit,
				BubbleMenu.configure({
					element: bubbleMenu
				}),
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

<!-- <div bind:this={editor} role="button" tabindex="0" class={className}></div> -->

<div style="position: relative" class="app {className}">
	{#if editor}
		<div class="fixed-menu">
			<button
				onclick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
				class:active={editor.isActive('heading', { level: 1 })}
			>
				H1
			</button>
			<button
				onclick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
				class:active={editor.isActive('heading', { level: 2 })}
			>
				H2
			</button>
			<button
				onclick={() => editor.chain().focus().setParagraph().run()}
				class:active={editor.isActive('paragraph')}
			>
				P
			</button>
		</div>
	{/if}

	<div bind:this={element}></div>
</div>

<style>
	button.active {
		background: black;
		color: white;
	}
</style>
