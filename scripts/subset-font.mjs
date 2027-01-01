// Optional artwork build. The pre-subset font in public/fonts ships with
// the game, so neither uv nor the upstream TTF is needed to run it.
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'

const dir='.local/fonts'
const font=join(dir,'NotoSerifSC.ttf')
const expected='050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9'
if(createHash('sha256').update(await readFile(font)).digest('hex')!==expected)throw Error('Unexpected Noto Serif SC font. Check docs/ASSETS.md.')
const glyphs=new Set()
for(const path of ['src','server']){
  for(const item of await readdir(path,{withFileTypes:true,recursive:true})){
    if(!item.isFile()||!item.name.match(/\.jsx?$/))continue
    const source=await readFile(join(item.parentPath,item.name),'utf8')
    for(const glyph of source)if(/[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u.test(glyph))glyphs.add(glyph)
  }
}
const list=join(dir,'used.txt')
await writeFile(list,[...glyphs].sort().join(''))
execFileSync('uvx',['--from','fonttools','--with','brotli','pyftsubset',font,'--flavor=woff2','--text-file='+list,
  '--output-file=public/fonts/Display.woff2','--layout-features=*'],{stdio:'inherit'})
console.log('Included '+glyphs.size+' CJK and punctuation characters.')
