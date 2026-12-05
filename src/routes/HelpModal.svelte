<script lang="ts">
	import { fade, scale } from 'svelte/transition';

	let { onClose = (() => {}) as () => void } = $props();

	function handleKeyup(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			onClose();
		}
	}
</script>

<svelte:window on:keyup={handleKeyup} />

<div class="help-modal">
	<div class="help" transition:scale={{ duration: 150 }}>
		<h2>Make your reMarkable Bible</h2>
		<p>
			Use the settings panel to choose the edition, how the text looks and how pages
			break. The preview updates after each change. The page address keeps your settings,
			so you can share it.
		</p>
		<p>
			The scripture text comes unchanged from eBible.org. Settings change only how it
			looks, never the words.
		</p>
		<p>
			To make the PDF, click "Print to PDF" and use Chrome's print dialog. Choose "Save as
			PDF", set Margins to "None" and turn on "Background graphics". The whole Bible is
			well over 1,000 pages, so saving takes a while.
		</p>
		<div class="actions">
			<button onclick={onClose}>Get Started</button>
		</div>
	</div>
	<div class="help-bg" transition:fade={{ duration: 150 }}></div>
</div>

<style lang="scss">
	.help-modal {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
		.help {
			background-color: white;
			padding: 2rem 2rem 1rem;
			border-radius: 30px;
			max-width: min(100vw, 550px);
			max-height: 90vh;
			width: 100%;
			position: relative;
			z-index: 100;
			overflow-y: scroll;
			overflow-x: hidden;
			@include scrollbar;
			&::-webkit-scrollbar-track-piece:start {
				margin-top: 30px;
			}
			&::-webkit-scrollbar-track-piece:end {
				margin-bottom: 30px;
			}
			h2 {
				margin: 0 0 1rem;
				font-size: 2em;
			}
			p {
				margin: 0.5rem 0;
			}
			.actions {
				position: sticky;
				bottom: -1rem;
				background-color: white;
				margin-top: 1rem;
				padding: 1rem 0;
			}
			button {
				width: 100%;
				padding: 1rem;
				font-size: 1.5em;
				background-color: #333333;
				color: white;
				border-radius: 999px;
				&:hover {
					background-color: #000000;
				}
			}
		}
		.help-bg {
			position: absolute;
			top: 0;
			left: 0;
			width: 100%;
			height: 100%;
			z-index: 0;
			background-color: rgba(0, 0, 0, 0.75);
			@supports (backdrop-filter: blur(10px)) {
				background-color: rgba(0, 0, 0, 0.35);
				backdrop-filter: blur(10px);
			}
		}
	}
</style>
