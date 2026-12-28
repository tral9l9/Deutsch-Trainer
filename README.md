# Deutsch Fluency
React + TypeScript + Vite + ts-fsrs. Initial integrated trainer. Run npm install, npm test, npm run dev. Speech recognition depends on browser. Source: Deutsch-100-v3 learning examples; corpus counts and full grammar metadata not yet migrated. No Gemini API required.

## Сборка

- `npm ci`, `npm test`, `npm run build` — PWA на GitHub Pages.
- `npm run build:android` — подготовить тот же React-проект для Capacitor и сгенерировать Android-проект.
- В Android SDK с platform 35 и Java 21 выполните `cd android && ./gradlew assembleDebug`. GitHub Actions **Build Android APK** делает это автоматически.
- Gemini Nano требует совместимого устройства с AICore. В студии карточек выберите Gemini Nano, проверьте доступность и при необходимости загрузите системную модель. Модель не включается в APK.
- Для переноса данных создайте JSON-бэкап в PWA и импортируйте его в APK. Ключи ИИ в бэкап не попадают. Debug APK предназначен для испытаний; для регулярных обновлений нужна неизменная подпись.
