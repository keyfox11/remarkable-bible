/** Fonts suited to long reading, plus the tab and title fonts. */
export const textFonts = ['Literata', 'EB Garamond', 'PT Serif'];
export const titleFonts = ['Playfair Display', 'Literata', 'EB Garamond', 'PT Serif'];
export const navFonts = ['Roboto Condensed', 'Roboto', 'Playfair Display'];
/** Backup font for the Hebrew letters in Psalm 119's headings. */
export const hebrewFont = 'Noto Serif Hebrew';

const axes: Record<string, string> = {
	Literata: 'ital,wght@0,400;0,600;0,700;1,400;1,600;1,700',
	'EB Garamond': 'ital,wght@0,400;0,600;0,700;1,400;1,600;1,700',
	'PT Serif': 'ital,wght@0,400;0,700;1,400;1,700',
	'Playfair Display': 'ital,wght@0,400;0,600;0,700;1,400',
	Roboto: 'wght@300;400;500;600;700',
	'Roboto Condensed': 'wght@300;400;500;600;700',
	'Noto Serif Hebrew': 'wght@400;600',
};

export function googleFontsURL(families: string[]) {
	const params = new URLSearchParams();
	for (const family of new Set(families)) {
		params.append('family', axes[family] ? `${family}:${axes[family]}` : family);
	}
	params.set('display', 'block');
	return `https://fonts.googleapis.com/css2?${params.toString()}`;
}

/** Wait until every face the text may use has loaded, so measuring is exact. */
export async function loadFonts(
	textFont: string,
	titleFont: string,
	navFont: string,
	size: number,
	/**
	 * Every character the text uses. Web fonts come in parts by alphabet (Greek, Latin
	 * extended ...), loaded only when needed: all must be in before the text is measured.
	 */
	characters = '',
) {
	const sample = `AZaz09 ${characters}`;
	const loads = [
		`400 ${size}px "${textFont}"`,
		`italic 400 ${size}px "${textFont}"`,
		`600 ${size}px "${textFont}"`,
		`italic 600 ${size}px "${textFont}"`,
		`700 ${size}px "${textFont}"`,
		`italic 700 ${size}px "${textFont}"`,
		`400 ${size}px "${titleFont}"`,
		`600 ${size}px "${titleFont}"`,
		`700 ${size}px "${titleFont}"`,
		`400 16px "${navFont}"`,
		`600 16px "${navFont}"`,
	].map((font) => document.fonts.load(font, sample).catch(() => []));
	loads.push(
		document.fonts
			.load(`400 ${size}px "${hebrewFont}"`, `אבגד${characters}`)
			.catch(() => []),
	);
	await Promise.all(loads);
	await document.fonts.ready;
}
