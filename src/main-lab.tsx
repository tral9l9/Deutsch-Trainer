import React from 'react';
import {createRoot} from 'react-dom/client';
import {SpeechLab} from './components/SpeechLab';
import './lab.css';
createRoot(document.getElementById('root')!).render(<main>
<header>DEUTSCH TRAINER · ТЕСТ</header>
<SpeechLab/>
<footer><a href="./credits.txt">Модели, лицензии и исходный код</a></footer>
</main>);
