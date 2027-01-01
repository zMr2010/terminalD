import {requireRule,RuleError} from './engine/checks.js'

const limit=16000*2*20
const known=new Set(['speechBusy','speechTimeout','speechUnavailable','speechFailed'])
export async function dictation(req,account,speech,signal) {
  requireRule(account,'expired',401)
  requireRule(req.headers['x-desk-id']===account.id,'conflict',409)
  requireRule(speech.available,'speechUnavailable',503)
  requireRule(req.headers['content-type']==='application/octet-stream','invalid',415)
  const lang=req.headers['x-speech-lang']
  requireRule(lang==='zh'||lang==='en')
  requireRule(!req.headers['content-length']||+req.headers['content-length']<=limit,'tooLarge',413)
  const pieces=[]
  let size=0
  for await(const part of req) {
    size+=part.length
    requireRule(size<=limit,'tooLarge',413)
    pieces.push(part)
  }
  requireRule(size>0&&size%2===0,'invalid')
  const audio=Buffer.concat(pieces,size)
  try {
    signal.throwIfAborted()
    const text=await speech.transcribe({audio,lang,signal})
    return {text}
  } catch(error) {
    if(signal.aborted)throw error
    throw new RuleError(known.has(error.code)?error.code:'speechFailed',error.code==='speechBusy'?429:503)
  } finally {
    audio.fill(0)
  }
}
