// Bundles the idea pages: node ideas/build.mjs
import { build } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const font = (p) => 'data:font/woff2;base64,' + readFileSync('node_modules/@fontsource/' + p).toString('base64');
for (const [src, page, out] of [['main', 'index', 'ideas'], ['roll', 'roll', 'rollers'], ['worlds', 'worlds', 'worlds'], ['quest', 'quest', 'quest']]) {
const r = await build({ entryPoints: [`ideas/${src}.js`], bundle: true, format: 'iife', minify: true, write: false, target: 'es2021', legalComments: 'none' }), js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = readFileSync(`ideas/${page}.html`, 'utf8').replace('%LILITA%', font('lilita-one/files/lilita-one-latin-400-normal.woff2')).replace('%NUNITO7%', font('nunito/files/nunito-latin-700-normal.woff2')).replace('%LALEZAR%', font('lalezar/files/lalezar-arabic-400-normal.woff2')).replace('%CAIRO7%', font('cairo/files/cairo-arabic-700-normal.woff2')).replace('/*JS*/', () => js);
mkdirSync('dist', { recursive: true }); writeFileSync(`dist/${out}.html`, html); console.log(`dist/${out}.html`, (html.length / 1024).toFixed(0) + ' KB');
}
