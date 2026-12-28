import {build} from 'esbuild'
await build({entryPoints:['src/film/motion.mjs'],bundle:true,format:'esm',target:'es2020',minify:true,outfile:'public/film-motion.js'})
await build({entryPoints:['src/film/scene-images.mjs'],bundle:true,format:'esm',target:'es2020',minify:true,outfile:'public/scene-images.js'})
