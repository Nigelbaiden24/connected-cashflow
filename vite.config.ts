import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { existsSync, rmSync } from "fs";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

/** Files the installed app needs: everything reached from src/app/MobileApp.tsx, and what every page starts with. */
const appOnly = new Set<string>();
const appFiles: Plugin = {
  name: "flowpulse-app-files",
  generateBundle(_options, bundle) {
    appOnly.clear();
    const add = (name: string, deep: boolean) => {
      const c = bundle[name];
      if (!c || c.type !== "chunk" || appOnly.has(name)) return;
      appOnly.add(name);
      c.viteMetadata?.importedCss.forEach((x) => appOnly.add(x));
      c.imports.forEach((x) => add(x, deep));
      // The start-up file also leads to the full website, which the app doesn't need.
      if (deep && !c.isEntry) c.dynamicImports.forEach((x) => add(x, true));
    };
    const chunks = Object.values(bundle).filter((c) => c.type === "chunk");
    chunks.filter((c) => c.moduleIds.some((m) => m.endsWith("/src/app/MobileApp.tsx"))).forEach((c) => add(c.fileName, true));
    if (!appOnly.size) this.error("src/app/MobileApp.tsx wasn't found, so the installed app would not work offline.");
    chunks.filter((c) => c.isEntry).forEach((c) => add(c.fileName, false));
    Object.values(bundle).filter((c) => c.type === "asset" && /\.(css|woff2)$/.test(c.fileName)).forEach((c) => appOnly.add(c.fileName));
  },
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    mode === "mobile" && {
      name: "flowpulse-mobile-viewport",
      transformIndexHtml: (html: string) => html.replace(", viewport-fit=cover", ""),
      // Pictures and files that only the website uses.
      closeBundle: () => ['templates', 'thumbnails', 'OneSignalSDKWorker.js', 'robots.txt'].forEach((f) => rmSync(`dist/${f}`, { recursive: true, force: true })),
    },
    mode !== "mobile" && appFiles,
    mode !== "mobile" && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'robots.txt'],
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'FlowPulse by Stanford Berkswell',
        short_name: 'FlowPulse',
        description: 'Crypto facts, price alerts and research. Information only, not financial advice.',
        lang: 'en-GB',
        dir: 'ltr',
        theme_color: '#0a3d6b',
        background_color: '#0f62a0',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        orientation: 'any',
        categories: ['finance', 'news', 'education'],
        prefer_related_applications: false,
        launch_handler: { client_mode: ['navigate-existing', 'auto'] },
        icons: [192, 512].flatMap((n) => [
          { src: `/icons/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' as const },
          { src: `/icons/maskable-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'maskable' as const },
        ]),
        screenshots: existsSync('public/screens') ? [
          { src: '/screens/home.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow' as const, label: 'Prices of the largest cryptoassets' },
          { src: '/screens/alerts.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow' as const, label: 'Alerts with the figures behind them' },
          { src: '/screens/learn.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow' as const, label: 'Short guides' },
          { src: '/screens/wide.png', sizes: '1920x1080', type: 'image/png', form_factor: 'wide' as const, label: 'FlowPulse on a computer' },
        ] : [],
        shortcuts: [
          { name: 'Alerts', url: '/investor/crypto-alerts', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Research', url: '/investor/crypto-research', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['index.html', 'assets/*.{js,css,woff2}', 'icons/*.png'],
        globIgnores: ['icons/share-*.png'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // Only the app's own files are stored ahead of time. The rest of the website would be a large download on a phone.
        manifestTransforms: [async (entries) => ({ manifest: entries.filter((e) => !e.url.startsWith('assets/') || appOnly.has(e.url)), warnings: [] })],
        // Without a connection, any app address still opens the app.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/~oauth/, /^\/api/, /^\/enterprise-data/, /^\/OneSignalSDK/, /\.[a-z0-9]{2,5}$/i],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        // Replies from the database are never stored here: they are private, and phones are shared.
        runtimeCaching: [
          { urlPattern: /\/assets\/.*\.(js|css|woff2|png|jpg|svg)$/i, handler: 'CacheFirst', options: { cacheName: 'site-files', expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 30 } } },
          { urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i, handler: 'CacheFirst', options: { cacheName: 'fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } } },
        ],
      },
      devOptions: { enabled: false },
    }),
  ].filter(Boolean),
  build: {
    target: 'es2020',
    cssMinify: true,
    rollupOptions: {
      output: {
        // Function form so a chunk only holds its own packages. The object
        // form also pulled shared helpers (clsx) into vendor-charts, which made
        // every page preload the 450 KB chart library.
        manualChunks(id: string) {
          // Rollup's CommonJS interop helpers are used everywhere; keep them in
          // the always-loaded React chunk instead of whichever chunk used them first.
          if (id.includes('commonjsHelpers')) return 'vendor-react';
          if (!id.includes('node_modules')) return undefined;
          const pkg = id.slice(id.lastIndexOf('node_modules/') + 'node_modules/'.length);
          if (/^(react|react-dom|react-router|react-router-dom|@remix-run\/router|scheduler)\//.test(pkg)) return 'vendor-react';
          if (/^@radix-ui\/react-(dialog|popover|tooltip|dropdown-menu)\//.test(pkg)) return 'vendor-ui';
          if (/^(recharts|recharts-scale|victory-vendor|d3-[a-z-]+|internmap|decimal\.js-light)\//.test(pkg)) return 'vendor-charts';
          // Tiny class-name helpers used app-wide; without this Rollup folds them
          // into vendor-charts (a dependency of recharts) and every page preloads it.
          if (/^(clsx|tailwind-merge|class-variance-authority)\//.test(pkg)) return 'vendor-utils';
          if (/^@tanstack\//.test(pkg)) return 'vendor-query';
          if (/^@supabase\//.test(pkg)) return 'vendor-supabase';
          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
  },
}));
