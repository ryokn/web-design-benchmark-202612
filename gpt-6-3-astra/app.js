const $ = selector => document.querySelector(selector)
const all = selector => Array.from(document.querySelectorAll(selector))
const themeButton = $('#theme')
function updateThemeLabel() {
  themeButton.setAttribute('aria-label',document.documentElement.dataset.theme === 'dark' ? 'ライトテーマに切り替え' : 'ダークテーマに切り替え')
}
updateThemeLabel()
themeButton.addEventListener('click', () => {
  const root = document.documentElement
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
  updateThemeLabel()
  try { localStorage.setItem('gpt-6-3-astra-theme',root.dataset.theme) } catch {}
})

const menu = $('#menu')
function toggleMenu(value) {
  menu.setAttribute('aria-expanded',String(value))
  $('#nav').classList.toggle('open',value)
}
menu.addEventListener('click',()=>{
  const open = !$('#nav').classList.contains('open')
  toggleMenu(open)
  if (open) $('#nav a').focus({preventScroll:true})
})
document.addEventListener('click',e=>{
  if (!menu.contains(e.target)) toggleMenu(false)
})
document.addEventListener('keydown',e=>{
  if (e.key === 'Escape' && $('#nav').classList.contains('open')) {
    toggleMenu(false)
    menu.focus()
  }
})
document.querySelector('header').addEventListener('focusout',e=>{
  if(e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) toggleMenu(false)
})
matchMedia('(max-width:780px)').addEventListener('change',()=>toggleMenu(false))

// The tabs and guided tour follow the same change through the product.
const steps = [
  {
    title:'招待リンクの有効期限を変更',
    code:'docs/invitations.md<br>− 有効期限は 24 時間<br>＋ 有効期限は 72 時間',
    events:[['設計書の変更を検知','1 件'],['影響範囲の特定','3 ファイル']],
    action:'実装する'
  },
  {
    title:'エージェントが変更を実装',
    code:'feat/extend-invite-expiry<br>＋ const TTL_HOURS = 72',
    events:[['API と表示文言を更新','2 ファイル'],['有効期限のテストを実行','12 / 12 通過']],
    action:'レビューする'
  },
  {
    title:'レビュー結果を提案',
    code:'PR #128 · invite.test.ts<br>＋ 72 時間ちょうどで失効するケースを追加',
    events:[['変更内容と設計書が一致','確認済み'],['チームに承認を依頼','レビュー待ち']],
    action:'もう一度見る'
  }
]
function renderStep(container,index) {
  const step = steps[index]
  container.innerHTML = `<div class="window">
    <div class="window-top"><svg aria-hidden="true"><use href="#mark"/></svg>Kairo / Project Atlas<span>0${index+1} / 03</span></div>
    <div class="window-body">
      <h3>${step.title}</h3><code>${step.code}</code>
      ${step.events.map(([text,note])=>`<div class="event"><i><svg class="icon"><use href="#check"/></svg></i>${text}<small>${note}</small></div>`).join('')}
    </div></div>`
}
const tabs = all('[role=tab]')
function selectTab(index) {
  tabs.forEach((tab,i)=>{
    tab.setAttribute('aria-selected',String(i===index))
    tab.tabIndex = i===index ? 0 : -1
  })
  $('#sample').setAttribute('aria-labelledby',tabs[index].id)
  renderStep($('#sample'),index)
}
selectTab(0)
tabs.forEach((tab,i)=>{
  tab.addEventListener('click',()=>selectTab(i))
  tab.addEventListener('keydown',e=>{
    const target = {ArrowDown:(i+1)%3,ArrowUp:(i+2)%3,Home:0,End:2}[e.key]
    if (target === undefined) return
    e.preventDefault()
    selectTab(target)
    tabs[target].focus()
  })
})

let stage = 0
function showScene(index) {
  stage = index
  renderStep($('#scene'),stage)
  $('.tour-actions span').textContent = ['01　設計','02　実装','03　レビュー'][stage]
  $('.tour-actions button').innerHTML = steps[stage].action + '<svg class="icon"><use href="#arrow"/></svg>'
}
$('#demo').addEventListener('click',()=>{
  showScene(0)
  $('#tour').showModal()
})
$('.tour-actions button').addEventListener('click',()=>showScene((stage+1)%3))

const voices = [
  [$('#voice blockquote').textContent,$('#voice p').textContent,'#logo1'],
  ['「複数のチームにまたがる API 変更も、影響する画面をすぐに洗い出せます。リリース直前に仕様のずれに気づくことが減りました。」','synclio　テックリード　石井 舞','#logo2'],
  ['「定型的な修正とテストを任せられるようになり、顧客の声を聞いたその日に、動く試作品を届けられるようになりました。」','Wavekit　プロダクト責任者　中野 悠','#logo5']
]
let current = 0
function changeStory(delta) {
  current = (current+delta+voices.length)%voices.length
  const [quote,person,logo] = voices[current]
  $('#voice blockquote').textContent = quote
  $('#voice p').textContent = person
  $('#customer use').setAttribute('href',logo)
  $('#count').textContent = '0'+(current+1)+' / 03'
}
$('.prev').addEventListener('click',()=>changeStory(-1))
$('.next').addEventListener('click',()=>changeStory(1))

const periods = all('.billing button')
periods.forEach((button,index)=>button.addEventListener('click',()=>{
  periods.forEach((period,i)=>period.setAttribute('aria-pressed',String(index===i)))
  $('#period').textContent = index ? '年':'月'
  $('#price').innerHTML = index ? '¥28,800<small> / 人・年</small>' : '¥3,000<small> / 人・月</small>'
  $('#discount').textContent = index ? '月額換算 ¥2,400（20% OFF）':'月ごとのお支払い（割引なし）'
  $('#discount').classList.toggle('annual',!!index)
}))

const join = $('#join')
const field = $('#mail')
const form = $('#join form')
function clearError() {
  $('#error').textContent = ''
  field.removeAttribute('aria-invalid')
}
all('[data-join]').forEach(button=>button.addEventListener('click',()=>{
  if (button.closest('nav')) menu.focus()
  const plan = button.dataset.join
  const enterprise = plan==='Enterprise'
  $('#plan').textContent = plan || 'Kairo Beta'
  $('#join-title').textContent = enterprise ? '導入相談のご登録' : 'ウェイトリストに登録'
  $('#invitation').textContent = enterprise ? '導入に関するご相談の受付開始時にご連絡します。' : 'ベータ版の準備ができ次第、メールでご案内します。'
  form.hidden = false
  $('#done').hidden = true
  clearError()
  join.showModal()
  field.focus()
}))
field.addEventListener('input',clearError)
form.addEventListener('submit',e=>{
  e.preventDefault()
  field.value = field.value.trim()
  if (!field.validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(field.value)) {
    field.setAttribute('aria-invalid','true')
    $('#error').textContent = field.value ? 'メールアドレスの形式を確認してください。' : 'メールアドレスを入力してください。'
    field.focus()
    return
  }
  form.reset()
  form.hidden = true
  $('#join-title').textContent = '登録が完了しました'
  $('#done').hidden = false
  $('#done button').focus()
})
join.addEventListener('close',()=>form.reset())
all('.dismiss').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()))
all('dialog').forEach(dialog=>dialog.addEventListener('click',e=>{
  if (e.target !== dialog) return
  const rect = dialog.getBoundingClientRect()
  if (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) dialog.close()
}))
