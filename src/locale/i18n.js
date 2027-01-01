import field from './field.js'
import voice from './voice.js'
import i18n from 'i18next'
import {initReactI18next} from 'react-i18next'
import core from './core.js'
import creation from './creation.js'
import cases from './cases.js'
import inquiry from './inquiry.js'
import detective from './detective.js'
const pairs={...core,...creation,...cases,...inquiry,...voice,...field,...detective}
export const resources=Object.fromEntries(['zh','en'].map((lang,i)=>[lang,{
  translation:Object.fromEntries(Object.entries(pairs).map(([key,values])=>[key,values[i]])),
}]))
export function readPreference(key, fallback) {
  try {return JSON.parse(localStorage.getItem('mist.'+key)??'null')??fallback} catch{return fallback}
}
export function persist(key,value) {
  try {localStorage.setItem('mist.'+key,JSON.stringify(value))} catch { /* settings still work in memory */ }
}
const language=typeof window==='undefined'?'zh':new URLSearchParams(location.search).get('lang')??readPreference('lang','zh')
i18n.use(initReactI18next).init({
  resources, lng:language==='en'?'en':'zh', fallbackLng:'zh', supportedLngs:['zh','en'],
  showSupportNotice:false,initAsync:false,interpolation:{escapeValue:false},
})
function sync(lang){
  if(typeof document==='undefined') return
  document.documentElement.lang=lang==='en'?'en':'zh-CN'
  document.title=i18n.t('title')
  persist('lang',lang)
}
sync(i18n.language)
i18n.on('languageChanged',sync)
export default i18n
