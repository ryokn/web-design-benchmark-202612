// Each face uses the same projection so the glass edges line up as the plates lift.
(() => {
  const svg = document.querySelector('#stack')
  const front = 'M-240 0Q-240 9-222 19L-34 121Q0 139 34 121L222 19Q240 9 240 0'
  const face = front + 'Q240-9 222-19L34-121Q0-139-34-121L-222-19Q-240-9-240 0Z'
  const side = depth => front + `v${depth}q0 9-18 19l-188 102q-34 18-68 0l-188-102q-18-10-18-19Z`
  const gradient = (name, colors, direction = '') =>
    `<linearGradient id="${name}" ${direction}>${colors.split(' ').map((c,i,a) => {
      const [color,alpha=1] = c.split('/')
      return `<stop offset="${i/(a.length-1)}" stop-color="#${color}" stop-opacity="${alpha}"/>`
    }).join('')}</linearGradient>`
  const diag = 'x1="10%" y1="10%" x2="85%" y2="100%"'
  const vert = 'x2="0" y2="100%"'
  const defs = `
    <defs>
      ${gradient('glass','e6f4ff/.95 ffffff/.98 f4faff/.94 d5eaff/.92 b2cfff/.9',diag)}
      ${gradient('base','d3e8ff dcebff f5faff d8e9ff b4d2ff',diag)}
      ${gradient('core','638cff 315fff 1648ff 0034ff 194ffa',diag)}
      ${gradient('reflection','ffffff/.1 ffffff/.9 ffffff/.1 ffffff/.1 ffffff/.55 ffffff/.1')}
      ${gradient('rim','8ebdff d1ecff ffffff 9dc7fe cde5ff ffffff 7fafff c5e5ff 83b3ff 9bcaff ecfbff a0c5ff 729bff')}
      ${gradient('cobalt','2750ff 5faaff 2b7eff 104dff 0022fc 0441ff 377fff 032bff 0013c3 0017dd 093dff 135bff 042bdb')}
      ${gradient('shadowEdge','ffffff/.6 5e8eff/.25 0e55df/.4 78b1ff/.1 326bff/.5',vert)}
      ${gradient('logoPaint','407bff 154aff 0024ee',diag)}
      ${gradient('beam','ffffff/0 ffffff 73e2ff ffffff/0')}
      <pattern id="mesh" width="64" height="34.8" patternUnits="userSpaceOnUse">
        <path d="M0 0 64 34.8M64 0 0 34.8" stroke="#4483f8" stroke-opacity=".22" stroke-width=".8"/>
      </pattern>
      <pattern id="dots" width="32" height="17.4" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r=".95" fill="#628ad4"/>
      </pattern>
      <radialGradient id="falloff"><stop offset=".48" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
      <mask id="fade"><ellipse cx="380" cy="320" rx="392" ry="330" fill="url(#falloff)"/></mask>
      <radialGradient id="light"><stop stop-color="#fff"/><stop offset=".3" stop-color="#abf2ff"/><stop offset="1" stop-color="#4295ff" stop-opacity="0"/></radialGradient>
      <filter id="blur" x="-60%" y="-90%" width="220%" height="300%"><feGaussianBlur stdDeviation="18"/></filter>

      <g id="cube">
        <path fill="#2464ff" d="M-13 0 0 7 13 0v15L0 22l-13-7Z"/>
        <path fill="#0637db" d="M0 7 13 0v15L0 22z"/>
        <path fill="#7bbaff" stroke="#d6faff" stroke-width="1" d="M-13 0 0-7 13 0 0 7Z"/>
        <path d="M0 7v14" stroke="#86dfff"/>
      </g>
      <path id="face" d="${face}"/>
    </defs>`

  const paths = [
    'M-30 245 105 319 216 259','M-10 214 50 247 50 276 128 318 226 371',
    'M-5 454 98 398 188 447 226 426','M-12 538 102 476 102 447 179 405',
    'M63 61 164 116 164 171 263 225', 'M260 60 260 104 345 150',
    'M802 364 663 289 554 348','M790 171 577 287','M719 82 606 144 606 190 510 242',
    'M772 494 694 452 694 421 566 351', 'M716 534 614 478 614 432 536 390',
    'M595 634 465 563 465 510','M124 620 248 553 248 506 290 483'
  ]
  const wires = paths.map((d,i)=>`
    <path id="wire${i}" d="${d}" fill="none" stroke="#598aff" stroke-width="1.4" opacity=".7" ${i%3===0?'stroke-dasharray="4 5"':''}/>
    <circle r="3.1" fill="#316dff"><animateMotion dur="${4+i%4}s" begin="-${i*.75}s" repeatCount="indefinite"><mpath href="#wire${i}"/></animateMotion></circle>`).join('')
  const points = [[105,319],[102,476],[164,116],[606,144],[663,289],[694,452],[465,563],[248,553]]
  const nodes = points.map(([x,y],i)=>`<g transform="translate(${x} ${y})">
    <ellipse rx="10" ry="5.5" fill="#adcfff" stroke="#659bff" stroke-width=".8"/>
    <ellipse rx="5.5" ry="3" fill="#215dff"/>
    ${[1,2,4].includes(i)?'<use href="#cube" y="-22"/>':''}</g>`).join('')
  const crosses = [[95,209],[291,68],[665,376],[506,98],[327,594],[571,524],[74,460],[660,180]]
    .map(([x,y])=>`<path d="M${x-5} ${y}h10m-5-5v10" stroke="#5b8deb" stroke-width="1.4"/>`).join('')
  const traces = [0,1,2,3].map(i=>`<g transform="scale(${i%2?1:-1} ${i>1?-1:1})">
    <path d="M16 110 16 86 57 64 82 64 171 16 201 16M62 89 116 60 116 46 172 16M119 57 162 34 183 34M140 15 85 45 48 45" fill="none" stroke="#c0ecff" stroke-width="1.2" opacity=".8"/>
    <ellipse cx="16" cy="110" rx="5" ry="2.8" fill="#fff"/><ellipse cx="184" cy="34" rx="4" ry="2.3" fill="#fff"/>
  </g>`).join('')
  const mark = `<g transform="matrix(2.35 1.28 -2.35 1.28 0 -50)">
    <use href="#raised" x=".6" y=".6" fill="#072fc0"/>
    <use href="#raised" fill="url(#logoPaint)"/><defs><path id="raised" d="M1 4h11v32H1zM15 16 26 4h14L25 20H15zm0 7h12l12 13H25L15 25z"/></defs>
  </g>`
  function plate(type, y, depth) {
    const blue = type === 'core'
    const top = type === 'glass'
    return `<g transform="translate(380 ${y})"><g class="layer ${type}">
      <use href="#face" y="${depth+16}" fill="${blue?'#1249ff':'#205dce'}" opacity="${blue?.48:.26}" filter="url(#blur)"/>
      <path d="${side(depth)}" fill="url(#${blue?'cobalt':'rim'})" stroke="${blue?'#0020eb':'#78acff'}" stroke-width="1.2"/>
      <path d="${side(depth)}" fill="url(#shadowEdge)" opacity=".65"/>
      <path d="${front}" fill="none" transform="translate(0 ${depth-3})" stroke="#fff" stroke-width="1.4" opacity=".68"/>
      <path d="${front}" fill="none" transform="translate(0 5)" stroke="#fff" stroke-width="1" opacity=".68"/>
      <use href="#face" fill="url(#${type})" stroke="#8dbbff" stroke-width="1.65"/>
      <use href="#face" transform="scale(.993)" fill="none" stroke="white" stroke-width="2.4" opacity=".98"/>
      <use href="#face" transform="scale(.94)" fill="none" stroke="${blue?'#97cdff':'#84aeff'}" stroke-width="1" opacity=".85"/>
      ${top ? `<use href="#face" transform="scale(.934)" fill="url(#reflection)" stroke="white" stroke-width="1.4"/>${mark}` :
        `<use href="#face" fill="url(#mesh)" transform="scale(.93)"/>${traces}<use href="#face" transform="translate(0 -29) scale(.77)" fill="${blue?'#0019da':'#1f5eff'}" filter="url(#blur)" opacity=".63"/>`}
      <path d="${front}" stroke="url(#beam)" stroke-width="3" fill="none"/>
      <ellipse cx="-165" cy="50" rx="25" ry="5" fill="url(#light)" transform="rotate(28.5 -165 50)"/>
      <ellipse cx="175" cy="44.5" rx="24" ry="4.5" fill="url(#light)" transform="rotate(-28.5 175 44.5)"/>
      ${blue?'<path d="M-209 37l31 17m6 3 6 3m6 3 6 3" stroke="#bfffff" stroke-width="3" stroke-linecap="round"/>':''}
    </g></g>`
  }
  svg.innerHTML = defs + `
    <g mask="url(#fade)"><rect width="760" height="640" fill="url(#dots)" opacity=".46"/>${wires}</g>
    ${nodes}${crosses}
    <g stroke="#4084ff" stroke-dasharray="4 5" opacity=".7"><path d="M140 180v280M620 180v280M380 40v550"/></g>
    <use href="#face" transform="translate(380 476)" fill="#3872f6" filter="url(#blur)" opacity=".26"/>
    ${plate('base',424,30)}${plate('core',310,32)}${plate('glass',196,30)}`
  const motion = document.querySelector('#motion')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function setMotion(paused) {
    svg.classList.toggle('paused',paused)
    if (paused) svg.pauseAnimations()
    else svg.unpauseAnimations()
    motion.setAttribute('aria-label', paused ? 'アニメーションを再生' : 'アニメーションを停止')
    motion.querySelector('path').setAttribute('d',paused?'M4 2 14 8 4 14Z':'M4 3h3v10H4zm5 0h3v10H9z')
  }
  setMotion(reduced.matches)
  motion.addEventListener('click',()=>setMotion(!svg.classList.contains('paused')))
  reduced.addEventListener('change',e=>setMotion(e.matches))
  document.querySelector('#waves').innerHTML = Array.from({length:48},(_,i)=>
    `<path d="M-20 ${90+i*6}C140 ${-180+i*10} 300 ${500+i*2} 460 ${-35+i*6}" fill="none" stroke="white" stroke-opacity=".24"/>`).join('')
})()
