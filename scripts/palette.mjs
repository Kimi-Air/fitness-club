import sharp from 'sharp'
import {readdir,writeFile} from 'node:fs/promises'
const swatches={}
for (const file of await readdir('public/moves')) {
  if (!file.endsWith('.webp')) continue
  const corner=await sharp('public/moves/'+file).extract({left:0,top:0,width:12,height:12}).resize(1,1).removeAlpha().raw().toBuffer()
  swatches[file.slice(0,-5)]='#'+corner.toString('hex')
}
await writeFile('src/palette.json',JSON.stringify(swatches,null,2)+'\n')
