import React, { useEffect, useMemo, useState } from 'react'

const API = import.meta.env.DEV ? 'http://localhost:4173/api' : '/api'
const OFFICIAL_URL = 'https://sladonezh.ru/'
const goods = [
  { n: 'Печенье «Му и Ну»', d: 'Карамельное сахарное печенье', p: 'Новогодний выбор', image: '/images/cookie-caramel.webp', tag: 'к чаю', tone: 'sage' },
  { n: 'Вафли «Ням-Нямка»', d: 'Со вкусом сливок, глазированные', p: 'Новогодний выбор', image: '/images/waffle-cream.webp', tag: 'любимый вкус', tone: 'rose' },
  { n: 'Зефир «Ароматный»', d: 'Со вкусом черешни', p: 'Новогодний выбор', image: '/images/zephyr-cherry.webp', tag: 'сладкий подарок', tone: 'clay' },
]
function ProductCard({ item, index }) {
  return <article className={'product-card ' + item.tone}><div className="product-visual"><span className="product-index">0{index + 1}</span><span className="product-tag">{item.tag}</span><img className="product-image" src={item.image} alt={item.n} loading="lazy" /><span className="visual-caption">ФОТО ИЗ КАТАЛОГА</span></div><div className="product-info"><div><h3>{item.n}</h3><p>{item.d}</p></div><strong>{item.p}</strong></div></article>
}

