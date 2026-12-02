import esbuild from 'esbuild'
import fs from 'fs'
import path from 'path'
const root = path.resolve('.')
const sh = (f) => path.join(root, 'demo-interactive', f)
const res = await esbuild.build({
  entryPoints: [sh('entry.tsx')], bundle: true, minify: true, write: false, format: 'iife', target: 'es2019', platform: 'browser',
  jsx: 'automatic', tsconfigRaw: { compilerOptions: { jsx: 'react-jsx' } }, legalComments: 'none',
  alias: { '@': root }, logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' }, banner: { js: 'var process={env:{}};' },
  loader: { '.svg': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl' },
  plugins: [{ name: 'demo', setup(b) {
    b.onResolve({ filter: /^next\/link$/ }, () => ({ path: sh('link.tsx') }))
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: sh('navigation.tsx') }))
    b.onResolve({ filter: /^@\/lib\/supabase$/ }, () => ({ path: sh('supabase.ts') }))
    b.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' }))
  } }],
})
let js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const cssDir = path.join(root, '.next/static/css')
let css = fs.readdirSync(cssDir).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(cssDir, f), 'utf8')).join('\n')
css = css.replace(/@font-face\{[^}]*\/_next\/[^}]*\}/g, '')
const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PiloBrain Cabinet : démo interactive</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${css}
html,body{margin:0}body,button,input,select,textarea{font-family:'Poppins',system-ui,-apple-system,'Segoe UI',sans-serif}
a[href="#/dashboard"]{display:none !important}</style></head>
<body><div id="root"></div><script>${js}</script></body></html>`
fs.mkdirSync('/mnt/user-data/outputs', { recursive: true })
fs.writeFileSync('/mnt/user-data/outputs/pilobrain-cabinet-demo-interactive.html', html)
console.log('OK', Math.round(html.length / 1024), 'Ko (JS', Math.round(js.length / 1024), 'Ko, CSS', Math.round(css.length / 1024), 'Ko)')
