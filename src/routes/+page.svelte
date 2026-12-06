<script lang="ts">
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { slide } from 'svelte/transition';
	import SettingsIcon from '~icons/fa/cog';
	import LoadingIcon from '~icons/eos-icons/bubble-loading';
	import '$lib/bible/text.scss';
	import BiblePageView from '$lib/bible/components/BiblePageView.svelte';
	import HelpModal from './HelpModal.svelte';
	import {
		editionCharacters,
		getTranslation,
		loadEdition,
		sourceFor,
		translationGroups,
		translations,
		type LocalEdition,
	} from '$lib/bible/edition';
	import {
		buildDocument,
		PAGE,
		textMetrics,
		type BibleDocument,
	} from '$lib/bible/document';
	import {
		availableFeatures,
		BibleSettings,
		changedOptions,
		layoutOptions,
		parseOptions,
		type BibleOptions,
	} from '$lib/bible/settings.svelte';
	import {
		googleFontsURL,
		hebrewFont,
		loadFonts,
		navFonts,
		textFonts,
		titleFonts,
	} from '$lib/bible/fonts';

	const settings = new BibleSettings(parseOptions(page.url.searchParams.get('settings')));
	const options = $derived(settings.options);
	const translation = $derived(getTranslation(options.translation));
	/** What the chosen edition has: settings it cannot use are greyed out. */
	const features = $derived(availableFeatures(options));
	/** Why the chosen folder of the user's own files cannot be used, if it cannot. */
	const localError = $derived(
		(page.data.local as LocalEdition[] | undefined)?.find(
			(l) => l.id === options.translation,
		)?.error,
	);

	let showHelp = $state(page.url.searchParams.get('help') !== '0');
	let showMenu = $state(true);
	let enableHighResolution = $state(page.url.searchParams.has('highres'));

	let doc = $state.raw<BibleDocument | null>(null);
	let docOptions = $state.raw<BibleOptions | null>(null);
	let progress = $state({ label: 'Loading', done: 0, total: 1 });
	let error = $state('');
	let measure: HTMLDivElement | undefined = $state();

	const metrics = $derived(textMetrics(options));
	const fontURL = $derived(
		googleFontsURL([
			...new Set([options.textFont, options.titleFont, options.navFont, hebrewFont]),
		]),
	);

	/** Classes that turn the text options on. They change looks, never letters. */
	function flowClasses(o: BibleOptions) {
		return [
			o.justify ? 'justify' : '',
			o.addedWords === 'italic' ? 'add-italic' : '',
			o.wordsOfJesus === 'bold' ? 'wj-bold' : '',
			o.divineName === 'small-caps' ? 'nd-small-caps' : '',
		]
			.filter(Boolean)
			.join(' ');
	}

	// Keep the settings in the URL so a Bible can be shared.
	// The first run only reads the settings that came from the URL, so it skips writing.
	let urlInitialized = false;
	$effect(() => {
		const changed = changedOptions(options);
		if (!urlInitialized) {
			urlInitialized = true;
			return;
		}
		const url = new URL(document.location.href);
		if (changed) url.searchParams.set('settings', JSON.stringify(changed));
		else url.searchParams.delete('settings');
		if (url.href !== document.location.href) replaceState(url, {});
	});
	$effect(() => {
		const url = new URL(document.location.href);
		if (enableHighResolution === url.searchParams.has('highres')) return;
		if (enableHighResolution) url.searchParams.set('highres', '');
		else url.searchParams.delete('highres');
		replaceState(url, {});
	});

	// Print page size.
	$effect(() => {
		let element = document.getElementById('page-resolution-style');
		if (!element) {
			element = document.createElement('style');
			element.id = 'page-resolution-style';
			document.head.appendChild(element);
		}
		const width = enableHighResolution ? PAGE.width * 2 : PAGE.width;
		const height = enableHighResolution ? PAGE.height * 2 : PAGE.height;
		element.innerHTML = `@page {size: ${width}px ${height}px; margin: 0;}`;
	});

	// Typeset again whenever an option that affects the layout changes.
	const layoutKey = $derived(JSON.stringify(layoutOptions(options)));
	let run = 0;
	$effect(() => {
		const snapshot = JSON.parse(layoutKey) as BibleOptions;
		const container = measure;
		if (!container || showHelp) return;
		const id = ++run;
		const timer = setTimeout(async () => {
			try {
				error = '';
				progress = { label: 'Reading the source text', done: 0, total: 1 };
				const source = sourceFor(
					getTranslation(snapshot.translation),
					snapshot.apocrypha,
				);
				const edition = await loadEdition(source.id);
				if (id !== run) return;
				progress = { label: 'Loading fonts', done: 0, total: 1 };
				await loadFonts(
					snapshot.textFont,
					snapshot.titleFont,
					snapshot.navFont,
					snapshot.textSize,
					editionCharacters(edition),
				);
				if (id !== run) return;
				const result = await buildDocument(
					edition,
					snapshot,
					container,
					(label, done, total) => (progress = { label, done, total }),
					() => id !== run,
				);
				if (id !== run || !result) return;
				docOptions = snapshot;
				doc = result;
			} catch (e) {
				console.error(e);
				error = e instanceof Error ? e.message : String(e);
			}
		}, 250);
		return () => clearTimeout(timer);
	});

	const busy = $derived(
		!doc || (docOptions !== null && JSON.stringify(docOptions) !== layoutKey),
	);

	function onHelpClose() {
		showHelp = false;
		const url = new URL(document.location.href);
		url.searchParams.set('help', '0');
		replaceState(url, {});
	}
