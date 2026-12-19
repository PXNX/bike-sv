import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import { withPwa } from '@vite-pwa/sveltekit';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import adapter from '@sveltejs/adapter-vercel';
import { defineConfig } from 'vite';
import Icons from 'unplugin-icons/vite';

export default defineConfig({
	plugins: [
		paraglideVitePlugin({ project: './project.inlang', outdir: './src/paraglide' }),
		// Includes the SvelteKit plugin; the first argument is the former svelte.config.js,
		// the second one takes the PWA options.
		// src/lib is imported as #lib via package.json subpath imports; the old
		// `alias` option is deprecated in SvelteKit 3.
		withPwa(
			{
				preprocess: [vitePreprocess()],
				adapter: adapter()
			},
			// static/manifest.json is the single source of truth for the web manifest
			{ manifest: false }
		),
		tailwindcss(),
		Icons({
			compiler: 'svelte',
			autoInstall: true,
			// Configure for separate files
			iconCustomizer(collection, icon, props) {
				props.mode = 'url';
			}
		})
	],

	server: {
		allowedHosts: true,
		port: 3011
	},

	// Ship the newest syntax to modern browsers instead of downleveling.
	// Also lets top-level await through.
	build: {
		target: 'esnext'
	},
	esbuild: {
		target: 'esnext'
	}
});
