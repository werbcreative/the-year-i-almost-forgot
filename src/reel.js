import './reel.css'
export function createReel() {
  const reel = document.createElement('div')
  reel.className = 'reel-art'
  const frames = [[0,0],[1,0],[0,1],[1,1]].map(([col,row]) => {
    const frame = document.createElement('div')
    frame.style.setProperty('--x', 'calc(50% + '+(col?-1:1)+' * max(50.25vw, 89.335vh))')
    frame.style.setProperty('--y', 'calc(50% + '+(row?-1:1)+' * max(28.265vw, 50.25vh))')
    reel.append(frame)
    return frame
  })
  document.querySelector('.backdrop .sky').after(reel)
  return {
    show(index) {
      reel.classList.toggle('visible',index >= 0 && index < frames.length)
      frames.forEach((frame,i) => frame.classList.toggle('current', i === index))
    },
    destroy(){reel.remove()}
  }
}
