// Keep English cues, chapter buttons and the browser copy in sync when
// a fresh run takes slightly more or less time than the original recording.
import assert from 'node:assert/strict'
import {link,copyFile,mkdir,rename,rm,stat,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import mainTrack from './demo-captions.json' with {type:'json'}

const clock=ms=>new Date(ms).toISOString().slice(11,23)
function wrap(text){
  if(text.length<=46)return text
  const space=[...text.matchAll(/ /g)].map(match=>match.index)
    .sort((l,r)=>Math.abs(l-text.length/2)-Math.abs(r-text.length/2))[0]
  return text.slice(0,space)+'\n'+text.slice(space+1)
}
export function timedText(cues, translations=mainTrack){
  const chapters=[]
  assert.equal(cues.length,translations.length,'Review the bilingual subtitles before publishing this recording')
  const vtt=cues.map(({start,end,text},i)=>{
    const [zh,en,label]=translations[i]
    assert.equal(text,zh,'Subtitle '+(i+1)+' has changed. Update both languages.')
    assert.ok(typeof en==='string'&&en.trim(),'Missing English subtitle '+(i+1))
    assert.equal(start,cues[i-1]?.end??0)
    assert.ok(Number.isInteger(start)&&Number.isInteger(end)&&end>start)
    if(label)chapters.push([Math.floor(start/1000),label])
    return (i+1)+'\n'+clock(start)+' --> '+clock(end)+' line:83%\n'+wrap(en)
  })
  return {chapters,vtt:'WEBVTT\n\n'+vtt.join('\n\n')+'\n'}
}
async function mirror(src,dest){
  const a=await stat(src)
  const b=await stat(dest).catch(()=>null)
  if(a.dev===b?.dev&&a.ino===b.ino)return
  const temp=dest+'.'+process.pid+'.tmp'
  try{
    try{await link(src,temp)}
    catch(err){
      if(!['EXDEV','ENOTSUP','EPERM'].includes(err.code))throw err
      await copyFile(src,temp)
    }
    await rename(temp,dest)
  }finally{
    await rm(temp,{force:true})
  }
}
export async function syncDemo(cues){
  const {chapters,vtt}=timedText(cues)
  const docs=join('docs','demo'),assets=join('public','demo')
  await mkdir(assets,{recursive:true})
  for(const name of ['silver-case.mp4','silver-case.jpg'])await mirror(join(docs,name),join(assets,name))
  await writeFile(join(docs,'timing.json'),JSON.stringify(cues,null,2)+'\n')
  await writeFile(join(assets,'silver-case.en.vtt'),vtt)
  await writeFile(join('src','game','chapters.json'),JSON.stringify(chapters)+'\n')
}