</script>

<svelte:head>
	<title>The Holy Bible · {translation.name}</title>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link rel="stylesheet" href={fontURL} />
</svelte:head>

{#if showHelp}<HelpModal onClose={onHelpClose} />{/if}

{#if showMenu}
	<div class="menu" transition:slide={{ duration: 200 }}>
		<h2>Settings</h2>
		<form onsubmit={(e) => e.preventDefault()}>
			<h3>Edition</h3>
			<fieldset>
				<label for="translation">Translation</label>
				<select id="translation" bind:value={settings.options.translation}>
					{#each translationGroups.filter( (g) => translations.some((t) => t.group === g), ) as group}
						<optgroup label={group}>
							{#each translations.filter((t) => t.group === group) as t (t.id)}
								<option value={t.id}>{t.name}</option>
							{/each}
						</optgroup>
					{/each}
				</select>
			</fieldset>
			{#if localError}
				<p class="local-error">
					bible-source/local/{translation.id.replace(/^local-/, '')}: {localError}
				</p>
			{/if}
			<div class="checkbox" class:unavailable={!features.apocrypha}>
				<input
					type="checkbox"
					id="apocrypha"
					disabled={!features.apocrypha}
					checked={translation.apocryphaAlways || settings.options.apocrypha}
					onchange={(e) => (settings.options.apocrypha = e.currentTarget.checked)} />
				<label for="apocrypha">Include the Apocrypha</label>
			</div>
			<div class="checkbox" class:unavailable={!features.frontMatter}>
				<input
					type="checkbox"
					id="frontMatter"
					disabled={!features.frontMatter}
					bind:checked={settings.options.frontMatter} />
				<label for="frontMatter">Include the edition’s preface and introduction</label>
			</div>
			<div class="checkbox" class:unavailable={!features.glossary}>
				<input
					type="checkbox"
					id="glossary"
					disabled={!features.glossary}
					bind:checked={settings.options.glossary} />
				<label for="glossary">Add the glossary and appendices at the back</label>
			</div>

			<h3>Text</h3>
			<fieldset>
				<label for="addedWords">Words added by the translators</label>
				<select
					id="addedWords"
					disabled={!features.add}
					bind:value={settings.options.addedWords}>
					<option value="italic">Italics</option>
					<option value="plain">Plain</option>
				</select>
			</fieldset>
			<fieldset>
				<label for="divineName">LORD and GOD</label>
				<select
					id="divineName"
					disabled={!features.nd}
					bind:value={settings.options.divineName}>
					<option value="small-caps">As in a printed Bible (small capitals)</option>
					<option value="source">Full capitals, as in the source</option>
				</select>
			</fieldset>
			<fieldset>
				<label for="wordsOfJesus">Words of Jesus</label>
				<select
					id="wordsOfJesus"
					disabled={!features.wj}
					bind:value={settings.options.wordsOfJesus}>
					<option value="bold">Bold</option>
					<option value="plain">Plain</option>
				</select>
			</fieldset>
			<div class="checkbox" class:unavailable={!features.headings}>
				<input
					type="checkbox"
					id="headings"
					disabled={!features.headings}
					bind:checked={settings.options.showHeadings} />
				<label for="headings">
					Show headings from the source (Psalm titles, section headings)
				</label>
			</div>
			<div class="checkbox" class:unavailable={!features.references}>
				<input
					type="checkbox"
					id="parallelRefs"
					disabled={!features.references}
					bind:checked={settings.options.parallelRefs} />
				<label for="parallelRefs">Show parallel passage references under headings</label>
			</div>
			<div class="checkbox" class:unavailable={!features.pilcrows}>
				<input
					type="checkbox"
					id="pilcrows"
					disabled={!features.pilcrows}
					bind:checked={settings.options.showPilcrows} />
				<label for="pilcrows">Show ¶ marks</label>
			</div>
			<div class="checkbox" class:unavailable={!features.footnotes}>
				<input
					type="checkbox"
					id="footnotes"
					disabled={!features.footnotes}
					bind:checked={settings.options.footnotes} />
				<label for="footnotes">Mark footnotes and print them in an appendix</label>
			</div>
			<fieldset>
				<label for="footnoteMarks">Footnote marks</label>
				<select
					id="footnoteMarks"
					disabled={!features.footnotes || !settings.options.footnotes}
					bind:value={settings.options.footnoteMarks}>
					<option value="letters">Letters (a, b, c), from each chapter</option>
					<option value="numbers">Numbers (1, 2, 3), through each book</option>
				</select>
			</fieldset>

			<h3>Layout</h3>
			<fieldset>
				<label for="verseLayout">Verses</label>
				<select id="verseLayout" bind:value={settings.options.verseLayout}>
					<option value="paragraphs">Paragraphs and poetry lines</option>
					<option value="verse-per-line">One verse per line</option>
				</select>
			</fieldset>
			<fieldset>
				<label for="pageBreaks">New page at each</label>
				<select id="pageBreaks" bind:value={settings.options.pageBreaks}>
					<option value="book">Book</option>
					<option value="chapter">Chapter</option>
				</select>
			</fieldset>
			<fieldset>
				<label for="chapterStyle">Chapter start</label>
				<select id="chapterStyle" bind:value={settings.options.chapterStyle}>
					<option value="drop-number">Large chapter number</option>
					<option value="heading">Heading line (“Chapter 4”, “Psalm 62”)</option>
				</select>
			</fieldset>
			<div class="checkbox">
				<input type="checkbox" id="justify" bind:checked={settings.options.justify} />
				<label for="justify">Line up both edges (no hyphens are added)</label>
			</div>
			<fieldset>
				<label for="textSize">Text size</label>
				<select id="textSize" bind:value={settings.options.textSize}>
					{#each [13, 14, 15, 16, 17, 18, 20] as size}
						<option value={size}>{size}px{size === 15 ? ' (default)' : ''}</option>
					{/each}
				</select>
			</fieldset>

			<h3>Fonts</h3>
			<fieldset>
				<label for="textFont">Bible text</label>
				<select id="textFont" bind:value={settings.options.textFont}>
					{#each textFonts as font}<option value={font}>{font}</option>{/each}
				</select>
			</fieldset>
			<fieldset>
				<label for="titleFont">Titles</label>
				<select id="titleFont" bind:value={settings.options.titleFont}>
					{#each titleFonts as font}<option value={font}>{font}</option>{/each}
				</select>
			</fieldset>
			<fieldset>
				<label for="navFont">Tabs</label>
				<select id="navFont" bind:value={settings.options.navFont}>
					{#each navFonts as font}<option value={font}>{font}</option>{/each}
				</select>
			</fieldset>

			<h3>Navigation &amp; printing</h3>
			<div class="checkbox">
				<input
					type="checkbox"
					id="sideNavLeft"
					bind:checked={settings.options.sideNavLeft} />
				<label for="sideNavLeft">Show chapter tabs on the left</label>
			</div>
			<div class="checkbox">
				<input type="checkbox" id="darkCover" bind:checked={settings.options.darkCover} />
				<label for="darkCover">Dark cover</label>
			</div>
			<div class="checkbox">
				<input
					type="checkbox"
					id="coverSubtitle"
					bind:checked={settings.options.coverSubtitle} />
				<label for="coverSubtitle">Show the translation’s name on the cover</label>
			</div>
			<div class="checkbox">
				<input type="checkbox" id="highres" bind:checked={enableHighResolution} />
				<label for="highres">Print in high resolution (bigger file)</label>
			</div>
		</form>
		<div class="actions">
			{#if error && !localError}
				<p class="error">Typesetting failed: {error}</p>
			{:else if busy}
				<p class="status">
					Typesetting… {progress.label}
					{#if progress.total > 1}({progress.done}/{progress.total}){/if}
				</p>
			{:else if doc}
				<p class="status">{doc.pages.length} pages</p>
			{/if}
			<button class="export" disabled={busy} onclick={() => window.print()}>
				Print to PDF
			</button>
		</div>
	</div>
{/if}
<button onclick={() => (showMenu = !showMenu)} class="menu-trigger" aria-label="Settings">
	<SettingsIcon />
</button>

<main
	style:--doc-width="{PAGE.width}px"
	style:--doc-height="{PAGE.height}px"
	style:--sidenav-width="{PAGE.sideNav}px"
	style:--topnav-height="{PAGE.topNav}px"
	style:--pad-top="{PAGE.padTop}px"
	style:--pad-bottom="{PAGE.padBottom}px"
	style:--pad-side="{PAGE.padSide}px"
	style:--text-width="{metrics.width}px"
	style:--text-height="{metrics.height}px"
	style:--lh="{metrics.lineHeight}px"
	style:--text-size="{options.textSize}px"
	style:--text-font="'{options.textFont}'"
	style:--title-font="'{options.titleFont}'"
	style:--nav-font="'{options.navFont}'"
	class:side-nav-right={!options.sideNavLeft}
	class:dark-cover={options.darkCover}
	class:high-res={enableHighResolution}>
	<!-- Off-screen copy of the text, used only to measure where pages break. -->
	<div class="measure flow {flowClasses(options)}" bind:this={measure} aria-hidden="true">
	</div>

	{#if doc && docOptions}
		{#each doc.pages as p (p.key)}
			<BiblePageView
				page={p}
				{doc}
				options={docOptions}
				flowClass={flowClasses(docOptions)}
				coverSubtitle={options.coverSubtitle} />
		{/each}
	{:else}
		<article class="loading">
			<h1>Typesetting…</h1>
			<p>{progress.label}</p>
			<LoadingIcon font-size="3rem" />
		</article>
	{/if}
</main>

<style lang="scss">
	main {
		--nav-bg: var(--fg-high);
		--text: #424242;
		--text-low: #696969;
		--text-high: #000;
	}
	@media screen {
		main {
			overflow-y: auto;
			overflow-x: hidden;
			max-width: 100vw;
			max-height: 100vh;
		}
	}
	.measure {
		position: absolute;
		left: -20000px;
		top: 0;
		width: var(--text-width);
		visibility: hidden;
		pointer-events: none;
	}
	:global(main > article) {
		display: block;
		position: relative;
		background-color: var(--bg);
		width: var(--doc-width);
		height: var(--doc-height);
		overflow: hidden;
		content-visibility: auto;
		contain-intrinsic-size: 1px var(--doc-height);
	}
	@media print {
		:global(main.high-res > article) {
			transform: scale(2);
			transform-origin: top left;
		}
		:global(main.high-res > article:not(:nth-child(2))) {
			margin-top: calc(var(--doc-height) * 2);
		}
	}
	.loading {
		display: flex !important;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1rem;
	}

	.menu-trigger {
		position: fixed;
		bottom: 1rem;
		right: 1rem;
		z-index: 10;
		background-color: var(--bg);
		color: currentColor;
		border-radius: 100%;
		width: 3.5rem;
		height: 3.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 1.35em;
		box-shadow: var(--shadow-4);
		cursor: pointer;
		&:hover {
			color: black;
		}
		@include tablet {
			right: 2rem;
		}
	}
	.menu {
		position: fixed;
		bottom: 5rem;
		right: 1rem;
		background-color: var(--bg);
		z-index: 10;
		width: 400px;
		max-width: calc(100vw - 2rem);
		max-height: 80vh;
		border-radius: var(--radius-5);
		box-shadow: var(--shadow-4);
		padding: 0 2rem 0;
		overflow-y: auto;
		overflow-x: hidden;
		@include tablet {
			right: 2rem;
		}
		@include scrollbar;
		&::-webkit-scrollbar-track-piece:start {
			margin-top: var(--radius-5);
		}
		&::-webkit-scrollbar-track-piece:end {
			margin-bottom: var(--radius-5);
		}
		h2 {
			position: sticky;
			top: 0;
			background-color: var(--bg);
			padding: 2rem 0 0.5rem;
			color: var(--text);
			z-index: 1;
		}
		h3 {
			color: var(--text);
			margin: 1rem 0 0;
		}
		.checkbox.unavailable label {
			opacity: 0.45;
		}
		.checkbox {
			margin: 0 0 0 0.5rem;
			display: flex;
			gap: 0.5rem;
			align-items: flex-start;
			input {
				margin-top: 0.25rem;
			}
		}
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin: 0;
		fieldset {
			border: none;
			display: flex;
			flex-direction: column;
			padding: 0;
			margin: 0;
			// Fieldsets are as wide as their widest content by default: keep them, and
			// their dropdowns, inside the panel.
			min-width: 0;
			select {
				width: 100%;
				text-overflow: ellipsis;
			}
			&:has(select:disabled) label {
				opacity: 0.45;
			}
			label {
				font-size: 0.75rem;
				font-weight: 300;
				margin: 0 0 0.1rem 0.25rem;
			}
		}
	}
	.actions {
		position: sticky;
		bottom: 0;
		background-color: white;
		width: 100%;
		padding: 0.75rem 0 1rem;
		margin-top: 1rem;
		.status,
		.error {
			font-size: 0.8rem;
			margin: 0 0 0.5rem;
			text-align: center;
			color: var(--text-low);
		}
		.error {
			color: var(--error-high);
		}
	}
	.local-error {
		font-size: 0.8rem;
		color: var(--error-high);
		overflow-wrap: anywhere;
	}
	button.export {
		background-color: var(--action);
		color: var(--action-text);
		width: 100%;
		border-radius: 999px;
		padding: 0.75rem 1rem;
		font-size: 1.25rem;
		&:hover {
			background-color: var(--action-high);
			color: var(--action-text-high);
		}
		&:disabled {
			background-color: var(--action-low);
			cursor: progress;
		}
	}
	@media print {
		.menu,
		.menu-trigger,
		.measure {
			display: none;
		}
	}
</style>
