import type { Dict } from './index.ts'

const ru: Dict = {
  name: 'Kyrillou Eyecare',
  metaTitle: 'Kyrillou Eyecare · Оптика в Пафосе',
  metaDescription: 'Независимая оптика на улице Никодиму Милона, Пафос: проверка зрения, прогрессивные линзы, очки в тот же день и дизайнерские оправы.',
  tagline: 'Увидьте разницу.',
  hero: {
    label: 'Оптика в\u00a0Пафосе', // a one-letter preposition never ends a line
    address: 'Никодиму Милона 24–28, Пафос',
    directions: 'Как добраться',
    pause: 'Пауза видео',
    play: 'Воспроизвести видео',
    scroll: 'Листайте',
  },
  nav: {
    label: 'Разделы',
    collections: 'Коллекции',
    brands: 'Бренды',
    optometrist: 'Оптометрист',
    reviews: 'Отзывы',
    visit: 'Как нас найти',
    menu: 'Меню',
    close: 'Закрыть меню',
  },
  days: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
  closed: 'Закрыто',
  openNow: {
    server: 'Часы работы',
    open: 'Сейчас открыто · до {time}',
    closed: 'Закрыто · откроется {when} в {time}',
    today: 'сегодня',
    tomorrow: 'завтра',
  },
  collections: {
    title: 'Коллекции',
    optical: 'Оправы',
    sun: 'Солнечные очки',
    kids: 'Детские',
    viewer: 'Просмотр фото',
    prev: 'Предыдущее фото',
    next: 'Следующее фото',
    close: 'Закрыть просмотр',
  },
  optometrist: {
    title: 'Константина, ваш оптометрист',
    photo: 'Константина за своим столом в магазине, на фоне стены с солнцезащитными очками',
    services: [
      'Проверка зрения',
      'Прогрессивные линзы',
      'Очки в тот же день, часто готовы за несколько часов',
      'Детские очки',
    ],
  },
  brands: { title: 'На наших полках', more: 'и многое другое в магазине', pause: 'Остановить бегущий список' },
  reviews: { title: 'Отзывы', rating: '5.0 в Google', link: 'Читать отзывы' },
  visit: {
    title: 'Как нас найти',
    hours: 'Часы работы',
    call: 'Позвонить',
    google: 'Google Maps',
    apple: 'Apple Maps',
    instagram: 'Instagram',
    mapTitle: 'Карта: Kyrillou Eyecare на улице Никодиму Милона, Пафос',
  },
  footer: { title: 'Контакты, часы работы и язык', language: 'Язык', tiktok: 'TikTok', facebook: 'Facebook', top: 'Наверх' },
  // Site B only (under /b).
  b: { inside: 'Загляните внутрь', sign: 'Ищите тёмно-синюю вывеску' },
}

export default ru