function Admin({ close }) {
  const [password, setPassword] = useState('')
  const [token, setToken] = useState(sessionStorage.getItem('sweet-omsk-admin') || '')
  const [leads, setLeads] = useState([])
  const [range, setRange] = useState('all')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)

  async function load(auth = token) {
    const r = await fetch(API + '/leads?range=' + range, { headers: { Authorization: 'Bearer ' + auth } })
    if (r.status === 401) { setToken(''); sessionStorage.removeItem('sweet-omsk-admin'); throw Error('Сессия завершена. Войдите снова.') }
    if (!r.ok) throw Error('Не удалось загрузить заявки')
    setLeads(await r.json())
  }
  useEffect(() => { if (token) load().catch(e => setError(e.message)) }, [token, range])
  async function login(e) {
    e.preventDefault(); setError('')
    try {
      const r = await fetch(API + '/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })
      const data = await r.json()
      if (!r.ok) throw Error(data.error || 'Не удалось войти')
      sessionStorage.setItem('sweet-omsk-admin', data.token); setToken(data.token)
    } catch (e) { setError(e.message) }
  }
  async function remove(id) {
    if (!confirm('Удалить эту заявку?')) return
    const r = await fetch(API + '/leads/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } })
    if (r.ok) load(); else setError('Не удалось удалить заявку')
  }
  async function exportCsv() {
    const r = await fetch(API + '/leads/export', { headers: { Authorization: 'Bearer ' + token } })
    if (!r.ok) { setError('Не удалось выгрузить CSV'); return }
    const blob = await r.blob(), a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = 'sweet-omsk-zayavki.csv'; a.click(); URL.revokeObjectURL(a.href)
  }
  const filtered = useMemo(() => leads.filter(x => (x.name + ' ' + x.phone + ' ' + x.occasion + ' ' + x.budget + ' ' + x.note).toLowerCase().includes(query.toLowerCase())), [leads, query])
  const total = leads.length
  const today = leads.filter(x => new Date(x.created_at).toDateString() === new Date().toDateString()).length
  const budgets = Object.entries(leads.reduce((a, x) => { a[x.budget] = (a[x.budget] || 0) + 1; return a }, {})).sort((a, b) => b[1] - a[1])
  return <div className="admin-backdrop" onMouseDown={e => e.target === e.currentTarget && close()}><section className="admin-panel"><header className="admin-header"><div><span className="eyebrow">РАБОЧЕЕ ПРОСТРАНСТВО</span><h2>Заявки магазина</h2></div><button className="icon-button" onClick={close} aria-label="Закрыть">×</button></header>
  {!token ? <form className="admin-login" onSubmit={login}><p>Войдите, чтобы посмотреть обращения и аналитику.</p><label>Пароль владельца<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoFocus required /></label><button className="button button-dark">Войти</button>{error && <p className="form-error">{error}</p>}<small>Первый запуск: задайте ADMIN_PASSWORD в переменных окружения сервера.</small></form> :
  <><div className="admin-controls"><select value={range} onChange={e => setRange(e.target.value)}><option value="all">За всё время</option><option value="30">30 дней</option><option value="7">7 дней</option></select><input placeholder="Поиск по заявкам" value={query} onChange={e => setQuery(e.target.value)} /><button className="button button-outline" onClick={exportCsv}>Выгрузить CSV</button><button className="button button-outline" onClick={() => { sessionStorage.removeItem('sweet-omsk-admin'); setToken('') }}>Выйти</button></div>{error && <p className="form-error">{error}</p>}
  <div className="kpis"><div><span>Заявок в выборке</span><b>{total}</b></div><div><span>Сегодня</span><b>{today}</b></div><div><span>Популярный бюджет</span><b>{budgets[0]?.[0] || '—'}</b></div><div><span>Срок выборки</span><b>{range === 'all' ? 'Всё время' : range + ' дней'}</b></div></div>
  <div className="analytics"><h3>Распределение по бюджету</h3>{budgets.length ? budgets.map(([label, count]) => <div className="barrow" key={label}><span>{label}</span><div><i style={{ width: Math.max(7, count / total * 100) + '%' }} /></div><b>{count}</b></div>) : <p className="empty">Заявок пока нет.</p>}</div>
  <div className="lead-table-wrap"><table className="lead-table"><thead><tr><th>Дата</th><th>Покупатель</th><th>Повод и бюджет</th><th>Пожелания</th><th></th></tr></thead><tbody>{filtered.map(x => <tr key={x.id}><td>{new Date(x.created_at).toLocaleString('ru-RU')}</td><td><b>{x.name}</b><small>{x.phone}</small></td><td>{x.occasion}<small>{x.budget}</small></td><td>{x.note || '—'}</td><td><button className="delete-link" onClick={() => remove(x.id)}>Удалить</button></td></tr>)}</tbody></table>{!filtered.length && <p className="empty">Нет заявок по выбранному фильтру.</p>}</div></>}</section></div>
}
function App() {
  const [admin, setAdmin] = useState(false), [status, setStatus] = useState(''), [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', occasion: 'Новый год', budget: 'До 2 000 ₽', note: '' })
  async function submit(e) {
    e.preventDefault()
    if (!e.currentTarget.reportValidity()) return

    if (!consent) {
      setStatus('Чтобы отправить заявку, подтвердите согласие на обработку персональных данных.')
      return
    }

    setBusy(true)
    setStatus('')

    try {
      const r = await fetch(API + '/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }), data = await r.json()
      if (!r.ok) throw Error(data.error || 'Не удалось отправить заявку')
      setStatus('Спасибо. Мы получили заявку и скоро свяжемся с вами.')
      setForm({ name: '', phone: '', occasion: 'Новый год', budget: 'До 2 000 ₽', note: '' })
    } catch (err) { setStatus(err.message + '. Проверьте, запущен ли сервер приложения.') } finally { setBusy(false) }
  }
  return <>
  <div className="announcement">Новогодняя подборка сладостей из Омска <span>Учебный проект на основе ассортимента «Сладонеж»</span></div>
  <header className="site-header"><a className="wordmark" href="#">сладкий<span>Омск</span></a><nav><a href="#collection">Подборка</a><a href="#about">О проекте</a></nav><a className="official-link" href={OFFICIAL_URL} target="_blank" rel="noreferrer">Официальный сайт <span>↗</span></a></header>
  <main><section className="hero"><div className="hero-copy"><div className="eyebrow"><i /> ОМСКИЙ ПРОИЗВОДИТЕЛЬ / НОВОГОДНЯЯ ПОДБОРКА</div><h1>Праздник<br />начинается <em>со вкуса.</em></h1><p>Идеи сладких подарков от омского производителя «Сладонеж». Выберите повод и бюджет — соберём подборку для вашего праздника.</p><a href="#request" className="button button-dark">Подобрать подарок <span>↗</span></a><div className="hero-foot"><span>Производство / Омск</span><a href={OFFICIAL_URL + 'catalog/'} target="_blank" rel="noreferrer">Каталог «Сладонеж» ↗</a></div></div>
  <div className="hero-art"><img src="/images/cookie-caramel.webp" alt="Карамельное печенье «Му и Ну» из каталога Сладонеж" /><div className="photo-caption">ПЕЧЕНЬЕ «МУ И НУ»<br />ФОТО ИЗ ОФИЦИАЛЬНОГО КАТАЛОГА</div><div className="art-index">01 — 03</div></div></section>
  <section className="manifesto" id="about"><span>МЕСТО / ОМСК</span><p>Сладкий подарок.<br /><em>Сибирское настроение.</em></p><span>УЧЕБНЫЙ КОНЦЕПТ</span></section>
  <section id="collection" className="collection"><div className="section-top"><div><div className="eyebrow">ИЗ КАТАЛОГА ПРОИЗВОДИТЕЛЯ</div><h2>Сладости к празднику</h2></div><p>Примеры продуктов и фотографии взяты с официального сайта «Сладонеж».</p></div><div className="product-grid">{goods.map((item, i) => <ProductCard key={item.n} item={item} index={i} />)}</div><a className="catalog-button" href={OFFICIAL_URL + 'catalog/'} target="_blank" rel="noreferrer">Весь ассортимент на сайте «Сладонеж» <span>↗</span></a></section>
  <section className="story"><div className="story-number">ОМСК<br />55° N</div><div><div className="eyebrow">РЕАЛЬНЫЙ ОМСКИЙ ПРОИЗВОДИТЕЛЬ</div><h2>Вкус, знакомый<br />сибирякам.</h2><p>«Сладонеж» — омская кондитерская компания. Эта учебная витрина показывает праздничную подборку продукции из её каталога. За актуальным ассортиментом, составом и условиями покупки переходите на официальный сайт.</p><p className="company-address">Адрес компании по официальному сайту: 644105, Омск, ул. 22-го Партсъезда, 51.</p><a href={OFFICIAL_URL} target="_blank" rel="noreferrer" className="text-link">Открыть сайт «Сладонеж» <span>↗</span></a></div><div className="story-stamp">ОМСК<br />СЛАДОСТИ<br /><span>СЛАДОНЕЖ</span></div></section>
  <section className="request-section" id="request"><div className="request-note"><div className="eyebrow">ПОДБОР СЛАДКОГО ПОДАРКА</div><h2>Что положить<br />в праздник?</h2><p>Оставьте контакты, повод и бюджет. Это форма учебного проекта; для покупки используйте официальный сайт.</p><a className="text-link" href={OFFICIAL_URL} target="_blank" rel="noreferrer">Перейти к покупке на официальном сайте ↗</a><span className="response-note">ФОРМА ДЛЯ ДЕМОНСТРАЦИИ ПРОЕКТА</span></div>
  <form className="request-form" onSubmit={submit}><div className="field-row"><label>Ваше имя<input required minLength="2" maxLength="60" autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Как к вам обращаться" /></label><label>Номер телефона<input required type="tel" autoComplete="tel" pattern="[+0-9() -]{10,20}" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+7 900 000-00-00" /></label></div><div className="field-row"><label>Повод<select value={form.occasion} onChange={e => setForm({ ...form, occasion: e.target.value })}><option>Новый год</option><option>Подарок близким</option><option>Тайный Санта</option><option>Для себя</option><option>Другое</option></select></label><label>Бюджет<select value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })}><option>До 2 000 ₽</option><option>2 000–5 000 ₽</option><option>5 000–10 000 ₽</option><option>Подберём вместе</option></select></label></div><label className="wide-field">Пара слов о подарке <span>НЕОБЯЗАТЕЛЬНО</span><textarea maxLength="300" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="Какие сладости нравятся?" /></label><label className="consent">
  <input
    type="checkbox"
    checked={consent}
    onChange={e => setConsent(e.target.checked)}
    required
  />
  <span>
    Даю согласие на обработку персональных данных в целях ответа на заявку.
    Ознакомился(ась) с <a href="/privacy" target="_blank" rel="noreferrer">политикой обработки персональных данных</a>.
  </span>
</label><div className="form-bottom"><button className="button button-dark" disabled={busy}>{busy ? 'Отправляем…' : <>Получить подборку <span>↗</span></>}</button><small>Отправляя форму, вы соглашаетесь на обработку данных для ответа на заявку.</small></div>{status && <p className={status.startsWith('Спасибо') ? 'form-success' : 'form-error'} role="status">{status}</p>}</form></section></main>
  <footer className="site-footer"><a className="wordmark" href="#">сладкий<span>Омск</span></a><span>Учебный концепт на основе каталога «Сладонеж»</span><a className="footer-official" href={OFFICIAL_URL} target="_blank" rel="noreferrer">Официальный сайт ↗</a><button className="admin-link" onClick={() => setAdmin(true)}>Для владельца</button></footer>{admin && <Admin close={() => setAdmin(false)} />}</>
}
export default App

