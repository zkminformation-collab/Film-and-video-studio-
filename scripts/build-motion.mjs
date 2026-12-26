import {build} from 'esbuild'
await build({entryPoints:['src/film/motion.mjs'],bundle:true,format:'esm',target:'es2020',minify:true,outfile:'public/film-motion.js'})
