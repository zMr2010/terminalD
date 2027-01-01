import {Component} from 'react'
import {createRoot} from 'react-dom/client'
import {installChunkRecovery,attemptChunkRecovery,reloadLatestVersion} from './lib/chunkRecovery.js'
import i18n from './locale/i18n.js'
import {DeskProvider} from './ui/desk.jsx'
import App from './App.jsx'
import './styles/base.css'
import './styles/title.css'

class Guard extends Component {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(e){attemptChunkRecovery(e)}
  render(){
    if(!this.state.failed)return this.props.children
    return <main className="recovery"><h1>{i18n.t('fault')}</h1><button className="outline" onClick={()=>reloadLatestVersion()}>{i18n.t('reload')}</button></main>
  }
}
installChunkRecovery()
createRoot(document.getElementById('root')).render(<Guard><DeskProvider><App/></DeskProvider></Guard>)
import './styles/profile.css'
import './styles/flow.css'
import './styles/office.css'
import './styles/field.css'
import './styles/board.css'
import './styles/report.css'
import './styles/guide.css'
import './styles/thoughts.css'
