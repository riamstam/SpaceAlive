import {prepare, apply, fullscreen, keyboard, fail} from './player.js'

let ready = false, requested = false
function start() {
  fullscreen()
  if (ready) apply('restart')
  else requested = true
}
addEventListener('click', start)
addEventListener('keydown', e => {
  if (ready) keyboard(e, apply)
  else if (e.code === 'Enter' || e.code === 'KeyR') start()
})
prepare().then(() => {
  ready = true
  if (requested) apply('restart')
}).catch(fail)
