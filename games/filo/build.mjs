// Bundles the game into one self-contained HTML file: dist/index.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const font = (p) => 'data:font/woff2;base64,' + readFileSync('node_modules/@fontsource/' + p).toString('base64');
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: !process.argv.includes('--dev'), write: false, target: 'es2021', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const css = readFileSync('src/style.css', 'utf8').replace('%LILITA%', font('lilita-one/files/lilita-one-latin-400-normal.woff2')).replace('%NUNITO7%', font('nunito/files/nunito-latin-700-normal.woff2')).replace('%CAIRO7%', font('cairo/files/cairo-arabic-700-normal.woff2')).replace('%CAIRO9%', font('cairo/files/cairo-arabic-900-normal.woff2')).replace('%LALEZAR%', font('lalezar/files/lalezar-arabic-400-normal.woff2')).replace('%NUNITO9%', font('nunito/files/nunito-latin-900-normal.woff2'));
const html = readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
mkdirSync('dist', { recursive: true }); writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
