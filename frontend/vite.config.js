import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirname = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendOrigin = env.VITE_BACKEND_ORIGIN || 'http://localhost:5000';

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@':            path.resolve(dirname, 'src'),
        '@components':  path.resolve(dirname, 'src/components'),
        '@pages':       path.resolve(dirname, 'src/pages'),
        '@services':    path.resolve(dirname, 'src/services'),
        '@styles':      path.resolve(dirname, 'src/styles'),
        '@utils':       path.resolve(dirname, 'src/utils'),
        '@contexts':    path.resolve(dirname, 'src/contexts'),
        '@hooks':       path.resolve(dirname, 'src/hooks'),
      },
    },
    server: {
      proxy: {
        '/api': {
          target: backendOrigin,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  };
});
