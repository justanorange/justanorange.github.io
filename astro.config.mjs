import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://justanorange.github.io',
  output: 'static',
  server: { port: 3991 },
  devToolbar: { enabled: false },
});
