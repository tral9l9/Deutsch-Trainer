import React from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
const root=createRoot(document.getElementById('root')!);
class StartupBoundary extends React.Component<React.PropsWithChildren,{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true}};render(){return this.state.failed?<main><h1>Ошибка запуска</h1><p>Данные обучения не удалены.</p><button onClick={()=>location.reload()}>Повторить</button></main>:this.props.children}}
import('./App').then(({App})=>root.render(<StartupBoundary><App/></StartupBoundary>)).catch(()=>root.render(<main><h1>Ошибка загрузки приложения</h1><button onClick={()=>location.reload()}>Повторить</button></main>));
