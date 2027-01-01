import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const file = name => 'art/illustrations/' + name + '.png'
const out = name => 'public/art/' + name + '.webp'
await mkdir('public/art',{recursive:true})
for (const name of ['title','hall','tower','office','city','city-night','hall-portrait','tower-portrait']) {
  await sharp(file(name)).webp({quality:90}).toFile(out(name))
}
async function slice(name, columns, rows, names) {
  const {width,height}=await sharp(file(name)).metadata()
  const w = Math.floor(width/columns)
  const h = Math.floor(height/rows)
  for (const [i,tile] of names.entries()) {
    await sharp(file(name)).extract({left:w*(i%columns)+3,top:h*Math.floor(i/columns)+3,width:w-6,height:h-6})
      .webp({quality:91}).toFile(out(tile))
  }
}
await slice('portraits',2,2,['iris','noel','ember','ash'])
await slice('evidence',4,3,['ticket','clock','case','letter','poster','gear','log','window','wire','coat','seam','brooch'])
await slice('silver-endings',2,2,['ending-empty','ending-lining','ending-swap','ending-nest'])
await slice('case-endings',2,1,['ending-rescued','ending-returned'])
