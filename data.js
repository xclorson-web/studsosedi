// Единый слой доступа: Firestore в реальном режиме, localStorage в демонстрационном.
import { auth, db, hasFirebase } from './firebase.js';
import { seed } from './seed.js';
import { conversationId, reviewId, millis } from './model.js';
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, doc, onSnapshot, addDoc, setDoc, updateDoc, deleteDoc, query, where, orderBy, limitToLast, serverTimestamp } from 'firebase/firestore';

const dataKey = 'studsosedi-demo-v1';
const accountKey = 'studsosedi-account-v1';
const listeners = new Set();
const signal = () => listeners.forEach(fn => fn());
if (!hasFirebase) window.addEventListener('storage', e => {
  if (!e.key || e.key === dataKey || e.key === accountKey) signal();
});
function readDemo() {
  try { const raw = localStorage.getItem(dataKey); if (raw) return JSON.parse(raw); } catch { /* start with seed */ }
  localStorage.setItem(dataKey, JSON.stringify(seed));
  return JSON.parse(JSON.stringify(seed));
}
function changeDemo(fn) {
  const data = readDemo();
  fn(data);
  localStorage.setItem(dataKey, JSON.stringify(data));
  signal();
}
function watchDemo(selector, callback) {
  const fn = () => callback(selector(readDemo()));
  listeners.add(fn); fn();
  return () => listeners.delete(fn);
}
function getDemoUser() {
  const id = localStorage.getItem(accountKey);
  return id ? { uid: id, email: null } : null;
}
function ensureDemoAuth() {
  const user = getDemoUser();
  if (!user) throw new Error('Войдите в аккаунт.');
  return user.uid;
}
function snapshotList(ref, callback, error) {
  return onSnapshot(ref, s => callback(s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))), error);
}

export const api = {
  watchUser(cb) {
    if (hasFirebase) return onAuthStateChanged(auth, cb);
    const fn = () => cb(getDemoUser());
    listeners.add(fn); fn();
    return () => listeners.delete(fn);
  },
  async demoSignIn(id) {
    if (hasFirebase || !readDemo().users.some(u => u.id === id)) throw new Error('Демо-аккаунт не найден.');
    localStorage.setItem(accountKey, id); signal();
  },
  async signUp(name, email, password) {
    if (!hasFirebase) throw new Error('В демо-режиме выберите готовый аккаунт.');
    const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await setDoc(doc(db, 'users', user.uid), { name: name.trim() });
  },
  async signIn(email, password) {
    if (!hasFirebase) throw new Error('В демо-режиме выберите готовый аккаунт.');
    await signInWithEmailAndPassword(auth, email.trim(), password);
  },
  async saveProfile(name) {
    if (hasFirebase) return setDoc(doc(db, 'users', auth.currentUser.uid), { name: name.trim() });
    const id = ensureDemoAuth();
    changeDemo(data => { data.users = data.users.map(u => u.id === id ? { ...u, name: name.trim() } : u); });
  },
  async logout() {
    if (hasFirebase) return signOut(auth);
    localStorage.removeItem(accountKey); signal();
  },
  watchPublic(name, cb, error) {
    return hasFirebase ? snapshotList(collection(db, name), cb, error) : watchDemo(d => d[name], cb);
  },
  watchConversations(uid, cb, error) {
    const sel = d => d.conversations.filter(c => c.members.includes(uid));
    return hasFirebase
      ? snapshotList(query(collection(db, 'conversations'), where('members', 'array-contains', uid)), cb, error)
      : watchDemo(sel, cb);
  },
  watchMessages(id, uid, cb, error) {
    if (hasFirebase) return snapshotList(query(collection(db, 'conversations', id, 'messages'), orderBy('createdAt', 'asc'), limitToLast(100)), cb, error);
    return watchDemo(d => d.conversations.some(c => c.id === id && c.members.includes(uid))
      ? d.messages.filter(m => m.conversationId === id).sort((a, b) => millis(a.createdAt) - millis(b.createdAt)).slice(-100) : [], cb);
  },
  async createPost(form) {
    const authorId = hasFirebase ? auth.currentUser.uid : ensureDemoAuth();
    const data = { ...form, authorId, status: 'active' };
    if (hasFirebase) return addDoc(collection(db, 'posts'), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    changeDemo(d => d.posts.push({ ...data, id: crypto.randomUUID(), createdAt: Date.now(), updatedAt: Date.now() }));
  },
  async updatePost(id, changes) {
    if (hasFirebase) return updateDoc(doc(db, 'posts', id), { ...changes, updatedAt: serverTimestamp() });
    const uid = ensureDemoAuth();
    changeDemo(d => { const post = d.posts.find(p => p.id === id);
      if (!post || post.authorId !== uid) throw new Error('Нет доступа.');
      Object.assign(post, changes, { updatedAt: Date.now() });
    });
  },
  async deletePost(id) {
    if (hasFirebase) return deleteDoc(doc(db, 'posts', id));
    const uid = ensureDemoAuth();
    changeDemo(d => {
      if (!d.posts.some(p => p.id === id && p.authorId === uid)) throw new Error('Нет доступа.');
      d.posts = d.posts.filter(p => p.id !== id);
    });
  },
  async openConversation(post) {
    const uid = hasFirebase ? auth.currentUser.uid : ensureDemoAuth();
    if (uid === post.authorId || post.status !== 'active') throw new Error('Нельзя начать этот диалог.');
    const id = conversationId(post.id, uid);
    const data = { postId: post.id, topic: post.title, members: [post.authorId, uid] };
    if (hasFirebase) {
      // Для существующих диалогов интерфейс использует уже загруженный id.
      await setDoc(doc(db, 'conversations', id), data);
    } else changeDemo(d => { if (!d.conversations.some(c => c.id === id)) d.conversations.push({ ...data, id }); });
    return id;
  },
  async sendMessage(id, text) {
    const senderId = hasFirebase ? auth.currentUser.uid : ensureDemoAuth();
    if (hasFirebase) return addDoc(collection(db, 'conversations', id, 'messages'), { senderId, text, createdAt: serverTimestamp() });
    changeDemo(d => {
      if (!d.conversations.some(c => c.id === id && c.members.includes(senderId))) throw new Error('Нет доступа.');
      d.messages.push({ id: crypto.randomUUID(), conversationId: id, senderId, text, createdAt: Date.now() });
    });
  },
  async saveReview(targetId, rating, comment) {
    const reviewerId = hasFirebase ? auth.currentUser.uid : ensureDemoAuth();
    if (reviewerId === targetId) throw new Error('Нельзя оценить себя.');
    const id = reviewId(targetId, reviewerId);
    const data = { targetId, reviewerId, rating, comment };
    if (hasFirebase) return setDoc(doc(db, 'reviews', id), { ...data, updatedAt: serverTimestamp() });
    changeDemo(d => {
      if (!d.users.some(u => u.id === targetId)) throw new Error('Пользователь не найден.');
      d.reviews = d.reviews.filter(r => !(r.targetId === targetId && r.reviewerId === reviewerId));
      d.reviews.push({ ...data, id, updatedAt: Date.now() });
    });
  },
};
