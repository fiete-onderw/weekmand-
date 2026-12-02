import { defineConfig } from 'vite';

export default defineConfig({
  // Relatieve paden, zodat de app ook werkt in een submap
  // (GitHub Pages zet hem op https://<naam>.github.io/weekmand-/).
  base: './',
  test: {
    // De tests draaien zonder browser: alleen de logica wordt getest.
    environment: 'node',
  },
});
