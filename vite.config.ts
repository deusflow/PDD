import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'icons-vendor': ['lucide-react'],
          'questions-data': ['./src/data/questionsBank.ts'],
          'curriculum-data': ['./src/data/modulesData.ts', './src/data/signsAndGlossary.ts'],
          'speech-manifest': ['./src/data/speechManifest.ts'],
          'road-signs-svg': ['./src/components/visuals/DanishRoadSignSVG.tsx'],
        },
      },
    },
  },
});
