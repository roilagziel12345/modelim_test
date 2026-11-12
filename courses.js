/* Guided courses ("🧭 צריך עזרה?") registry.
   Each level lives in its own file: courses/<courseId>/<LEVEL_ID>.js and calls LEVEL(courseId, {...}).
   Level format:
     { id, order, icon, title, goal, final?, lesson: { html }, questions: [ q, ... ] }
   Question format:
     new question : { q, o: [correct, wrong, wrong, wrong], e: explanation, recap }   (o[0] is correct; shuffled on display)
     bank question: { ref: '<bank id>', recap }
   Validate with: node tools/course_check.js */
window.COURSES = [
  { id: 'nerode', prefix: 'NER', icon: '🧩', topic: 'nerode', title: 'אס״ד מינימלי ומשפט נרוד',
    promo: 'צריך עזרה עם נרוד?', blurb: 'מחלקות שקילות, ספירת מצבים והוכחה שהשפה לא רגולרית. הנושא היחיד שהופיע בכל 15 המבחנים.', levels: [] },
  { id: 'cfg', prefix: 'CFG', icon: '🌳', topic: 'cfg', title: 'כתיבת דקדוקים חופשיי הקשר',
    promo: 'צריך עזרה עם דקדוקים?', blurb: 'מתכונים לבניית דקדוק: זוגות תואמים, פירוק לחלקים, אי-שוויונות ולא-פלינדרומים.', levels: [] },
  { id: 'cfl', prefix: 'CFL', icon: '🥞', topic: 'cfl', title: 'שפות ח״ה: סגירות, בר-הלל וחומסקי',
    promo: 'צריך עזרה עם שפות ח״ה?', blurb: 'מתי שפה ח״ה ומתי לא, למה המשלים יכול להיות ח״ה, ומה עושים עם היררכיית חומסקי.', levels: [] },
  { id: 'closure', prefix: 'CLO', icon: '🧪', topic: 'closure', title: 'סגירות ו"תנו דוגמה"',
    promo: 'צריך עזרה עם "תנו דוגמה"?', blurb: 'ארגז הכלים של דוגמאות נגדיות: «∅», «Σ^*», «a^nb^n», ראשוניים, ואיך מוכיחים או מפריכים טענת סגירות.', levels: [] },
];

window.LEVEL = function (courseId, level) {
  const c = window.COURSES.find(x => x.id === courseId);
  if (!c) { console.error('LEVEL: unknown course', courseId); return; }
  level.course = courseId;
  c.levels.push(level);
  c.levels.sort((a, b) => a.order - b.order);
};
