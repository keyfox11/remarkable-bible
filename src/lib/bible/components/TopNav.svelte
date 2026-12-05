<script lang="ts">
	import HomeIcon from '~icons/material-symbols-light/home-rounded';

	let { crumbs = [] as { label: string; href: string }[] } = $props();
</script>

<nav>
	<ol class="breadcrumbs">
		<li>
			<a href="#contents" class="home" aria-label="Contents">
				<HomeIcon width="1.35rem" height="1.35rem" />
			</a>
		</li>
		{#each crumbs as crumb (crumb.href)}
			<li><a href={crumb.href}>{crumb.label}</a></li>
		{/each}
	</ol>
</nav>

<style lang="scss">
	:global(main.side-nav-right) nav {
		padding: 0 var(--sidenav-width) 0 0;
	}
	nav {
		display: flex;
		align-items: center;
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: var(--topnav-height);
		padding: 0 0 0 var(--sidenav-width);
		font-family: var(--nav-font), sans-serif;
	}
	ol.breadcrumbs {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		height: 100%;
		font-size: 1.2em;
		li {
			display: flex;
			align-items: center;
			height: 100%;
			&:not(:last-child)::after {
				content: '/';
				color: var(--text-low);
				font-size: 0.8em;
				opacity: 0.8;
			}
			&:first-child a {
				padding-left: 1rem;
			}
			&:last-child a {
				color: var(--text-high);
			}
		}
		a {
			font-size: 1em;
			color: var(--text);
			padding: 0 0.35rem;
			line-height: 1;
			text-decoration: none;
			&.home {
				display: flex;
				height: 100%;
				align-items: center;
				color: var(--text-low);
			}
		}
	}
</style>
