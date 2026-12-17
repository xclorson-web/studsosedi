const hour = 3600000;
const now = Date.now();
export const demoUsers = [
  { id: 'demo-anna', name: 'Анна Смирнова' },
  { id: 'demo-ivan', name: 'Иван Петров' },
  { id: 'demo-maria', name: 'Мария Ким' },
  { id: 'demo-daniil', name: 'Даниил Волков' },
  { id: 'demo-lena', name: 'Елена Морозова' },
];
const post = (id, authorId, category, type, title, subject, description, ago) => ({
  id, authorId, category, type, title, subject, description,
  status: 'active', createdAt: now - ago * hour, updatedAt: now - ago * hour,
});
export const seed = {
  users: demoUsers,
  posts: [
    post('p1', 'demo-maria', 'study', 'request', 'Помощь с высшей математикой', 'Высшая математика', 'Готовлюсь к контрольной по интегралам. Буду рада, если кто-нибудь объяснит пару задач. Можем встретиться в библиотеке.', 2),
    post('p2', 'demo-ivan', 'notes', 'offer', 'Поделюсь конспектами по алгоритмам', 'Алгоритмы', 'Есть аккуратные конспекты за весь семестр с примерами и задачами. Могу отправить в личных сообщениях контакты для обмена.', 5),
    post('p3', 'demo-daniil', 'team', 'request', 'Ищу напарника на лабораторную', 'Программирование', 'Нужно сделать лабораторную работу на Python в паре. Давайте вместе разберёмся в задании и распределим части.', 8),
    post('p4', 'demo-lena', 'work', 'offer', 'Помощь с оформлением презентаций', 'Дизайн', 'Подработка на пару часов: нужно привести несколько учебных презентаций к единому стилю. Условия обсудим в личке.', 14),
    post('p5', 'demo-anna', 'study', 'offer', 'Разберём задачи по английскому', 'Английский язык', 'Могу помочь подготовиться к устному зачёту, потренировать произношение и разобрать грамматику.', 20),
    post('p6', 'demo-maria', 'notes', 'request', 'Нужен конспект последней лекции', 'Экономика', 'Пропустила занятие по микроэкономике. Кто-нибудь может поделиться записями за эту неделю?', 27),
  ],
  reviews: [
    { id: 'r1', targetId: 'demo-maria', reviewerId: 'demo-ivan', rating: 5, comment: 'Всё отлично!', updatedAt: now },
    { id: 'r2', targetId: 'demo-maria', reviewerId: 'demo-daniil', rating: 4, comment: 'Спасибо!', updatedAt: now },
    { id: 'r3', targetId: 'demo-ivan', reviewerId: 'demo-lena', rating: 5, comment: 'Отличные конспекты!', updatedAt: now },
    { id: 'r4', targetId: 'demo-daniil', reviewerId: 'demo-lena', rating: 5, comment: 'Хорошо поработали.', updatedAt: now },
    { id: 'r5', targetId: 'demo-anna', reviewerId: 'demo-ivan', rating: 5, comment: 'Очень помогла!', updatedAt: now },
  ],
  conversations: [
    { id: 'p2__demo-anna', postId: 'p2', topic: 'Поделюсь конспектами по алгоритмам', members: ['demo-ivan', 'demo-anna'] },
  ],
  messages: [{ id: 'm1', conversationId: 'p2__demo-anna', senderId: 'demo-ivan', text: 'Привет! У меня есть конспекты, могу поделиться.', createdAt: now - hour }],
};
