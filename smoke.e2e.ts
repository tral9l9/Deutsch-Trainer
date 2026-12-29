import { test, expect } from '@playwright/test';
test('published build opens and starts a drill', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/Deutsch-Trainer/');
  await expect(page.getByRole('button', { name: 'Начать тренировку ↗' })).toBeVisible();
  await page.getByRole('button', { name: 'Начать тренировку ↗' }).click();
  await expect(page.getByRole('button', { name: 'Проверить', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('mobile drill preserves mode and errors, retries and saves history', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/Deutsch-Trainer/');
  await page.getByRole('button', { name: 'Начать тренировку ↗' }).click();
  const settings = page.locator('.study-controls details');
  const mode = page.getByRole('combobox', { name: 'Режим тренировки' });
  await expect(mode).toHaveCount(0);
  await settings.locator('summary').click();
  await expect(mode).toBeVisible();
  await mode.selectOption('tail_given');
  await settings.locator('summary').click();
  await expect(mode).toHaveCount(0);
  await page.getByRole('button', { name: 'Клавиатура', exact: true }).click();
  const input = page.getByRole('textbox', { name: 'Введи немецкую фразу' });
  await input.fill('Ich heute bin');
  await page.getByRole('button', { name: 'Проверить', exact: true }).click();
  await expect(page.getByText('Ошибок: 1', { exact: true })).toBeVisible();
  await expect(page.getByText('Лишнее слово в ответе №2')).toBeVisible();
  await input.fill('Du bist');
  await expect(page.getByText('Лишнее слово в ответе №2')).toHaveCount(0);
  await page.getByRole('button', { name: 'Проверить', exact: true }).click();
  await expect(page.getByText('Следующее слово: I…', { exact: true })).toBeVisible();
  await settings.locator('summary').click();
  await mode.selectOption('head_given');
  await expect(page.getByText('Ошибок: 2', { exact: true })).toBeVisible();
  await mode.selectOption('tail_given');
  await settings.locator('summary').click();
  await input.fill('Ich bin');
  await page.getByRole('button', { name: 'Проверить', exact: true }).click();
  await expect(page.locator('.rating-grid button')).toHaveCount(4);
  await expect(page.locator('.grade-1')).toHaveClass(/recommended/);
  const boxes = await page
    .locator('.rating-grid button')
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top));
  expect(new Set(boxes).size).toBe(1);
  await page.getByText('Инструменты', { exact: true }).click();
  await page.getByRole('button', { name: 'Shadowing', exact: true }).click();
  await expect(page.getByRole('button', { name: '● Записать себя' })).toBeVisible();
  await page.locator('.grade-1').click();
  await settings.locator('summary').click();
  await expect(mode).toHaveCount(1);
  await expect(mode).toHaveValue('tail_given');
  await settings.locator('summary').click();
  await expect(mode).toHaveCount(0);
  await expect(page.getByText('Ошибок: 0', { exact: true })).toBeVisible();
  await expect
    .poll(async () =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const req = indexedDB.open('fluency-v1');
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        try {
          return await new Promise((resolve, reject) => {
            const req = db.transaction('state').objectStore('state').get('main');
            req.onsuccess = () => resolve(req.result?.value?.events?.[0]);
            req.onerror = () => reject(req.error);
          });
        } finally {
          db.close();
        }
      }),
    )
    .toMatchObject({ id: '1', ok: false, rating: 1, errors: 2, hints: 1, mode: 'tail_given' });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Начать тренировку ↗' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('fluency-drill-mode'))).toBe('tail_given');
  await page.getByRole('button', { name: 'Работа над ошибками' }).click();
  await settings.locator('summary').click();
  await expect(mode).toHaveValue('tail_given');
  await settings.locator('summary').click();
  await page.getByText('История ответов', { exact: true }).click();
  await expect(page.locator('.answer-history li')).toContainText('Ошибок: 2 · Подсказок: 1');
});

