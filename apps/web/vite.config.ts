import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const useHttps = mode === 'https' || env.VITE_HTTPS === 'true';

  return {
    plugins: useHttps ? [react(), basicSsl()] : [react()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      allowedHosts: ['.trycloudflare.com'],
      fs: {
        strict: true,
      },
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      strictPort: true,
      allowedHosts: ['.trycloudflare.com'],
    },
  };
});
