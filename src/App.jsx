import {Report} from './ui/Report.jsx'
import {Board} from './ui/Board.jsx'
import {Field} from './ui/Field.jsx'
import {Office,Casebook,Crew} from './ui/Office.jsx'
import {Workflow} from './ui/Workflow.jsx'
import {Profile} from './ui/Profile.jsx'
import {Title} from './ui/Title.jsx'
import {Toast} from './ui/common.jsx'
import {Overlays} from './ui/Overlays.jsx'
import {useDesk} from './ui/desk.jsx'

export default function App() {
  const {page,game}=useDesk()
  return <>
    {page==='title'&&<Title/>}
    {page==='hire'&&<Profile/>}
    {page==='workflow'&&<Workflow/>}
    {page==='hub'&&<Office/>}
    {page==='cases'&&<Casebook/>}
    {page==='crew'&&<Crew/>}
    {page==='board'&&<Board/>}
    {page==='report'&&<Report/>}
    {game?.live&&['field','board'].includes(page)&&<Field hidden={page!=='field'}/>}
    <Toast/><Overlays/>
  </>
}
