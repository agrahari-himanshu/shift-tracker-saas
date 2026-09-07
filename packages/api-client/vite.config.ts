import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'ShiftTrackerAPIClient',
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      external: ['socket.io-client'],
      output: {
        globals: {
          'socket.io-client': 'IO',
        },
      },
    },
  },
});
