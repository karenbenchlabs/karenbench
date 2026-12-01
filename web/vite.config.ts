import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/* The two faces the first screen cannot be drawn without are fetched with the page, not after the CSS:
   the headline face, and the bold italic that prints Kn on the dial. Without this the headline is drawn
   twice (fallback, then Archivo) and moves. */
const FIRST_FONTS = [/archivo-latin-wdth-normal-.*\.woff2$/, /stix-two-text-latin-700-italic-.*\.woff2$/];

function preloadFirstFonts(): Plugin {
  return {
    name: 'karenbench-preload-first-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const files = Object.keys(ctx.bundle ?? {});
        const tags: HtmlTagDescriptor[] = [];
        for (const rx of FIRST_FONTS) {
          const file = files.find((f) => rx.test(f));
          if (file) tags.push({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${file}`, crossorigin: '' }, injectTo: 'head' });
        }
        return tags;
      }
    }
  };
}

/* Build goes to web/dist. public/ is copied as is (battery.js, makers.js, data, img).
   Fonts and images are never inlined as data URIs: production serves fonts from 'self' only. */
export default defineConfig({
  plugins: [react(), preloadFirstFonts()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    sourcemap: false,
    target: 'es2022'
  },
  css: {
    modules: { localsConvention: 'camelCaseOnly' }
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8497', changeOrigin: false }
    }
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8497', changeOrigin: false }
    }
  }
});
