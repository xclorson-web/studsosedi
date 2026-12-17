import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './data';
import { hasFirebase, partialConfig } from './firebase';
import { demoUsers } from './seed';
import { CATEGORIES, TYPES, categoryOf, filterPosts, reputation, dateLabel, initials, validatePost, conversationId } from './model';

const fresh = { title: '', category: 'study', type: 'request', subject: '', description: '' };
const readableError = err => ({
  'auth/email-already-in-use': 'Этот email уже зарегистрирован.',
  'auth/invalid-email': 'Проверьте адрес электронной почты.',
  'auth/invalid-credential': 'Неверный email или пароль.',
  'auth/weak-password': 'Пароль должен содержать не менее 6 символов.',
  'auth/too-many-requests': 'Слишком много попыток. Попробуйте позже.',
  'permission-denied': 'Нет доступа. Проверьте права пользователя и правила Firestore.',
  'unavailable': 'Нет соединения с Firebase. Попробуйте ещё раз.',
}[err?.code] || err?.message || 'Произошла ошибка.');

function Avatar({ name, size = '' }) {
  const tones = ['violet', 'blue', 'green', 'peach'];
  const tone = tones[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % tones.length];
  return <span className={'avatar ' + tone + ' ' + size}>{initials(name)}</span>;
}
function Rating({ reviews, id }) {
  const r = reputation(reviews, id);
  return <span className="rating"><span aria-hidden="true">★</span> {r.average === null ? 'Нет оценок' : r.average.toFixed(1) + ' (' + r.count + ')'}</span>;
}
function Modal({ title, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    const handler = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);
  return <div className="overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Закрыть">×</button></div>
      {children}
    </section>
  </div>;
}
function AuthForm({ onClose, notify }) {
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (signup && name.trim().length < 2) throw new Error('Введите имя (минимум 2 символа).');
      if (signup) await api.signUp(name, email, pw); else await api.signIn(email, pw);
      onClose(); notify('Вы вошли в аккаунт.');
    } catch (e) { setError(readableError(e)); } finally { setBusy(false); }
  }
  if (!hasFirebase) return <>
    <p className="muted">Выберите тестовый аккаунт. Можно переключаться между студентами, чтобы проверить переписку и оценки. Настоящие email и пароль не нужны.</p>
    <div className="demo-list">{demoUsers.map(user => <button key={user.id} className="demo-user" onClick={async () => {
      try { await api.demoSignIn(user.id); onClose(); notify('Вход в демо-аккаунт выполнен.'); } catch (e) { setError(readableError(e)); }
    }}><Avatar name={user.name}/><span>{user.name}</span><span className="push muted">→</span></button>)}</div>
    {error && <p className="error">{error}</p>}
  </>;
  return <form onSubmit={submit} className="form">
    <div className="tab-switch"><button type="button" className={!signup ? 'active' : ''} onClick={() => {setSignup(false);setError('');}}>Вход</button><button type="button" className={signup ? 'active' : ''} onClick={() => {setSignup(true);setError('');}}>Регистрация</button></div>
    {signup && <label>Имя и фамилия<input required maxLength={70} value={name} onChange={e => setName(e.target.value)} placeholder="Анна Смирнова" autoComplete="name"/></label>}
    <label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="student@example.com"/></label>
    <label>Пароль<input required minLength={6} type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} /></label>
    {error && <p className="error">{error}</p>}
    <button className="primary full" disabled={busy}>{busy ? 'Подождите…' : signup ? 'Создать аккаунт' : 'Войти'}</button>
  </form>;
}
function PostForm({ post, onClose, notify }) {
  const [form, setForm] = useState(post ? Object.fromEntries(Object.keys(fresh).map(k => [k, post[k]])) : fresh);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = (k, v) => setForm(f => ({ ...f, [k]: v }));
  async function submit(e) {
    e.preventDefault(); setError('');
    const issue = validatePost(form);
    if (issue) return setError(issue);
    const data = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]));
    setBusy(true);
    try { if (post) await api.updatePost(post.id, data); else await api.createPost(data); onClose(); notify(post ? 'Объявление обновлено.' : 'Объявление опубликовано.'); }
    catch (e) { setError(readableError(e)); } finally { setBusy(false); }
  }
  return <form className="form" onSubmit={submit}>
    <label>Заголовок<input required minLength={5} maxLength={100} value={form.title} onChange={e => field('title', e.target.value)} placeholder="Например, помогите с лабораторной"/></label>
    <div className="form-pair"><label>Категория<select value={form.category} onChange={e => field('category', e.target.value)}>{CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
    <label>Тип объявления<select value={form.type} onChange={e => field('type', e.target.value)}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></div>
    <label>Предмет или навык <span className="muted">(необязательно)</span><input maxLength={70} value={form.subject} onChange={e => field('subject', e.target.value)} placeholder="Программирование"/></label>
    <label>Описание<textarea required minLength={10} maxLength={1500} rows={5} value={form.description} onChange={e => field('description', e.target.value)} placeholder="Расскажите, какая помощь нужна или что вы предлагаете…"/></label>
    <p className="muted">Не публикуйте личные данные. Детали можно обсудить в сообщениях.</p>
    {error && <p className="error">{error}</p>}
    <div className="actions"><button type="button" className="secondary" onClick={onClose}>Отмена</button><button className="primary" disabled={busy}>{busy ? 'Сохранение…' : post ? 'Сохранить' : 'Опубликовать'}</button></div>
  </form>;
}
function ReviewForm({ targetId, targetName, existing, onClose, notify }) {
  const [stars, setStars] = useState(existing?.rating ?? 5);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.saveReview(targetId, stars, comment.trim()); onClose(); notify('Оценка сохранена.'); }
    catch (e) {setError(readableError(e));} finally {setBusy(false);}
  }
  return <form className="form" onSubmit={submit}>
    <p>Оцените взаимодействие с пользователем <strong>{targetName}</strong>.</p>
    <div className="stars" role="group" aria-label="Оценка">{[1,2,3,4,5].map(n => <button type="button" key={n} className={stars >= n ? 'lit' : ''} aria-pressed={stars === n} aria-label={n + ' из 5'} onClick={() => setStars(n)}>★</button>)}</div>
    <label>Отзыв (необязательно)<textarea rows={3} maxLength={300} value={comment} onChange={e => setComment(e.target.value)} placeholder="Напишите, как прошло взаимодействие"/></label>
    {error && <p className="error">{error}</p>}
    <button className="primary full" disabled={busy}>{busy ? 'Сохранение…' : 'Сохранить оценку'}</button>
  </form>;
}
function ProfileForm({ profile, onClose, notify }) {
  const [name, setName] = useState(profile?.name ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return <form className="form" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setError('');
    try { if (name.trim().length < 2) throw new Error('Введите имя (минимум 2 символа).'); await api.saveProfile(name); onClose(); notify('Профиль сохранён.'); }
    catch (e) {setError(readableError(e));} finally {setBusy(false);}
  }}><label>Имя и фамилия<input required minLength={2} maxLength={70} value={name} onChange={e => setName(e.target.value)} /></label>
    {error && <p className="error">{error}</p>}
    <button className="primary full" disabled={busy}>{busy ? 'Сохранение…' : 'Сохранить'}</button>
  </form>;
}
function PostCard({ post, user, nameOf, reviews, onDetails, onWrite }) {
  const cat = categoryOf(post.category);
  const name = nameOf(post.authorId);
  return <article className="post-card">
    <div className="post-top"><span className={'category-tag ' + cat?.color}>{cat?.icon} {cat?.label}</span><span className="muted small">{dateLabel(post.createdAt)}</span></div>
    <div className="label-row"><span className={'type-tag ' + post.type}>{TYPES[post.type]}</span>{post.status === 'closed' && <span className="closed-tag">Закрыто</span>}</div>
    <button className="card-title" onClick={() => onDetails(post)}>{post.title}</button>
    <p className="post-description">{post.description}</p>
    {post.subject && <span className="subject"># {post.subject}</span>}
    <div className="post-bottom"><div className="person"><Avatar name={name}/><div><div className="person-name">{name}</div><Rating reviews={reviews} id={post.authorId}/></div></div>
      {user?.uid === post.authorId || post.status === 'closed' ? <button className="secondary compact" onClick={() => onDetails(post)}>Подробнее</button> : <button className="secondary compact" onClick={() => onWrite(post)}>Написать <span aria-hidden="true">↗</span></button>}
    </div>
  </article>;
}
function ChatPanel({ user, nameOf, conversations, selected, select, onRate, onError }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const bottom = useRef(null);
  const active = conversations.find(c => c.id === selected);
  const partner = active?.members.find(id => id !== user.uid);
  useEffect(() => {
    setText(''); setMessages([]);
    if (!active?.id) return;
    return api.watchMessages(active.id, user.uid, setMessages, err => onError(readableError(err)));
  }, [active?.id, user.uid, onError]);
  useEffect(() => {bottom.current?.scrollIntoView?.({ block: 'nearest' });}, [messages]);
  async function send(e) {
    e.preventDefault();
    const message = text.trim();
    if (!message || !active) return;
    setBusy(true);
    try {await api.sendMessage(active.id, message); setText('');} catch(e) {onError(readableError(e));}
    finally {setBusy(false);}
  }
  return <div className="chat-layout">
    <aside className="conversation-list">{conversations.length ? conversations.map(c => {
      const other = nameOf(c.members.find(id => id !== user.uid));
      return <button key={c.id} className={'conversation ' + (selected === c.id ? 'chosen' : '')} onClick={() => select(c.id)}><Avatar name={other}/><span><strong>{other}</strong><small>{c.topic}</small></span></button>;
    }) : <p className="muted padded">Диалогов пока нет. Откройте объявление и нажмите «Написать».</p>}</aside>
    <section className="chat-body">{active ? <>
      <div className="chat-header"><Avatar name={nameOf(partner)}/><div className="grow"><strong>{nameOf(partner)}</strong><div className="muted small">{active.topic}</div></div><button className="secondary compact" onClick={() => onRate(partner)}>★ Оценить</button></div>
      <div className="messages">{messages.length === 0 && <p className="muted center">Начните разговор. Напишите первое сообщение!</p>}{messages.map(m => <div key={m.id} className={'message ' + (m.senderId === user.uid ? 'mine' : '')}><span>{m.text}</span><small>{dateLabel(m.createdAt)}</small></div>)}<div ref={bottom}/></div>
      <form className="message-form" onSubmit={send}><input aria-label="Сообщение" maxLength={2000} value={text} onChange={e => setText(e.target.value)} placeholder="Напишите сообщение…" /><button className="primary" disabled={busy || !text.trim()}>Отправить</button></form>
    </> : <div className="empty"><span className="empty-icon">✉</span><h3>Личные сообщения</h3><p>Выберите диалог, чтобы начать общение.</p></div>}</section>
  </div>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [posts, setPosts] = useState([]);
  const [users, setUsers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState('board');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('active');
  const [sort, setSort] = useState('new');
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const close = React.useCallback(() => setModal(null), []);
  const notify = React.useCallback(message => { setNotice(message); setError(''); }, []);
  const showError = React.useCallback(message => {setError(message);setNotice('');}, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 3500); return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => api.watchUser(u => {setUser(u);setReady(true);}), []);
  useEffect(() => {
    const err = e => showError(readableError(e));
    const a = api.watchPublic('posts', p => {setPosts(p);setLoaded(true);}, e => {setLoaded(true);err(e);});
    const b = api.watchPublic('users', u => {setUsers(u);setUsersLoaded(true);}, err);
    const c = api.watchPublic('reviews', setReviews, err);
    return () => {a();b();c();};
  }, [showError]);
  useEffect(() => {
    setSelected(null); setConversations([]);
    if (!user?.uid) return;
    return api.watchConversations(user.uid, setConversations, e => showError(readableError(e)));
  }, [user?.uid, showError]);
  const nameOf = id => users.find(u => u.id === id)?.name ?? 'Студент';
  const profile = users.find(u => u.id === user?.uid);
  const visible = useMemo(() => filterPosts(page === 'mine' ? posts.filter(p => p.authorId === user?.uid) : posts, { category, search, type, status: page === 'mine' ? 'all' : status, sort }, reviews), [posts, category, search, type, status, sort, page, user?.uid, reviews]);
  const counts = Object.fromEntries(CATEGORIES.map(c => [c.id, posts.filter(p => p.category === c.id && p.status === 'active').length]));
  const activeCount = posts.filter(p => p.status === 'active').length;
  function resetFilters() {setCategory('all');setSearch('');setType('all');setStatus('active');setSort('new');}
  function requireUser(action) {
    if (!ready) return;
    if (!user) return setModal({ kind: 'auth' });
    if (!profile) return setModal({ kind: 'profile' });
    action();
  }
  function navigate(view) {
    if (view === 'board') {setPage(view);resetFilters();window.scrollTo(0, 0);return;}
    requireUser(() => {setPage(view);resetFilters();window.scrollTo(0, 0);});
  }
  function create() { requireUser(() => setModal({ kind: 'post' })); }
  function rate(id) { requireUser(() => {if (id !== user.uid) setModal({ kind: 'review', id });}); }
  function details(post) {setModal({kind:'details', id:post.id});}
  async function write(post) {
    requireUser(async () => {
      if (actionBusy) return;
      setActionBusy(true);
      try {
        const id = conversationId(post.id, user.uid);
        const existing = conversations.find(c => c.id === id);
        const actual = existing ? existing.id : await api.openConversation(post);
        setSelected(actual); setPage('messages'); close(); window.scrollTo(0, 0);
      } catch (e) {showError(readableError(e));} finally {setActionBusy(false);}
    });
  }
  async function logout() {
    try {await api.logout();setPage('board');resetFilters();close();notify('Вы вышли из аккаунта.');} catch(e) {showError(readableError(e));}
  }
  const detail = modal?.kind === 'details' ? posts.find(p => p.id === modal.id) : null;
  const targetReviews = modal?.kind === 'review' ? reviews.find(r => r.targetId === modal.id && r.reviewerId === user?.uid) : null;
  return <div className="shell">
    <header className="topbar"><div className="top-inner">
      <button className="brand" onClick={() => navigate('board')}><span className="brand-icon">↗</span><span>СтудСоседи<span className="brand-sub">Доска взаимопомощи</span></span></button>
      <nav className="top-nav" aria-label="Главное меню">
        <button className={page === 'board' ? 'current' : ''} onClick={() => navigate('board')}>Объявления</button>
        <button className={page === 'mine' ? 'current' : ''} onClick={() => navigate('mine')}>Мои объявления</button>
        <button className={page === 'messages' ? 'current' : ''} onClick={() => navigate('messages')}>Сообщения</button>
      </nav>
      <div className="account">{!ready ? <span className="muted">Загрузка…</span> : user ? <button className="account-button" onClick={() => setModal({kind:'account'})}><Avatar name={nameOf(user.uid)} size="large"/><span className="account-name">{nameOf(user.uid)}<small>Мой профиль</small></span><span aria-hidden="true">⌄</span></button> : <button className="secondary" onClick={() => setModal({kind:'auth'})}>Войти</button>}</div>
    </div></header>
    <main className="main">
      {!hasFirebase && <div className="demo-banner"><span><strong>Демо-режим.</strong> {partialConfig ? 'Конфигурация Firebase заполнена не полностью. ' : ''}Данные хранятся в этом браузере.</span><button onClick={() => { if (user) setModal({kind:'account'}); else setModal({kind:'auth'}); }}>{user ? 'Аккаунт' : 'Войти в демо'} →</button></div>}
      {error && <div className="alert error" role="alert">{error}<button onClick={() => setError('')} aria-label="Закрыть">×</button></div>}
      {notice && <div className="alert success" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Закрыть">×</button></div>}
      {user && usersLoaded && !profile && <div className="alert"><span>Заполните профиль, чтобы публиковать объявления и общаться.</span><button className="secondary compact" onClick={() => setModal({kind:'profile'})}>Заполнить</button></div>}
      {page === 'messages' && user ? <><div className="page-heading"><div><h1>Сообщения</h1><p>Обсуждайте детали помощи с другими студентами.</p></div><button className="secondary" onClick={() => navigate('board')}>К объявлениям</button></div><ChatPanel key={user.uid} user={user} nameOf={nameOf} conversations={conversations} selected={selected} select={setSelected} onRate={rate} onError={showError}/></> :
      <><section className="hero"><div><div className="eyebrow">СТУДЕНЧЕСКОЕ СООБЩЕСТВО</div><h1>{page === 'mine' ? 'Мои объявления' : 'Учиться проще вместе.'}</h1><p>{page === 'mine' ? 'Управляйте своими запросами и предложениями.' : 'Найдите помощь, поделитесь знаниями или соберите команду на лабораторную.'}</p><button className="primary hero-button" onClick={create}>＋ Создать объявление</button></div><div className="hero-art" aria-hidden="true"><div className="art-tile tile-one">✦</div><div className="art-tile tile-two">↗</div><div className="art-tile tile-three">☺</div><div className="art-tile tile-four">▤</div></div></section>
      <div className="board-layout">
        <aside className="sidebar"><div className="side-box"><h2>Категории</h2><button className={'cat-button ' + (category === 'all' ? 'selected' : '')} onClick={() => setCategory('all')}><span className="cat-icon all">⊞</span><span>Все объявления</span><small>{activeCount}</small></button>
          {CATEGORIES.map(c => <button key={c.id} className={'cat-button ' + (category === c.id ? 'selected' : '')} onClick={() => setCategory(c.id)}><span className={'cat-icon ' + c.color}>{c.icon}</span><span>{c.label}</span><small>{counts[c.id]}</small></button>)}</div>
          <div className="side-box"><h2>Как это работает?</h2><ol className="steps"><li>Найдите подходящее объявление.</li><li>Напишите автору и договоритесь.</li><li>После помощи оставьте оценку.</li></ol></div>
        </aside>
        <section className="results"><div className="filters"><label className="searchbox"><span aria-hidden="true">⌕</span><input aria-label="Поиск объявлений" placeholder="Поиск по названию, предмету…" value={search} onChange={e => setSearch(e.target.value)}/>{search && <button aria-label="Очистить поиск" onClick={() => setSearch('')}>×</button>}</label>
          <div className="filter-row"><select aria-label="Тип объявления" value={type} onChange={e => setType(e.target.value)}><option value="all">Все типы</option><option value="request">Ищу помощь</option><option value="offer">Предлагаю помощь</option></select>
          {page !== 'mine' && <select aria-label="Статус" value={status} onChange={e => setStatus(e.target.value)}><option value="active">Активные</option><option value="all">Все статусы</option><option value="closed">Закрытые</option></select>}
          <select aria-label="Сортировка" value={sort} onChange={e => setSort(e.target.value)}><option value="new">Сначала новые</option><option value="old">Сначала старые</option><option value="rating">По рейтингу</option></select><button className="plain" onClick={resetFilters}>Сбросить</button></div>
        </div><div className="result-heading"><h2>{category === 'all' ? 'Объявления' : categoryOf(category)?.label}</h2><span className="muted">{visible.length} найдено</span></div>
        {!loaded ? <div className="empty"><p>Загружаем объявления…</p></div> : visible.length ? <div className="card-grid">{visible.map(p => <PostCard key={p.id} post={p} user={user} nameOf={nameOf} reviews={reviews} onDetails={details} onWrite={write}/>)}</div> : <div className="empty"><span className="empty-icon">⌕</span><h3>Объявлений не найдено</h3><p>Измените фильтры или опубликуйте своё объявление.</p><button className="secondary" onClick={resetFilters}>Сбросить фильтры</button></div>}
        </section>
      </div></>}
      <footer>СтудСоседи · Студенческий проект <span>React + Firebase</span></footer>
    </main>
    {modal?.kind === 'auth' && <Modal title={hasFirebase ? 'Ваш аккаунт' : 'Войти в демо'} onClose={close}><AuthForm onClose={close} notify={notify}/></Modal>}
    {modal?.kind === 'post' && <Modal title={modal.post ? 'Редактировать объявление' : 'Новое объявление'} onClose={close}><PostForm post={modal.post} onClose={close} notify={notify}/></Modal>}
    {modal?.kind === 'review' && <Modal title="Оценить пользователя" onClose={close}><ReviewForm targetId={modal.id} targetName={nameOf(modal.id)} existing={targetReviews} onClose={close} notify={notify}/></Modal>}
    {modal?.kind === 'profile' && <Modal title="Редактировать профиль" onClose={close}><ProfileForm profile={profile} onClose={close} notify={notify}/></Modal>}
    {modal?.kind === 'account' && user && <Modal title="Мой профиль" onClose={close}><div className="profile-summary"><Avatar name={nameOf(user.uid)} size="huge"/><div><h3>{nameOf(user.uid)}</h3>{user.email && <p className="muted">{user.email}</p>}<Rating id={user.uid} reviews={reviews}/></div></div><p className="muted">Оценки формируются из отзывов других пользователей.</p><div className="actions"><button className="secondary" onClick={() => setModal({kind:'profile'})}>Изменить имя</button><button className="primary" onClick={logout}>Выйти</button></div></Modal>}
    {detail && <Modal title="Объявление" onClose={close}><div className="detail"><div className="label-row"><span className={'category-tag '+ categoryOf(detail.category)?.color}>{categoryOf(detail.category)?.label}</span><span className={'type-tag '+detail.type}>{TYPES[detail.type]}</span>{detail.status === 'closed' && <span className="closed-tag">Закрыто</span>}</div><h2>{detail.title}</h2>{detail.subject && <span className="subject"># {detail.subject}</span>}<p className="detail-copy">{detail.description}</p><div className="detail-person"><Avatar name={nameOf(detail.authorId)} size="large"/><div><strong>{nameOf(detail.authorId)}</strong><br/><Rating id={detail.authorId} reviews={reviews}/></div><span className="push muted">{dateLabel(detail.createdAt)}</span></div>
    {reviews.filter(r => r.targetId === detail.authorId && r.comment).length > 0 && <div className="review-list"><h3>Отзывы</h3>{reviews.filter(r => r.targetId === detail.authorId && r.comment).map(r => <div key={r.id} className="review"><strong>{nameOf(r.reviewerId)} · {r.rating}/5</strong><p>{r.comment}</p></div>)}</div>}
    <div className="actions wrap">{user?.uid === detail.authorId ? <>
      <button className="secondary" onClick={() => setModal({kind:'post',post:detail})}>Изменить</button>
      <button className="secondary" disabled={actionBusy} onClick={async () => {setActionBusy(true);try {await api.updatePost(detail.id,{status:detail.status === 'active' ? 'closed' : 'active'});notify('Статус обновлён.');} catch(e) {showError(readableError(e));} finally {setActionBusy(false);}}}>{detail.status === 'active' ? 'Закрыть' : 'Открыть снова'}</button>
      <button className="danger" disabled={actionBusy} onClick={async () => {if (!window.confirm('Удалить это объявление?')) return;setActionBusy(true);try {await api.deletePost(detail.id);close();notify('Объявление удалено.');} catch(e) {showError(readableError(e));} finally {setActionBusy(false);}}}>Удалить</button>
    </> : <><button className="secondary" onClick={() => rate(detail.authorId)}>★ Оценить автора</button>{detail.status === 'active' && <button className="primary" disabled={actionBusy} onClick={() => write(detail)}>Написать автору</button>}</>}</div></div></Modal>}
    {modal?.kind === 'details' && !detail && <Modal title="Объявление" onClose={close}><p>Объявление больше недоступно.</p></Modal>}
  </div>;
}
