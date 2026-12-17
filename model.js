// Общие функции: категории, поиск, сортировка, репутация.
export const CATEGORIES = [
  { id: 'study', label: 'Помощь с учёбой', icon: '✦', color: 'study' },
  { id: 'notes', label: 'Конспекты', icon: '▤', color: 'notes' },
  { id: 'team', label: 'Поиск напарника', icon: '◎', color: 'team' },
  { id: 'work', label: 'Подработка', icon: '◇', color: 'work' },
];
export const TYPES = { request: 'Ищу помощь', offer: 'Предлагаю помощь' };
export const categoryOf = id => CATEGORIES.find(c => c.id === id);
export const millis = value => value?.toMillis?.() ?? (typeof value === 'number' ? value : 0);
export const newest = (a, b) => millis(b.createdAt) - millis(a.createdAt);
export const conversationId = (postId, uid) => postId + '__' + uid;
export const reviewId = (targetId, uid) => targetId + '__' + uid;
export function reputation(reviews, uid) {
  const relevant = reviews.filter(r => r.targetId === uid && Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5);
  return { count: relevant.length, average: relevant.length ? relevant.reduce((s, r) => s + r.rating, 0) / relevant.length : null };
}
export function filterPosts(posts, { search = '', category = 'all', type = 'all', status = 'active', sort = 'new' } = {}, reviews = []) {
  const normalize = s => String(s ?? '').toLocaleLowerCase('ru').replace(/ё/g, 'е');
  const words = normalize(search).trim().split(/\s+/).filter(Boolean);
  return posts.filter(p => {
    const haystack = normalize([p.title, p.description, p.subject, categoryOf(p.category)?.label].join(' '));
    return (category === 'all' || p.category === category)
      && (type === 'all' || p.type === type)
      && (status === 'all' || p.status === status)
      && words.every(w => haystack.includes(w));
  }).sort((a, b) => sort === 'old' ? -newest(a, b)
    : sort === 'rating' ? ((reputation(reviews, b.authorId).average ?? 0) - (reputation(reviews, a.authorId).average ?? 0) || newest(a, b))
    : newest(a, b));
}
export function dateLabel(value) {
  const ms = millis(value);
  return ms ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(ms) : 'сейчас';
}
export function initials(name = '?') {
  return name.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase()).join('') || '?';
}
export function validatePost(form) {
  if (form.title.trim().length < 5 || form.title.trim().length > 100) return 'Заголовок: от 5 до 100 символов.';
  if (form.description.trim().length < 10 || form.description.trim().length > 1500) return 'Описание: от 10 до 1500 символов.';
  if (form.subject.trim().length > 70) return 'Предмет: не более 70 символов.';
  if (!categoryOf(form.category) || !Object.hasOwn(TYPES, form.type)) return 'Выберите категорию и тип.';
  return '';
}
