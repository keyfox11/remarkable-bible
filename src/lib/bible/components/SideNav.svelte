<script lang="ts">
	import { PAGE } from '../document';

	let {
		bookCode = '',
		chapters = [] as number[],
		/** How chapters are numbered in print, when it differs. */
		names = {} as Record<number, string>,
		active = null as number | null,
		left = true,
	} = $props();

	/** Tab height: 0.75rem padding above and below plus a 1.5rem line, at 16px. */
	const TAB_HEIGHT = 48;
	// On the left, the top of the bar stays empty for the reMarkable's menu button.
	// On the right, the tabs can start at the top.
	const capacity = $derived(
		Math.floor((PAGE.height - (left ? PAGE.sideNav : 0)) / TAB_HEIGHT),
	);

	// Up to 5 chapters before the current one, then as many after as fit.
	const tabs = $derived.by(() => {
		const index = active === null ? 0 : Math.max(0, chapters.indexOf(active));
		const start = Math.max(0, index - 5);
		return chapters.slice(start, start + capacity);
	});
</script>

<nav>
	<ol class="tabs">
		{#each tabs as chapter (chapter)}
			<li>
				<a href="#{bookCode}-{chapter}" class:active={chapter === active}>
					{names[chapter] ?? chapter}
				</a>
			</li>
		{/each}
	</ol>
</nav>

<style lang="scss">
	nav {
		display: flex;
		align-items: center;
		flex-direction: column;
		position: absolute;
		top: 0;
		left: 0;
		bottom: 0;
		width: var(--sidenav-width);
		padding: var(--sidenav-width) 0 0;
		background-color: var(--nav-bg);
		font-family: var(--nav-font), sans-serif;
	}
	:global(main.side-nav-right) nav {
		left: auto;
		right: 0;
		padding-top: 0;
	}
	ol {
		list-style: none;
		padding: 0;
		width: 100%;
		margin: 0;
	}
	li {
		padding: 0 0 0 2px;
		margin: 0;
		width: 100%;
	}
	a {
		--radius: 10px;
		text-decoration: none;
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.75rem 0;
		color: var(--text-low);
		font-size: 1.1em;
		line-height: 1.5rem;
		position: relative;
		border-radius: var(--radius);
		&.active {
			background-color: var(--bg);
			color: var(--text-high);
			border-top-right-radius: 0;
			border-bottom-right-radius: 0;
			box-shadow: 1px 0 var(--bg);
			z-index: 1;
			&::before,
			&::after {
				content: '';
				height: calc(2 * var(--radius));
				width: var(--radius);
				position: absolute;
			}
			&::before {
				right: 0;
				top: calc(-2 * var(--radius));
				border-bottom-right-radius: var(--radius);
				box-shadow: var(--bg) 1px var(--radius) 0px 0px;
			}
			&::after {
				right: 0;
				bottom: calc(-2 * var(--radius));
				border-top-right-radius: var(--radius);
				box-shadow: var(--bg) 1px calc(-1 * var(--radius)) 0px 0px;
			}
		}
	}
	:global(main.side-nav-right) {
		li {
			padding: 0 2px 0 0;
		}
		a.active {
			border-top-right-radius: var(--radius);
			border-bottom-right-radius: var(--radius);
			border-top-left-radius: 0;
			border-bottom-left-radius: 0;
			box-shadow: -1px 0 var(--bg);
			&::before {
				right: unset;
				left: 0;
				border-bottom-right-radius: 0;
				border-bottom-left-radius: var(--radius);
				box-shadow: var(--bg) -1px var(--radius) 0px 0px;
			}
			&::after {
				right: unset;
				left: 0;
				border-top-right-radius: 0;
				border-top-left-radius: var(--radius);
				box-shadow: var(--bg) -1px calc(-1 * var(--radius)) 0px 0px;
			}
		}
	}
</style>
