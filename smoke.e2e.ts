import {test,expect} from '@playwright/test';
test('published build opens and starts a drill',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/Deutsch-Trainer/');await expect(page.getByRole('button',{name:'Начать тренировку ↗'})).toBeVisible();await page.getByRole('button',{name:'Начать тренировку ↗'}).click();await expect(page.getByRole('button',{name:'Проверить',exact:true})).toBeVisible();expect(errors).toEqual([])});

test('mobile drill preserves mode and errors, retries and saves history',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto('/Deutsch-Trainer/');
  await page.getByRole('button',{name:'Начать тренировку ↗'}).click();
  const mode=page.getByRole('combobox',{name:'Режим тренировки'});
  await mode.selectOption('tail_given');
  await page.getByRole('button',{name:'Клавиатура',exact:true}).click();
  const input=page.getByRole('textbox',{name:'Введи немецкую фразу'});
  await input.fill('Du bist');
  await page.getByRole('button',{name:'Проверить',exact:true}).click();
  await expect(page.getByText('Ошибок: 1',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Проверить',exact:true}).click();
  await expect(page.getByText('Следующее слово: I…',{exact:true})).toBeVisible();
  await mode.selectOption('head_given');
  await expect(page.getByText('Ошибок: 2',{exact:true})).toBeVisible();
  await mode.selectOption('tail_given');
  await input.fill('Ich bin');
  await page.getByRole('button',{name:'Проверить',exact:true}).click();
  await expect(page.locator('.rating-grid button')).toHaveCount(4);
  await expect(page.locator('.grade-1')).toHaveClass(/recommended/);
  const boxes=await page.locator('.rating-grid button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
  expect(new Set(boxes).size).toBe(1);
  await page.getByText('Инструменты',{exact:true}).click();
  await page.getByRole('button',{name:'Shadowing',exact:true}).click();
  await expect(page.getByRole('button',{name:'● Записать себя'})).toBeVisible();
  await page.locator('.grade-1').click();
  await expect(mode).toHaveCount(1);
  await expect(mode).toHaveValue('tail_given');
  await expect(page.getByText('Ошибок: 0',{exact:true})).toBeVisible();
  await expect.poll(async()=>page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('fluency-v1');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
    try{return await new Promise((resolve,reject)=>{const req=db.transaction('state').objectStore('state').get('main');req.onsuccess=()=>resolve(req.result?.value?.events?.[0]);req.onerror=()=>reject(req.error)})}finally{db.close()}
  })).toMatchObject({id:'1',ok:false,rating:1,errors:2,hints:1,mode:'tail_given'});
  await page.reload();
  await expect(page.getByRole('button',{name:'Начать тренировку ↗'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('fluency-drill-mode'))).toBe('tail_given');
  await page.getByRole('button',{name:'Работа над ошибками'}).click();
  await expect(mode).toHaveValue('tail_given');
  await page.getByText('История ответов',{exact:true}).click();
  await expect(page.locator('.answer-history li')).toContainText('Ошибок: 2 · Подсказок: 1');
});

test('shadowing records and deletes local audio',async({browser})=>{
  const context=await browser.newContext({baseURL:'http://127.0.0.1:4173',permissions:['microphone']});
  try{
    const page=await context.newPage();
    await page.goto('/Deutsch-Trainer/');
    await page.getByRole('button',{name:'Начать тренировку ↗'}).click();
    await page.getByRole('button',{name:'Показать ответ',exact:true}).click();
    await page.getByText('Инструменты',{exact:true}).click();
    await page.getByRole('button',{name:'Shadowing',exact:true}).click();
    await page.getByRole('button',{name:'● Записать себя'}).click();
    await expect(page.getByText('Идёт запись (до 30 секунд)…')).toBeVisible();
    await page.waitForTimeout(500);
    await page.getByRole('button',{name:'■ Остановить'}).click();
    await expect(page.locator('audio')).toHaveAttribute('src',/^blob:/);
    await page.getByRole('button',{name:'Удалить запись'}).click();
    await expect(page.locator('audio')).toHaveCount(0);
  }finally{await context.close()}
});

test('installed service worker opens trainer offline',async({page,context})=>{
  await page.goto('/Deutsch-Trainer/');
  await expect(page.getByRole('button',{name:'Начать тренировку ↗'})).toBeVisible();
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button',{name:'Начать тренировку ↗'}).click();
  await expect(page.getByRole('button',{name:'Проверить',exact:true})).toBeVisible();
});

test('fullscreen control is present and tracks browser state',async({page})=>{await page.goto('/Deutsch-Trainer/');const b=page.getByRole('button',{name:'Полный экран',exact:true});await expect(b).toBeVisible();await page.evaluate(()=>{Object.defineProperty(document,'fullscreenElement',{configurable:true,get:()=>document.documentElement});document.dispatchEvent(new Event('fullscreenchange'))});await expect(page.getByRole('button',{name:'Выйти из полного экрана'})).toHaveAttribute('aria-pressed','true')});
