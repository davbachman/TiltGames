import {build, context} from 'esbuild'
import {copyFileSync, mkdirSync} from 'node:fs'

mkdirSync('assets', {recursive:true})
const fonts = {
  body:'@fontsource-variable/outfit/files/outfit-latin-wght-normal',
  display:'@fontsource/racing-sans-one/files/racing-sans-one-latin-400-normal',
  numbers:'@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal'
}
for (const [name, path] of Object.entries(fonts)) {
  copyFileSync('node_modules/' + path + '.woff2','assets/' + name + '.woff2')
}
const options = {
  entryPoints:['src/main.js'], bundle:true, target:'safari16', minify:true,
  outfile:'assets/game.js', legalComments:'inline'
}
if (process.argv.includes('--serve')) {
  const server = await context(options)
  await server.watch()
  await server.serve({host:'0.0.0.0',port:3000,servedir:'.'})
  console.log('Serving TiltBowl on port 3000')
} else await build(options)
