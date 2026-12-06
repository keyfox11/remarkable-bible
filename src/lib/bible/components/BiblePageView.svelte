<script lang="ts">
	import type { BiblePage, BibleDocument } from '../document';
	import { getTranslation, sourceFor, testamentLabels, testamentNames } from '../edition';
	import { chapterLabel, chapterName } from '../layout';
	import type { BibleOptions } from '../settings.svelte';
	import SideNav from './SideNav.svelte';
	import TopNav from './TopNav.svelte';

	let {
		page,
		doc,
		options,
		flowClass = '',
		coverSubtitle = false,
	}: {
		page: BiblePage;
		doc: BibleDocument;
		options: BibleOptions;
		flowClass?: string;
		/** Show the translation's name on the cover (a live setting: no new typesetting). */
		coverSubtitle?: boolean;
	} = $props();

	const translation = $derived(getTranslation(options.translation));
	const source = $derived(sourceFor(translation, options.apocrypha));
	const sectionLabel = (testament: keyof typeof testamentLabels) =>
		testament === 'APOC' && translation.apocryphaName ? 'DC' : testamentLabels[testament];
	/** The edition's name for the Apocrypha, for headings. */
	const sectionName = (testament: keyof typeof testamentNames) =>
		testament === 'APOC' && translation.apocryphaName
			? translation.apocryphaName
			: testamentNames[testament];

	const crumbs = $derived.by(() => {
		switch (page.kind) {
			case 'about':
				return [{ label: 'About this edition', href: '#about' }];
			case 'contents':
				return [{ label: 'Contents', href: '#contents' }];
			case 'testament':
				return [{ label: sectionLabel(page.testament), href: `#${page.testament}` }];
			case 'book':
				return [
					{
						label: sectionLabel(page.book.testament),
						href: `#${page.book.testament}`,
					},
					{ label: page.book.name, href: `#${page.book.code}` },
				];
			case 'text':
				if (!page.book)
					return page.part ? [{ label: page.part.name, href: `#${page.part.code}` }] : [];
				return [
					{
						label: sectionLabel(page.book.testament),
						href: `#${page.book.testament}`,
					},
					{ label: page.book.name, href: `#${page.book.code}` },
					{
						label: chapterLabel(page.book, page.chapter ?? page.book.chapters[0]),
						href: `#${page.book.code}-${page.chapter ?? page.book.chapters[0]}`,
					},
				];
			default:
				return [];
		}
	});

	const gridColumns = (count: number) =>
		count <= 6 ? 3 : count <= 16 ? 4 : count <= 36 ? 6 : count <= 64 ? 8 : 10;

	/** The settings that apply to this edition, in words. */
	const settingsSummary = $derived.by(() => {
		const f = source.features;
		return [
			f.add &&
				(options.addedWords === 'italic'
					? 'added words in italics'
					: 'added words plain'),
			f.nd &&
				(options.divineName === 'small-caps'
					? 'LORD in small capitals'
					: 'LORD as in the source'),
			f.wj &&
				(options.wordsOfJesus === 'bold'
					? 'words of Jesus in bold'
					: 'words of Jesus plain'),
			f.headings &&
				(options.showHeadings ? 'source headings shown' : 'source headings hidden'),
			f.references &&
				(options.parallelRefs
					? 'parallel references shown'
					: 'parallel references hidden'),
			f.pilcrows && (options.showPilcrows ? '¶ marks shown' : '¶ marks hidden'),
			options.verseLayout === 'paragraphs' ? 'source paragraphs' : 'one verse per line',
			options.pageBreaks === 'book' ? 'new page per book' : 'new page per chapter',
			options.chapterStyle === 'drop-number'
				? 'large chapter numbers'
				: 'chapter headings',
			f.footnotes && options.footnotes && !translation.noFootnotes
				? `footnotes in an appendix, marked with ${options.footnoteMarks}`
				: 'footnotes not included',
			'cross-references not included',
		]
			.filter(Boolean)
			.join(' · ');
	});
</script>

