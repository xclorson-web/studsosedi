import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterPosts, reputation, validatePost, conversationId, reviewId } from '../src/model.js';

const posts = [
  { id: 'a', title: 'Конспект по алгебре', description: 'Помогу с задачами', subject: 'Алгебра', category: 'notes', type: 'offer', status: 'active', authorId: 'u1', createdAt: 300 },
  { id: 'b', title: 'Нужна помощь с учёбой', description: 'Подготовка к тесту', subject: 'Математика', category: 'study', type: 'request', status: 'active', authorId: 'u2', createdAt: 100 },
  { id: 'c', title: 'Лабораторная', description: 'Требуется напарник', subject: 'Python', category: 'team', type: 'request', status: 'closed', authorId: 'u3', createdAt: 400 },
];
test('Поиск не зависит от регистра и ё/е, учитываются все слова', () => {
  assert.deepEqual(filterPosts(posts,{search:'УЧЕБОЙ МАТЕМАТИКА'}).map(x=>x.id), ['b']);
  assert.deepEqual(filterPosts(posts,{search:'неизвестно'}), []);
});
test('Категории, типы и статусы комбинируются', () => {
  assert.deepEqual(filterPosts(posts,{category:'notes',type:'offer'}).map(x=>x.id), ['a']);
  assert.deepEqual(filterPosts(posts,{category:'team'}), []);
  assert.deepEqual(filterPosts(posts,{status:'closed'}).map(x=>x.id), ['c']);
});
test('Сортировка по дате и рейтингу', () => {
  assert.deepEqual(filterPosts(posts,{sort:'old'}).map(x=>x.id), ['b','a']);
  assert.deepEqual(filterPosts(posts,{sort:'new'}).map(x=>x.id), ['a','b']);
  assert.deepEqual(filterPosts(posts,{sort:'rating'}, [{targetId:'u2', rating:5},{targetId:'u1',rating:3}]).map(x=>x.id), ['b','a']);
});
test('Рейтинг учитывает только допустимые оценки конкретного пользователя', () => {
  assert.deepEqual(reputation([{targetId:'a',rating:4},{targetId:'a',rating:5},{targetId:'b',rating:1},{targetId:'a',rating:99}], 'a'), {count:2,average:4.5});
  assert.deepEqual(reputation([], 'a'), {count:0,average:null});
});
test('Валидация объявлений', () => {
  const valid = {title:'Помощь с учёбой', description:'Требуется пояснение к задаче', subject:'Математика',type:'request',category:'study'};
  assert.equal(validatePost(valid), '');
  assert.notEqual(validatePost({...valid,title:' ' }), '');
  assert.notEqual(validatePost({...valid,description:'нет'}), '');
  assert.notEqual(validatePost({...valid,category:'x'}), '');
});
test('Идентификаторы диалога и оценки стабильны и зависят от участников', () => {
  assert.equal(conversationId('post','u'), 'post__u');
  assert.equal(reviewId('target','author'), 'target__author');
  assert.notEqual(reviewId('target','author'),reviewId('target','other'));
});
