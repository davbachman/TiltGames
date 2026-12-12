import {Audio} from './audio.js'

const audio = new Audio()
audio.bindButton(document.querySelector('#audio'))
const guide = document.querySelector('dialog')
document.querySelector('#help').onclick = () => guide.showModal()
guide.onclick = e => {
  if (e.target === guide || e.target.closest('button')) guide.close()
}