test('shadowing records and deletes local audio', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', permissions: ['microphone'] });
  try {
    const page = await context.newPage();
    await page.goto('/Deutsch-Trainer/');
    await page.getByRole('button', { name: 'Начать тренировку ↗' }).click();
    await page.getByRole('button', { name: 'Показать ответ', exact: true }).click();
    await page.getByText('Инструменты', { exact: true }).click();
    await page.getByRole('button', { name: 'Shadowing', exact: true }).click();
    await page.getByRole('button', { name: '● Записать себя' }).click();
    await expect(page.getByText('Идёт запись (до 30 секунд)…')).toBeVisible();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: '■ Остановить' }).click();
    await expect(page.locator('audio')).toHaveAttribute('src', /^blob:/);
    await page.getByRole('button', { name: 'Удалить запись' }).click();
    await expect(page.locator('audio')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('installed service worker opens trainer offline', async ({ page, context }) => {
  await page.goto('/Deutsch-Trainer/');
  await expect(page.getByRole('button', { name: 'Начать тренировку ↗' })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Начать тренировку ↗' }).click();
  await expect(page.getByRole('button', { name: 'Проверить', exact: true })).toBeVisible();
});

test('fullscreen control is present and tracks browser state', async ({ page }) => {
  await page.goto('/Deutsch-Trainer/');
  const b = page.getByRole('button', { name: 'Полный экран', exact: true });
  await expect(b).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => document.documentElement,
    });
    document.dispatchEvent(new Event('fullscreenchange'));
  });
  await expect(page.getByRole('button', { name: 'Выйти из полного экрана' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('practice saves errors, keeps FSRS empty and targets article confusions', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/Deutsch-Trainer/');
  await page.getByRole('button', { name: 'Артикли', exact: true }).click();
  await page.locator('.start').click();
  await expect(page.locator('.prompt')).toContainText('Schlüssel');
  const other = page.locator('.choice-grid button').filter({ hasNotText: /^den$/ }).first();
  await other.click();
  await page.getByRole('button', { name: 'den', exact: true }).click();
  await page.getByRole('button', { name: 'Дальше →' }).click();
  await expect(page.locator('.session-meter')).toContainText('2 / 10');
  await page.getByRole('button', { name: 'Открыть меню' }).click();
  await page.getByRole('button', { name: 'Прогресс', exact: true }).click();
  await expect(page.getByText('Где возникают ошибки')).toBeVisible();
  await expect(page.getByLabel('Охват базы')).toHaveAttribute('value', '0');
  await page.getByRole('button', { name: 'Закрепить фразы (1)' }).click();
  for (const word of ['Gibst', 'du', 'mir', 'den', 'Schlüssel?']) {
    await page.locator('.options').getByRole('button', { name: word, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Завершить практику' }).click();
  await expect(page.locator('.daily-limits')).toContainText('0 / 10');
  await expect(page.locator('.day-ring b')).toHaveText('10');
  await expect(page.locator('.result-note')).toContainText('1 из 1');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('exercises open, accept a correct answer and advance', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const kind of [
    'mixed',
    'speed',
    'reverse',
    'listen',
    'dictation',
    'dialogue',
    'context',
    'grammar',
    'verb',
    'government',
    'speak',
  ]) {
    await page.goto('/Deutsch-Trainer/');
    await page.locator('#activity').selectOption(kind);
    await page.locator('.start').click();
    await expect(page.locator('.practice')).toBeVisible();
    if (kind === 'listen' || kind === 'dictation') {
      await expect(page.locator('.practice')).not.toContainText('Ich bin gleich da.');
      await page.getByRole('button', { name: 'Слушать фразу' }).click();
      await expect(page.getByText('Послушать ещё раз')).toBeVisible();
    }
    if (kind === 'speed') await expect(page.locator('.clock')).toBeVisible();
    if (kind === 'dialogue') await expect(page.locator('.bubble')).toBeVisible();
    if (kind === 'speak') await expect(page.getByRole('button', { name: 'Произнести ответ' })).toBeVisible();
    if (kind === 'mixed') {
      for (const word of ['Ich', 'bin', 'gleich', 'da.'])
        await page.locator('.options').getByRole('button', { name: word, exact: true }).click();
    } else if (['reverse', 'listen', 'grammar', 'verb', 'government'].includes(kind)) {
      const answer =
        kind === 'government' ? 'an' : kind === 'verb' ? 'bin' : kind === 'grammar' ? 'ich' : 'Я скоро буду.';
      await page.locator('.choice-grid').getByRole('button', { name: answer, exact: true }).click();
    } else {
      await page.getByLabel('Ответ по-немецки').fill('Ich bin gleich da');
      await page.getByRole('button', { name: 'Проверить', exact: true }).click();
    }
    await expect(page.locator('.result-note')).toContainText('Верно');
    await expect(page.getByRole('button', { name: 'Дальше →' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('speech response uses de-DE and can be corrected before checking', async ({ page }) => {
  await page.addInitScript(() => {
    class TestRecognition {
      lang = '';
      onresult?: (e: unknown) => void;
      onend?: () => void;
      start() {
        if (this.lang !== 'de-DE') throw Error('wrong language');
        this.onresult?.({ results: [[{ transcript: 'Ich bin hier' }]] });
        this.onend?.();
      }
      abort() {}
      stop() {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: TestRecognition });
  });
  await page.goto('/Deutsch-Trainer/');
  await page.locator('#activity').selectOption('speak');
  await page.locator('.start').click();
  await page.getByText('Произнести ответ').click();
  const input = page.getByLabel('Ответ по-немецки');
  await expect(input).toHaveValue('Ich bin hier');
  await input.fill('Ich bin gleich da');
  await page.getByRole('button', { name: 'Проверить', exact: true }).click();
  await expect(page.locator('.result-note')).toContainText('Верно');
});

test('extra practice leaves a scheduled FSRS card intact across reload and export', async ({ page }) => {
  await page.goto('/Deutsch-Trainer/');
  await page.locator('.start').click();
  await page.getByRole('button', { name: 'Показать ответ', exact: true }).click();
  await page.locator('.grade-1').click();
  const saved = async () =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open('fluency-v1');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      try {
        return await new Promise<{ card: string; count: number }>((resolve, reject) => {
          const r = db.transaction('state').objectStore('state').get('main');
          r.onsuccess = () =>
            resolve({ card: JSON.stringify(r.result.value.cards['1']), count: r.result.value.events.length });
          r.onerror = () => reject(r.error);
        });
      } finally {
        db.close();
      }
    });
  await expect.poll(async () => (await saved()).count).toBe(1);
  const first = await saved();
  expect(JSON.parse(first.card).reps).toBe(1);
  await page.reload();
  await page.locator('#activity').selectOption('speed');
  await page.locator('.start').click();
  await page.getByLabel('Ответ по-немецки').fill('Ich bin gleich da');
  await page.getByRole('button', { name: 'Проверить', exact: true }).click();
  await page.getByRole('button', { name: 'Дальше →' }).click();
  await expect.poll(saved).toEqual({ card: first.card, count: 2 });
  await page.reload();
  await expect(page.locator('.daily-limits')).toContainText('1 / 10');
  await expect(page.locator('.daily-limits')).toContainText('0 / 100');
  await page.getByRole('button', { name: 'Открыть меню' }).click();
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.evaluate(() => localStorage.setItem('fluency-ai-keys-v1', JSON.stringify([{provider:'gemini',apiKey:'TEST_SECRET_UNRELATED',enabled:false}])));
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: /Экспорт резервной копии/ }).click();
  const stream = await (await pending).createReadStream();
  let json = '';
  stream.setEncoding('utf8');
  for await (const data of stream) json += data;
  expect(json).not.toContain('TEST_SECRET_UNRELATED');
  const backup = JSON.parse(json);
  expect(backup.cards['1']).toMatchObject({ reps: 1, due: JSON.parse(first.card).due });
  expect(backup.events[1]).toMatchObject({ practice: true, activity: 'speed', ok: true });
});

test('card studio edits built-in cards, saves AI drafts and keeps favorites after reload',async({page})=>{
 await page.setViewportSize({width:360,height:800});
 await page.goto('/Deutsch-Trainer/');
 const library=async()=>{await page.getByRole('button',{name:'Открыть меню'}).click();await page.getByRole('button',{name:'База',exact:true}).click()};
 await library();
 await page.getByRole('textbox',{name:'Поиск'}).fill('Ich bin gleich da');
 const first=page.locator('section').first();
 await first.getByRole('button',{name:'В избранное'}).click();
 await first.getByRole('button',{name:'Изменить'}).click();
 await page.getByLabel('Колода / тема').fill('Работа');
 await page.getByLabel('Грамматика и объяснение').fill('Проверка редактора');
 await page.getByRole('button',{name:'Сохранить карточку'}).click();
 await expect(page.getByRole('heading',{name:/Библиотека/})).toBeVisible();
 await expect(page.getByText('Проверка редактора')).toBeVisible();
 await expect(page.getByRole('button',{name:'Убрать из избранного'})).toBeVisible();
 await page.reload();await library();
 await page.getByRole('button',{name:'★ Избранное'}).click();
 await expect(page.getByText('Проверка редактора')).toBeVisible();
 await page.getByRole('button',{name:'★ Избранное'}).click();
 await page.getByRole('button',{name:'＋ Новая карточка / ИИ'}).click();
 await page.getByText('✨ Создать с ИИ').click();
 await page.getByLabel('Язык',{exact:true}).selectOption('zh-CN');
 await page.getByLabel('Ответ JSON').fill(JSON.stringify({de:'你好',ru:'Привет',forms:'nǐ hǎo',rule:'Приветствие',exampleDe:'你好！',exampleRu:'Здравствуйте!'}));
 await page.getByRole('button',{name:'Импортировать ответ ИИ'}).click();
 await page.getByLabel('Колода / тема').fill('Китайский');
 await page.getByRole('button',{name:'Сохранить карточку'}).click();
 await page.getByRole('combobox',{name:'Язык'}).selectOption('zh-CN');
 await expect(page.getByText('你好',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Учить выбранные по FSRS'}).click();
 await page.getByRole('button',{name:'Показать ответ'}).click();
 await expect(page.getByText('你好',{exact:true})).toBeVisible();
 await page.locator('.grade-3').click();
 await page.reload();await library();
 await page.getByRole('combobox',{name:'Язык'}).selectOption('zh-CN');
 await page.getByRole('button',{name:'В архив',exact:true}).click();
 await expect(page.getByText('Найдено: 0')).toBeVisible();
 await page.getByRole('button',{name:'Архив',exact:true}).click();
 await expect(page.getByText('你好',{exact:true})).toBeVisible();
});

test('photo generation sends compressed image to configured Gemini after explicit action',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('fluency-ai-keys-v1',JSON.stringify([{id:'1',label:'Test',provider:'gemini',model:'test',apiKey:'FAKE_KEY',enabled:true,status:'ok'}])));
 let requests=0;
 await page.route('https://generativelanguage.googleapis.com/**',async route=>{
  requests++;
  const data=route.request().postDataJSON();expect(data.contents[0].parts[1].inlineData.mimeType).toBe('image/jpeg');
  await route.fulfill({json:{candidates:[{content:{parts:[{text:JSON.stringify({de:'die Tasse',ru:'чашка',forms:'die Tassen',rule:'Артикль die',exampleDe:'Die Tasse ist leer.',exampleRu:'Чашка пустая.'})}]}}]}});
 });
 await page.goto('/Deutsch-Trainer/');
 await page.getByRole('button',{name:'Открыть меню'}).click();await page.getByRole('button',{name:'База',exact:true}).click();
 await page.getByRole('button',{name:'＋ Новая карточка / ИИ'}).click();
 await page.getByText('✨ Создать с ИИ').click();
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=160;c.height=100;const ctx=c.getContext('2d')!;ctx.fillStyle='red';ctx.fillRect(0,0,160,100);return c.toDataURL('image/png').split(',')[1]});
 const image=Buffer.from(png,'base64');
 await page.getByLabel('Фото с камеры или галереи').setInputFiles({name:'test.png',mimeType:'image/png',buffer:image});
 await expect(page.getByAltText('Фото для анализа')).toBeVisible();
 expect(requests).toBe(0);
 await page.getByLabel('Источник ИИ').selectOption('cloud');
 await page.getByRole('button',{name:'Отправить в ИИ и создать'}).click();
 await expect(page.getByLabel('Выражение',{exact:true})).toHaveValue('die Tasse');
 expect(requests).toBe(1);
 await page.getByRole('button',{name:'Сохранить карточку'}).click();
 await expect(page.getByText('die Tasse',{exact:true})).toBeVisible();
});

 test('paused training and interface preferences survive reload', async ({page})=>{
 await page.goto('/Deutsch-Trainer/');
 await page.getByRole('button',{name:'Начать тренировку ↗'}).click();
 await page.getByLabel('Интерфейс обучения',{exact:true}).click();
 await page.getByLabel('Focus Mode').check();
 await expect(page.locator('main')).toHaveClass(/study-focus/);
 await page.getByRole('button',{name:'Закрыть настройки',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 await expect(page.getByRole('button',{name:/Продолжить тренировку/})).toBeVisible();
 await expect.poll(()=>page.evaluate(async()=>{const db=await new Promise<IDBDatabase>((resolve,reject)=>{const q=indexedDB.open('fluency-v1');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});try{return await new Promise(resolve=>{const q=db.transaction('state').objectStore('state').get('main');q.onsuccess=()=>resolve(q.result?.value?.resume?.index)})}finally{db.close()}})).toBe(0);
 await page.reload();
 await page.getByRole('button',{name:/Продолжить тренировку/}).click();
 await expect(page.locator('main')).toHaveClass(/study-focus/);
 await expect(page.getByRole('button',{name:'Проверить',exact:true})).toBeVisible();
 });

test('transformations train case and speed accepts a reviewed alternative', async ({page})=>{
  await page.goto('/Deutsch-Trainer/');
  await page.locator('#activity').selectOption('transform');
  await page.locator('.start').click();
  await expect(page.locator('.practice h1')).toContainText('Ich gebe dir den Schlüssel');
  await page.locator('.practice textarea').fill('Ich gebe ihm den Schlüssel');
  await page.locator('.practice button.primary').click();
  await expect(page.locator('.result-note')).toContainText('Верно');
  await page.goto('/Deutsch-Trainer/');
  await page.locator('#activity').selectOption('speed');
  await page.locator('.start').click();
  await page.locator('.practice textarea').fill('Gleich bin ich da.');
  await page.locator('.practice button.primary').click();
  await expect(page.locator('.practice')).toContainText('Твой вариант принят');
});

test('offline verb dictionary separates senses and reveals examples on demand',async({page,context})=>{
  await page.goto('/Deutsch-Trainer/');
  await page.getByRole('button',{name:'Открыть меню'}).click();
  await page.getByRole('button',{name:'База',exact:true}).click();
  await context.setOffline(true);
  await page.getByText('Словарь глаголов',{exact:false}).click();
  await page.getByLabel('Поиск глагола').fill('ist umgegangen');
  await expect(page.locator('.verb-list button')).toContainText('umgehen');
  await page.getByLabel('Поиск глагола').fill('geholfen');
  await page.locator('.verb-list button').filter({hasText:'helfen'}).click();
  await expect(page.locator('.verb-model')).toHaveText(['Dativ + (bei + Dativ)','gegen + Akkusativ']);
  await page.getByText('Вспомнить без подсказок').click();
  await expect(page.locator('.verb-example').first()).toBeHidden();
  await page.getByText('Сверить ответ').first().click();
  await expect(page.locator('.verb-example').first()).toContainText('Hilfst du mir');
});

test('legacy module migrates and home section trains independently',async({page})=>{
 await page.goto('/Deutsch-Trainer/');
 const selector=page.getByRole('combobox',{name:'Учебная база'});
 await expect(selector).toBeVisible();
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('fluency-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  try{await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction('state','readwrite'),table=tx.objectStore('state'),r=table.get('main');
   r.onsuccess=()=>{const v=r.result.value;const items=[{id:'a',de:'Wo tut es weh?',ru:'Где болит?',register:'patient'},{id:'b',de:'Der Patient berichtet.',ru:'Пациент сообщает.',register:'professional'}];v.modules=[{module_id:'TEST',items,filters:[{id:'patient',label:'Patientensprache',match:{register:'patient'}}]}];v.phrases.push(...items.map(p=>({...p,id:'module:TEST:'+p.id,sourceId:p.id,moduleId:'TEST',rule:'',forms:'',verb:'',collections:p.id==='a'?['TEST','TEST · Patientensprache']:['TEST']})));v.events.push({id:'module:TEST:a',at:1,ok:true,rating:3});table.put({id:'main',value:v})};
   tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);
  })}finally{db.close()}
 });
 await page.reload();
 await selector.selectOption('module:TEST');
 await expect(page.getByRole('combobox',{name:'Учебный раздел'})).toBeVisible();
 await page.getByRole('combobox',{name:'Учебный раздел'}).selectOption('patient');
 await page.getByRole('button',{name:'Начать тренировку ↗'}).click();
 await page.getByRole('button',{name:'Показать ответ',exact:true}).click();
 await expect(page.getByText('Wo tut es weh?',{exact:true}).first()).toBeVisible();
 await page.locator('.grade-3').click();
 await selector.selectOption('main');
 await expect(selector).toHaveValue('main');
 const states=await page.evaluate(async()=>{const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('fluency-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});try{return await new Promise<any[]>((resolve,reject)=>{const r=db.transaction('state').objectStore('state').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}finally{db.close()}});
 const main=states.find(x=>x.id==='main').value, mod=states.find(x=>x.id==='module:TEST').value;
 expect(main.phrases.some(p=>p.moduleId==='TEST')).toBe(false);
 expect(main.events.some(e=>e.id.startsWith('module:TEST:'))).toBe(false);
 expect(mod.phrases).toHaveLength(2);expect(mod.events).toHaveLength(2);expect(mod.cards['module:TEST:a'].reps).toBe(1);
 await selector.selectOption('module:TEST');
 await expect(page.getByRole('combobox',{name:'Учебный раздел'})).toBeVisible();
});

test('universal import previews, creates a base, preserves source fields and safely undoes',async({page})=>{
 await page.setViewportSize({width:360,height:800});
 await page.goto('/Deutsch-Trainer/');
 const selector=page.getByRole('combobox',{name:'Учебная база'});
 await expect(selector).toBeVisible();
 const settings=async()=>{await page.getByRole('button',{name:'Открыть меню'}).click();await page.getByRole('button',{name:'Настройки',exact:true}).click();};
 await settings();await page.getByRole('button',{name:'Импорт учебной базы'}).click();
 await page.getByLabel('Файл учебной базы').setInputFiles({name:'Test.csv',mimeType:'text/csv',buffer:Buffer.from('de,ru,grammar,family\nhelfen,помогать,Dativ,F1\ngehen,идти,,F2')});
 await expect(page.getByText('Предпросмотр карточки')).toBeVisible();
 await expect(page.getByText('помогать',{exact:true}).last()).toBeVisible();
 await page.getByRole('button',{name:'Далее: место импорта'}).click();
 await page.getByLabel('Название новой базы').fill('Universal test');
 await page.getByLabel('Подраздел импорта').fill('Verben');
 // No database is created before confirmation.
 await expect(selector.locator('option[value="module:Universal test"]')).toHaveCount(0);
 await page.getByRole('button',{name:'Подтвердить импорт'}).click();
 await expect(selector.locator('option[value="module:Universal test"]')).toHaveCount(1);
 await selector.selectOption('module:Universal test');
 await expect(page.getByLabel('Учебный раздел')).toContainText('Verben');
 await page.getByRole('button',{name:'Открыть меню'}).click();await page.getByRole('button',{name:'База',exact:true}).click();
 await page.getByText('Исходные поля импорта').first().click();await expect(page.getByText(/"family": "F1"/)).toBeVisible();
 await settings();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Отменить последний импорт'}).click();
 await expect(page.getByRole('status')).toContainText('Последний импорт отменён');
 await selector.selectOption('main');await expect(selector).toHaveValue('main');await expect(page.locator('.summary-line')).toContainText('108');
 await selector.selectOption('module:Universal test');await expect(page.locator('.summary-line')).toContainText('0 выражений');
});

test('classic Anki APKG is analyzed by local worker',async({page})=>{
 const {default:initSqlJs}=await import('sql.js');const {zipSync}=await import('fflate');
 const SQL=await initSqlJs();const db=new SQL.Database();
 db.run('CREATE TABLE col(models TEXT,decks TEXT);CREATE TABLE notes(id INTEGER,guid TEXT,mid INTEGER,tags TEXT,flds TEXT);CREATE TABLE cards(id INTEGER,nid INTEGER,did INTEGER);');
 db.run('INSERT INTO col VALUES (?,?)',[JSON.stringify({'1':{flds:[{name:'Front'},{name:'Back'}]}}),JSON.stringify({'1':{name:'Deutsch'}})]);
 db.run('INSERT INTO notes VALUES(1,\'A\',1,\' x \',?)',['помогать\x1f<b>helfen</b><img src="pixel.png">']);db.run('INSERT INTO cards VALUES(1,1,1)');
 const buffer=Buffer.from(zipSync({'collection.anki2':db.export(),media:Buffer.from(JSON.stringify({'0':'pixel.png'})),'0':Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=','base64')}));db.close();
 await page.goto('/Deutsch-Trainer/');await expect(page.getByRole('combobox',{name:'Учебная база'})).toBeVisible();
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
 const openImport=async()=>{await page.getByRole('button',{name:'Открыть меню'}).click();await page.getByRole('button',{name:'Настройки',exact:true}).click();await page.getByRole('button',{name:'Импорт учебной базы'}).click();};
 await openImport();
 await page.getByLabel('Файл учебной базы').setInputFiles({name:'test.apkg',mimeType:'application/octet-stream',buffer});
 await expect(page.getByText('Предпросмотр карточки')).toBeVisible({timeout:30000});await expect(page.getByRole('img',{name:'pixel.png'})).toBeVisible();
 await expect(page.getByText('helfen',{exact:true}).last()).toBeVisible();
 await page.getByRole('button',{name:'Далее: место импорта'}).click();
 await page.getByRole('button',{name:'Подтвердить импорт'}).click();
 await expect(page.getByRole('combobox',{name:'Учебная база'}).locator('option[value="module:test"]')).toHaveCount(1);
 await page.context().setOffline(true);await page.reload();
 await expect(page.getByRole('combobox',{name:'Учебная база'})).toBeVisible();await openImport();
 await page.getByLabel('Файл учебной базы').setInputFiles({name:'offline.apkg',mimeType:'application/octet-stream',buffer});
 await expect(page.getByText('Предпросмотр карточки')).toBeVisible({timeout:30000});await expect(page.getByRole('img',{name:'pixel.png'})).toBeVisible();
 await expect(page.getByText('helfen',{exact:true}).last()).toBeVisible();
});

test('import update and undo preserve existing FSRS card and history',async({page})=>{
 await page.goto('/Deutsch-Trainer/');await expect(page.getByRole('combobox',{name:'Учебная база'})).toBeVisible();
 await page.getByRole('button',{name:'Начать тренировку ↗'}).click();
 await page.getByRole('button',{name:'Клавиатура',exact:true}).click();
 await page.getByLabel('Введи немецкую фразу').fill('gleich da.');
 await page.getByRole('button',{name:'Проверить',exact:true}).click();
 // Use the ordinary finished answer and FSRS rating.
 await expect(page.locator('.grade-3')).toBeVisible();await page.locator('.grade-3').click();
 const saved=()=>page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('fluency-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  try{return await new Promise<any>((resolve,reject)=>{const r=db.transaction('state').objectStore('state').get('main');r.onsuccess=()=>resolve(r.result.value);r.onerror=()=>reject(r.error)})}finally{db.close()}
 });
 await expect.poll(async()=> (await saved()).events.length).toBe(1);
 const before=await saved();
 await page.getByRole('button',{name:'Открыть меню'}).click();await page.getByRole('button',{name:'Настройки',exact:true}).click();await page.getByRole('button',{name:'Импорт учебной базы'}).click();
 await page.getByLabel('Файл учебной базы').setInputFiles({name:'update.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([{de:before.phrases[0].de,ru:before.phrases[0].ru,rule:'Updated imported rule'}]))});
 await page.getByRole('button',{name:'Далее: место импорта'}).click();
 await page.getByLabel('Место импорта').selectOption('main');await page.getByLabel('Дубликаты импорта').selectOption('update');
 await page.getByRole('button',{name:'Подтвердить импорт'}).click();
 await expect.poll(async()=> (await saved()).phrases[0].rule).toBe('Updated imported rule');
 const after=await saved();expect(after.cards).toEqual(before.cards);expect(after.events).toEqual(before.events);expect(after.phrases.length).toBe(before.phrases.length);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Отменить последний импорт'}).click();
 await expect.poll(async()=> (await saved()).phrases[0].rule).toBe(before.phrases[0].rule);
 expect((await saved()).cards).toEqual(before.cards);expect((await saved()).events).toEqual(before.events);
});

test('card profiles reuse source rows, preserve checkpoints and FSRS on display edits, and back up independently',async({page,browser})=>{
 await page.setViewportSize({width:360,height:800});
 await page.goto('/Deutsch-Trainer/');
 const bases=page.getByRole('combobox',{name:'Учебная база'});
 await expect(bases).toBeVisible();
 const settings=async(p=page)=>{await p.getByRole('button',{name:'Открыть меню'}).click();await p.getByRole('button',{name:'Настройки',exact:true}).click();};
 const profileSettings=async()=>{await settings();await page.getByRole('button',{name:'Учебные профили',exact:true}).click()};
 await settings();await page.getByRole('button',{name:'Импорт учебной базы'}).click();
 const rows=[{de:'helfen',ru:'помогать',grammar:'Dativ',forms:'half',example_de:'Kannst du mir helfen?',group_id:'verbs'},{de:'gehen',ru:'идти',grammar:'in/zu',forms:'ging',example_de:'Ich gehe',group_id:'verbs'}];
 await page.getByLabel('Файл учебной базы').setInputFiles({name:'profile-data.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(rows))});
 await page.getByLabel('Сохранить шаблон сопоставления').check();
 await page.getByRole('button',{name:'Далее: место импорта'}).click();
 await page.getByLabel('Название новой базы').fill('Profiles test');
 await page.getByRole('button',{name:'Подтвердить импорт'}).click();
 await expect(bases.locator('option[value="module:Profiles test"]')).toHaveCount(1);
 await bases.selectOption('module:Profiles test');await expect(bases).toHaveValue('module:Profiles test');
 await profileSettings();await page.getByRole('button',{name:'Создать профиль',exact:true}).click();
 await page.getByLabel('Название профиля').fill('Управление');
 await page.getByLabel('Назначение поля de',{exact:true}).selectOption('ru');
 await page.getByLabel('Назначение поля ru',{exact:true}).selectOption('hidden');
 await page.getByLabel('Назначение поля grammar',{exact:true}).selectOption('de');
 await page.getByRole('button',{name:'Сохранить профиль',exact:true}).click();
 const select=page.getByRole('combobox',{name:'Учебный профиль'});
 await expect(select.locator('option:checked')).toHaveText('Управление');
 const grammarId=await select.inputValue();
 await expect(page.locator('.summary-line')).toContainText('2 выражений · 0');
 await page.getByRole('button',{name:'Открыть меню'}).click();await page.getByRole('button',{name:'База',exact:true}).click();
 await page.getByText('Исходные поля импорта').first().click();
 await expect(page.getByText('Связанные записи по явным идентификаторам · 1')).toBeVisible();
 await expect(page.getByText(/gehen — идти/)).toBeVisible();
 await page.getByRole('button',{name:'Открыть меню'}).click();await page.getByRole('button',{name:'Сегодня',exact:true}).click();
 await page.getByRole('button',{name:'Начать тренировку ↗'}).click();
 await expect(page.getByRole('heading',{name:'helfen',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Показать ответ',exact:true}).click();
 await expect(page.getByText('Dativ',{exact:true})).toBeVisible();
 await page.locator('.grade-3').click();
 await expect(page.getByRole('heading',{name:'gehen',exact:true})).toBeVisible();
 await select.selectOption('');await expect(select).toHaveValue('');
 await expect(page.locator('.summary-line')).toContainText('2 выражений · 0');
 await page.getByRole('button',{name:'Начать тренировку ↗'}).click();
 await expect(page.getByRole('heading',{name:'помогать',exact:true})).toBeVisible();
 await select.selectOption(grammarId);
 await expect(page.getByRole('button',{name:/Продолжить тренировку · 2\/2/})).toBeVisible();
 await page.reload();await expect(select).toHaveValue(grammarId);
 await expect(page.getByRole('button',{name:/Продолжить тренировку · 2\/2/})).toBeVisible();
 await profileSettings();await page.getByRole('button',{name:'Изменить профиль Управление'}).click();
 await page.getByLabel('Назначение поля forms',{exact:true}).selectOption('info');
 await page.getByRole('button',{name:'Сохранить профиль',exact:true}).click();
 await expect(select).toHaveValue(grammarId);await expect(page.locator('.summary-line')).toContainText('2 выражений · 1');
 await profileSettings();await page.getByRole('button',{name:'Изменить профиль Управление'}).click();
 await page.getByLabel('Назначение поля grammar',{exact:true}).selectOption('hidden');
 await page.getByLabel('Назначение поля forms',{exact:true}).selectOption('de');
 await page.getByRole('button',{name:'Сохранить отдельным профилем'}).click();
 await expect(select).not.toHaveValue(grammarId);await expect(select.locator('option')).toHaveCount(3);
 await expect(page.locator('.summary-line')).toContainText('2 выражений · 0');
 const newId=await select.inputValue();
 await settings();
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:/Экспорт резервной копии/}).click();
 const stream=await (await pending).createReadStream();let raw='';for await(const chunk of stream)raw+=chunk;
 const backup=JSON.parse(raw);
 expect(backup.phrases).toHaveLength(2);expect(backup.imports).toHaveLength(1);expect(backup.imports[0].rows).toEqual(rows);
 expect(backup.profiles).toHaveLength(2);expect(backup.templates).toHaveLength(1);
 expect(backup.events).toHaveLength(1);expect(Object.keys(backup.cards)).toEqual(['profile:'+grammarId+':0']);
 expect(backup.profileResumes[grammarId].index).toBe(1);expect(backup.resume.index).toBe(0);
 // A fresh browser context can restore the independent base, profiles, and both checkpoints.
 const fresh=await browser.newContext({baseURL:'http://127.0.0.1:4173'});
 try{
  const p=await fresh.newPage();await p.goto('/Deutsch-Trainer/');
  await expect(p.getByRole('combobox',{name:'Учебная база'})).toBeVisible();await settings(p);
  p.once('dialog',d=>d.accept());await p.getByLabel('Восстановление резервной копии',{exact:true}).setInputFiles({name:'profiles-backup.json',mimeType:'application/json',buffer:Buffer.from(raw)});
  const restoredBase=p.getByRole('combobox',{name:'Учебная база'});await expect(restoredBase.locator('option[value="module:Profiles test"]')).toHaveCount(1);
  await restoredBase.selectOption('module:Profiles test');const ps=p.getByRole('combobox',{name:'Учебный профиль'});
  await expect(ps).toHaveValue(newId);await ps.selectOption(grammarId);
  await p.getByRole('button',{name:/Продолжить тренировку · 2\/2/}).click();
  await expect(p.getByRole('heading',{name:'gehen',exact:true})).toBeVisible();
  await ps.selectOption('');await p.getByRole('button',{name:/Продолжить тренировку · 1\/2/}).click();
  await expect(p.getByRole('heading',{name:'помогать',exact:true})).toBeVisible();
 }finally{await fresh.close();}
});

test('Leitner and FSRS Classic preserve independent progress and resume a daily queue offline',async({page,browser})=>{
 await page.setViewportSize({width:360,height:800});
 await page.goto('/Deutsch-Trainer/');
 const bases=page.getByRole('combobox',{name:'Учебная база'});
 await expect(bases).toBeVisible();
 const nav=async(name:string,p=page)=>{await p.getByRole('button',{name:'Открыть меню'}).click();await p.getByRole('button',{name,exact:true}).click();};
 const method=async(m:string,p=page)=>{await nav('Настройки',p);await p.getByRole('combobox',{name:'Методика обучения'}).selectOption(m);};
 await nav('Настройки');await page.getByRole('button',{name:'Импорт учебной базы'}).click();
 await page.getByLabel('Файл учебной базы').setInputFiles({name:'leitner.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([{de:'helfen',ru:'помогать'},{de:'gehen',ru:'идти'}]))});
 await page.getByRole('button',{name:'Далее: место импорта'}).click();
 await page.getByRole('button',{name:'Подтвердить импорт'}).click();
 await expect(bases.locator('option[value="module:leitner"]')).toHaveCount(1);await bases.selectOption('module:leitner');
 await method('classic');await page.getByRole('button',{name:'Начать тренировку ↗'}).click();await page.getByRole('button',{name:'Показать ответ',exact:true}).click();await page.locator('.grade-3').click();
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 await method('leitner');await expect(page.getByRole('heading',{name:'Лейтнер',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Начать обучение',exact:true}).click();
 await page.getByRole('button',{name:'Прочитал и понял'}).click();
 await expect(page.getByRole('heading',{name:'Повторить сегодня ещё один раз для закрепления?'})).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'Продолжить занятие'}).click();
 await page.getByRole('button',{name:'Да, повторить в конце занятия'}).click();
 await page.getByRole('button',{name:'Прочитал и понял'}).click();await page.getByRole('button',{name:'Нет, достаточно'}).click();
 await expect(page.getByText('Дополнительное закрепление',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Показать ответ',exact:true}).click();await page.getByRole('button',{name:'Не вспомнил',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Занятие завершено'})).toBeVisible();
 await page.getByRole('button',{name:'К коробке'}).click();
 await expect(page.getByRole('button',{name:'Начать обучение',exact:true})).toBeDisabled();
 await method('hybrid');await expect(page.getByRole('button',{name:/Продолжить тренировку · 2\/2/})).toBeVisible();
 await method('leitner');await expect(page.getByRole('heading',{name:'Сегодня доступно: 0'})).toBeVisible();
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
 await page.context().setOffline(true);await page.reload();await expect(page.getByRole('heading',{name:'Сегодня доступно: 0'})).toBeVisible();await page.context().setOffline(false);
 await nav('Настройки');
 const download=page.waitForEvent('download');await page.getByRole('button',{name:/Экспорт резервной копии/}).click();
 const stream=await (await download).createReadStream();let raw='';for await(const chunk of stream)raw+=chunk;
 const backup=JSON.parse(raw);expect(backup.learningMethod).toBe('leitner');expect(Object.keys(backup.cards)).toHaveLength(1);expect(backup.events).toHaveLength(1);expect(Object.keys(backup.leitner.cards)).toHaveLength(2);expect(backup.leitner.queues.base.completed).toHaveLength(2);expect(Object.values<any>(backup.leitner.cards).every(c=>c.box===2&&c.errors===0)).toBe(true);expect(Object.values<any>(backup.leitner.cards).reduce((n,c)=>n+c.extras,0)).toBe(1);
 const context=await browser.newContext({baseURL:'http://127.0.0.1:4173'});
 try{const p=await context.newPage();await p.goto('/Deutsch-Trainer/');await expect(p.getByRole('combobox',{name:'Учебная база'})).toBeVisible();await nav('Настройки',p);p.once('dialog',d=>d.accept());await p.getByLabel('Восстановление резервной копии',{exact:true}).setInputFiles({name:'leitner-backup.json',mimeType:'application/json',buffer:Buffer.from(raw)});const b=p.getByRole('combobox',{name:'Учебная база'});await expect(b.locator('option[value="module:leitner"]')).toHaveCount(1);await b.selectOption('module:leitner');await expect(p.getByRole('heading',{name:'Сегодня доступно: 0'})).toBeVisible();}finally{await context.close();}
});
