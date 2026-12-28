import React,{useMemo} from 'react';
import {fresh,restore,review,Rating,type Card} from '../lib/fsrs';
import {intervalLabel} from '../lib/drill';
export type Grade=Rating.Again|Rating.Hard|Rating.Good|Rating.Easy;
export const grades=[['Снова',Rating.Again],['Трудно',Rating.Hard],['Хорошо',Rating.Good],['Легко',Rating.Easy]] as const;
export function RatingButtons({progress,errors,hints,onRate,disabled=false}:{progress?:Card;errors:number;hints:number;onRate:(grade:Grade)=>void;disabled?:boolean}){
  const now=useMemo(()=>new Date(),[]);
  const intervals=useMemo(()=>grades.map(([label,grade])=>({label,grade,interval:intervalLabel(review(progress?restore(progress):fresh(),grade,now).due,now)})),[progress,now]);
  const recommended=errors?Rating.Again:hints?Rating.Hard:Rating.Good;
  return <div className="rating-grid" aria-label="Оценка FSRS">{intervals.map(({label,grade,interval})=><button type="button" disabled={disabled} key={grade} className={'grade grade-'+grade+(grade===recommended?' recommended':'')} onClick={()=>onRate(grade)}><strong>{label}</strong><small>{interval}</small></button>)}</div>;
}
