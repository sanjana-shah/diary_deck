import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // Prevent a successful cloud build that sends visitors to their own localhost.
  if (command === 'build' && process.env.VERCEL === '1') {
    let url;
    try {
      url = new URL(env.VITE_API_BASE_URL);
    } catch {
      throw new Error('Set VITE_API_BASE_URL in Vercel to the deployed backend HTTPS URL.');
    }
    if (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      throw new Error('VITE_API_BASE_URL must point to your public HTTPS backend, not localhost.');
    }
  }
  return {};
});