{#if page.kind === 'cover'}
	<article class="cover" id="cover">
		<div class="cover-inner">
			<h1>The Holy Bible</h1>
			<p class="rule"></p>
			{#if coverSubtitle}
				<p class="subtitle">{translation.name}</p>
			{/if}
		</div>
	</article>
{:else}
	<article
		id={page.kind === 'text'
			? page.id
			: page.kind === 'book'
				? page.book.code
				: page.kind === 'testament'
					? page.testament
					: page.kind}>
		{#if page.kind === 'text' && page.book}
			<SideNav
				bookCode={page.book.code}
				chapters={page.book.chapters}
				names={page.book.chapterNames}
				active={page.chapter}
				left={options.sideNavLeft} />
		{:else if page.kind === 'book'}
			<SideNav
				bookCode={page.book.code}
				chapters={page.book.chapters}
				names={page.book.chapterNames}
				active={null}
				left={options.sideNavLeft} />
		{:else}
			<SideNav left={options.sideNavLeft} />
		{/if}
		<TopNav {crumbs} />

		{#if page.kind === 'text'}
			<div class="page-text flow {flowClass}">{@html page.html}</div>
		{:else if page.kind === 'book'}
			<div class="content">
				<div class="flow {flowClass} book-title">{@html page.titleHTML}</div>
				<ol
					class="chapter-grid"
					style:grid-template-columns="repeat({gridColumns(page.book.chapters.length)},
					1fr)">
					{#each page.book.chapters as chapter (chapter)}
						<li>
							<a href="#{page.book.code}-{chapter}">{chapterName(page.book, chapter)}</a>
						</li>
					{/each}
				</ol>
			</div>
		{:else if page.kind === 'testament'}
			<div class="content">
				<h2 class="page-heading">{sectionName(page.testament)}</h2>
				<ol class="book-list" class:many={page.books.length > 20}>
					{#each page.books as book (book.code)}
						<li>
							<a href="#{book.code}">
								<span class="name">{book.name}</span>
								<span class="count">
									{book.chapters.length}
									{book.chapters.length === 1 ? 'chapter' : 'chapters'}
								</span>
							</a>
						</li>
					{/each}
				</ol>
			</div>
		{:else if page.kind === 'contents'}
			<div class="content contents">
				<h2 class="page-heading">Contents</h2>
				{#each doc.testaments as section (section.testament)}
					<section>
						<h3>
							<a href="#{section.testament}">{sectionName(section.testament)}</a>
						</h3>
						<ol class:three={doc.testaments.length > 2 && section.books.length > 12}>
							{#each section.books as book (book.code)}
								<li><a href="#{book.code}">{book.name}</a></li>
							{/each}
						</ol>
					</section>
				{/each}
				{#if doc.front.length || doc.back.length}
					<p class="part-links">
						{#each [...doc.front, ...doc.back] as part, i (part.code)}
							{#if i > 0}<span class="sep">·</span>{/if}
							<a href="#{part.code}">{part.name}</a>
						{/each}
					</p>
				{/if}
			</div>
		{:else if page.kind === 'about'}
			<div class="content about">
				<h2 class="page-heading">About this edition</h2>
				<p><strong>{translation.name}</strong></p>
				{#if source.description}<p>{source.description}</p>{/if}
				{#if source.local}
					<p>
						Scripture text from USFM files supplied by the reader, dated {doc.released}.
						The text is reproduced exactly as in those files. The typesetting adds only
						layout: verse and chapter numbers, page breaks and links.
					</p>
				{:else}
					<p>
						Scripture text from eBible.org, release of {doc.released}, edition
						<code>{source.id}</code>
						. The text is reproduced exactly as published. The typesetting adds only layout:
						verse and chapter numbers, page breaks and links.
					</p>
				{/if}
				<p class="small">Settings: {settingsSummary}.</p>
				{#if translation.notices.length}
					<h3>Copyright</h3>
					{#each translation.notices as notice}
						<p class="small">{notice}</p>
					{/each}
				{/if}
				<h3>Thanks</h3>
				<p class="small">
					Page design based on the Remarkably Organized planner by Brian Schwabauer (MIT
					License).
				</p>
			</div>
		{/if}
	</article>
{/if}

<style lang="scss">
	article {
		font-family: var(--nav-font), sans-serif;
	}
	.page-text {
		position: absolute;
		top: calc(var(--topnav-height) + var(--pad-top));
		left: calc(var(--sidenav-width) + var(--pad-side));
		width: var(--text-width);
		height: var(--text-height);
		overflow: hidden;
	}
	:global(main.side-nav-right) .page-text,
	:global(main.side-nav-right) .content {
		left: var(--pad-side);
	}
	.content {
		position: absolute;
		top: calc(var(--topnav-height) + var(--pad-top));
		left: calc(var(--sidenav-width) + var(--pad-side));
		width: var(--text-width);
		bottom: var(--pad-bottom);
		overflow: hidden;
		color: var(--text);
	}

	.cover {
		display: flex;
		align-items: center;
		justify-content: center;
		.cover-inner {
			text-align: center;
			font-family: var(--title-font), serif;
			color: #222;
		}
		h1 {
			font-size: 4.4rem;
			font-weight: 600;
			margin: 0;
			line-height: 1.1;
		}
		.rule {
			width: 6rem;
			height: 2px;
			background: #222;
			margin: 2rem auto;
		}
		.subtitle {
			font-size: 1.6rem;
			line-height: 1.3;
			margin: 0 auto;
			max-width: 32rem;
			text-wrap: balance;
			letter-spacing: 0.08em;
		}
	}
	// "Dark cover" setting: the planner's dark cover colours.
	:global(main.dark-cover) .cover {
		background-color: #3d3d3d;
		print-color-adjust: exact;
		-webkit-print-color-adjust: exact;
		.cover-inner {
			color: #ccc;
		}
		h1 {
			color: white;
		}
		.rule {
			background: #ccc;
		}
	}

	.page-heading {
		font-family: var(--title-font), serif;
		font-weight: 600;
		font-size: 1.8rem;
		text-align: center;
		margin: 0.5rem 0 1.25rem;
		color: #222;
	}

	.book-title {
		margin: 2.5rem 0 1.5rem;
	}
	.chapter-grid {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 6px;
		li a {
			display: flex;
			align-items: center;
			justify-content: center;
			height: 2.6rem;
			border-radius: 8px;
			background: var(--fg-low);
			border: 1px solid var(--outline-low);
			color: var(--text);
			text-decoration: none;
			font-size: 1.05rem;
		}
	}

	.book-list {
		list-style: none;
		padding: 0;
		margin: 0;
		columns: 2;
		column-gap: 2rem;
		&.many {
			font-size: 0.92rem;
		}
		li {
			break-inside: avoid;
		}
		a {
			display: flex;
			justify-content: space-between;
			align-items: baseline;
			padding: 0.42rem 0.25rem;
			border-bottom: 1px solid var(--outline-low);
			color: var(--text-high);
			text-decoration: none;
			font-size: 1.05em;
		}
		.count {
			font-size: 0.75em;
			color: var(--text-low);
		}
	}

	.contents {
		section {
			margin: 0 0 0.9rem;
		}
		h3 {
			font-family: var(--title-font), serif;
			font-size: 1.1rem;
			font-weight: 600;
			margin: 0 0 0.35rem;
			border-bottom: 1px solid var(--outline);
			padding-bottom: 0.2rem;
			a {
				color: #222;
				text-decoration: none;
			}
		}
		ol {
			list-style: none;
			padding: 0;
			margin: 0;
			columns: 2;
			column-gap: 2rem;
			&.three {
				columns: 3;
			}
			li {
				break-inside: avoid;
			}
			a {
				display: block;
				color: var(--text-high);
				text-decoration: none;
				font-size: 0.98rem;
				line-height: 1.3rem;
			}
		}
		.part-links {
			font-size: 0.9rem;
			a {
				color: var(--text-high);
			}
			.sep {
				margin: 0 0.4rem;
				color: var(--text-low);
			}
		}
	}

	.about {
		font-family: var(--text-font), serif;
		font-size: 0.95rem;
		line-height: 1.45;
		p {
			margin: 0 0 0.75rem;
		}
		h3 {
			font-family: var(--title-font), serif;
			font-size: 1.1rem;
			margin: 1.25rem 0 0.4rem;
		}
		.small {
			font-size: 0.85rem;
		}
		code {
			font-size: 0.85em;
		}
	}
</style>
