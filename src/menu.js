import {Audio} from './audio.js'

const audio = new Audio()
audio.bindButton(document.querySelector('#audio'))
const guide = document.querySelector('dialog')
document.querySelector('#help').onclick = () => {
  guide.showModal()
  audio.unlock()
  audio.note(659,.18,.07,.07)
  audio.note(988,.3,.09,.15)
}
guide.onclick = e => {
  if (e.target === guide || e.target.closest('button')) guide.close()
}
