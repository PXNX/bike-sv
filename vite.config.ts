import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import { withPwa } from '@vite-pwa/sveltekit';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import adapterVercel from '@sveltejs/adapter-vercel';
import adapterBun from '@sveltejs/adapter-bun';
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
				adapter: process.env.VERCEL
					? adapterVercel({ runtime: 'bun1.x' })
					: adapterBun({ buildOptions: { compile: { aot: true } } })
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
		port: 3011,
		watch: {
			ignored: (path) =>
				/[\\/](node_modules|\.git|build|dist|\.vercel)[\\/]/.test(path) ||
				(path.includes('.svelte-kit') && !path.includes('paraglide'))
		}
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
