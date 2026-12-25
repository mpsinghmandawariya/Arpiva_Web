import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function cdnPreconnectPlugin(cdnBaseUrl: string): Plugin {
  return {
    name: 'arpiva-cdn-preconnect',
    transformIndexHtml(html) {
      if (!cdnBaseUrl) return html;
      let origin = '';
      try {
        origin = new URL(cdnBaseUrl).origin;
      } catch {
        return html;
      }
      const hints = `\n    <link rel="dns-prefetch" href="${origin}" />\n    <link rel="preconnect" href="${origin}" crossorigin />`;
      return html.replace('</head>', `${hints}\n  </head>`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const cdnBase = (env.VITE_CDN_BASE_URL || process.env.VITE_CDN_BASE_URL || '').trim().replace(/\/+$/, '');

  return {
    base: cdnBase ? `${cdnBase}/` : '/',
    plugins: [react(), cdnPreconnectPlugin(cdnBase)],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('qrcode.react')) return 'qr-vendor';
            if (id.includes('axios')) return 'http-vendor';
            if (id.includes('react-router')) return 'router-vendor';
            if (id.includes('react-dom') || id.includes('scheduler') || /[\\/]react[\\/]/.test(id)) {
              return 'react-vendor';
            }
            return undefined;
          },
        },
      },
    },
  };
});
