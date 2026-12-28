/** A download-safe file name derived from a trip name. */
export function gpxFileName(name: string): string {
	const slug = name
		.normalize('NFKD')
		.replace(/[^a-z0-9-_ ]/gi, '')
		.trim()
		.replace(/\s+/g, '-');
	return `${slug || 'trip'}.gpx`;
}
