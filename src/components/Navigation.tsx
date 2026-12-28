import React from 'react';
export type Tab='Сегодня'|'Тренировка'|'База'|'Прогресс'|'Голос'|'Настройки ИИ'|'Настройки';
const tabs:Tab[]=['Сегодня','База','Прогресс','Голос','Настройки ИИ','Настройки'];
export function Navigation({tab,onChange}:{tab:Tab;onChange:(tab:Tab)=>void}){return <nav aria-label="Основная навигация">{tabs.map(t=><button key={t} aria-current={tab===t?'page':undefined} className={tab===t?'active':''} onClick={()=>onChange(t)}>{t}</button>)}</nav>}
