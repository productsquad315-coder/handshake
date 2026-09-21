import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron/simple';
import path from 'path';
export default defineConfig({
    base: './',
    plugins: [
        react(),
        electron({
            main: {
                entry: 'electron/main.ts',
                vite: {
                    build: {
                        rollupOptions: {
                            external: ['better-sqlite3', 'electron', 'path', 'fs', 'url', 'playwright', 'playwright-core', 'kerberos'],
                            output: {
                                format: 'cjs',
                                entryFileNames: '[name].cjs'
                            }
                        },
                        lib: {
                            entry: 'electron/main.ts',
                            formats: ['cjs'],
                            fileName: function () { return 'main.cjs'; }
                        }
                    }
                },
            },
            preload: {
                input: path.join(__dirname, 'electron/preload.ts'),
                vite: {
                    build: {
                        rollupOptions: {
                            output: {
                                format: 'cjs',
                                entryFileNames: '[name].cjs'
                            }
                        },
                        lib: {
                            entry: 'electron/preload.ts',
                            formats: ['cjs'],
                            fileName: function () { return 'preload.cjs'; }
                        }
                    }
                },
            },
            renderer: {}
        })
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
});
