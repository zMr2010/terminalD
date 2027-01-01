import {useState} from 'react'
import {BookOpen, ChevronRight, CircleUserRound, Eye, EyeOff, FilePlus2, KeyRound, LogIn, LogOut, Play, UserRound} from 'lucide-react'
import {useDesk} from './desk.jsx'
import {Dialog,Feedback,Insignia,Language,Primary,Tools} from './common.jsx'

const motes=Array.from({length:16},(_,i)=>({
  left:(28+(i*29)%74)+'%',top:(i*41)%66+'%',
  animationDuration:(15+i%7*2)+'s', animationDelay:-(i*7%17)+'s','--size':(3+i%4*2)+'px'
}))
export function Title() {
  const {t,lang,game,user,auth,busy,data,go,offline,connect,errorText,alert,setOverlay}=useDesk()
  const start=async()=>{
    if(offline)return connect()
    if(!user)return setOverlay('register')
    go(!game.agents.length?'hire':game.live?'field':'hub')
  }
  const guest=async()=>{
    try {await auth('guest')}catch(e){alert(errorText(e),'error')}
  }
  return <main className="title-screen" data-screen="title">
    <div className="title-art"/>
    <div className="title-dust" aria-hidden="true">{motes.map((style,i)=><i style={style} key={i}/>)}</div>
    <header className="title-head">
      <div className="brand"><Insignia/><div><strong>{t('brand')}</strong><small>{lang==='zh'?'White Elm Agency':'Elm Terminus'}</small></div></div>
      <Tools title/>
    </header>
    <div className="title-center">
      <div className="title-crest" aria-hidden="true"><span/><svg viewBox="0 0 100 46" fill="none" stroke="currentColor">
        <path d="M0 41h100M19 41a31 31 0 0 1 62 0M22 41a28 28 0 0 1 56 0M50 10V2m-4 4h8M15 41l3-6 4 6m62 0-3-6-4 6M50 42L35 24m15 17 10-23" />
        {Array.from({length:19},(_,i)=><path d={'M50 14v'+(i%3===0?5:2.4)} transform={'rotate('+(i*10-90)+' 50 41)'} key={i}/>)}
        <path d="M50 32l5 9-5 4-5-4z" fill="currentColor"/></svg><span/></div>
      <h1 className="main-title" tabIndex={-1}><span>Terminal</span> <span>Detective</span></h1>
      <div className="title-sub"><i/>{lang==='zh'?'终 端 侦 探':'E L M  ·  C A S E F I L E S'}<i/></div>
      <nav className="title-menu">
        <Primary data-testid="start" disabled={busy||(!data&&!offline)} onClick={start} icon={user?Play:FilePlus2}>
          {offline?t('retry'):(!data?t('connecting'):t(user?'continue':'play'))}
        </Primary>
        {offline?<p className="title-error" role="alert">{t('error_network')}</p>:
          <div className="title-links">
            {user?<><button onClick={()=>setOverlay(user.guest?'claim':'settings')}>
              <CircleUserRound/>{user.guest?t('claim'):user.name}</button><i/>
              <button onClick={()=>setOverlay('logout')}><LogOut/>{t('logout')}</button>
            </>:<><button data-testid="guest" disabled={busy||!data} onClick={guest}><Play/>{t('guest')}</button><i/>
              <button data-testid="login" disabled={busy||!data} onClick={()=>setOverlay('login')}><KeyRound/>{t('login')}</button></>}
          </div>}
      </nav>
    </div>
    <footer className="title-foot">
      <button onClick={()=>setOverlay('guide')}><BookOpen size={19}/>{t('help')}<ChevronRight size={15}/></button>
      <span>{t('version')} &nbsp; / &nbsp; v0.1.0</span>
    </footer>
  </main>
}

export function AuthDialog({mode}) {
  const {t,setOverlay,busy,auth,errorText}=useDesk()
  const claim=mode==='claim', registering=mode!=='login'
  const [name,setName]=useState('')
  const [password,setPassword]=useState('')
  const [shown,show]=useState(false)
  const [error,setError]=useState('')
  async function submit(e){
    e.preventDefault()
    setError('')
    try{await auth(mode,{name,password})}catch(err){setError(errorText(err))}
  }
  return <Dialog title={t(claim?'claim':registering?'registerTitle':'loginTitle')} icon={registering?UserRound:LogIn}
    extra={<Language/>} className="auth-dialog">
    <form className="auth-form" onSubmit={submit}>
      <label>{t('userField')}<input data-focus name="username" autoComplete="username" required maxLength={24}
        placeholder={t('userHint')} value={name} onChange={e=>setName(e.target.value)}/></label>
      <label>{t('passwordField')}
        <div className="password"><input name="password" type={shown?'text':'password'} minLength={6} maxLength={128} required
          autoComplete={registering?'new-password':'current-password'} placeholder={t('passwordHint')} value={password} onChange={e=>setPassword(e.target.value)}/>
          <button type="button" className="icon-btn" onClick={()=>show(!shown)} aria-label={t(shown?'hidePassword':'showPassword')}>{shown?<EyeOff/>:<Eye/>}</button>
        </div>
      </label>
      <p className="muted">{t('localOnly')}</p><Feedback text={error}/>
      <Primary type="submit" disabled={busy}>{busy?t('connecting'):t(claim?'newGuest':registering?'doRegister':'submitLogin')}</Primary>
      {!claim&&<button type="button" className="text-link" onClick={()=>setOverlay(registering?'login':'register')}>
        {t(registering?'switchLogin':'switchRegister')}</button>}
    </form>
  </Dialog>
}
