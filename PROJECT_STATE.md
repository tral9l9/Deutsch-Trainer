# Deutsch-Trainer — состояние проекта
## 2026-12-28 — улучшение тренировки
- Режим выбирается в TrainingTab и сохраняется в localStorage (fluency-drill-mode); ошибки остаются при смене режима. Банк слов фиксируется на задачу, ручной ввод можно исправлять.
- Адаптивная подсказка: после двух ошибок первая буква, после трёх — слово. Автоматическое повышение уровня и ручной вызов учитываются в истории.
- FSRS: компактные оценки с интервалами, рекомендация зависит от ошибки/подсказки. Алгоритм ts-fsrs и идентификаторы карточек не изменены.
- Инструменты объединены в раскрываемую панель. Shadowing использует MediaRecorder, локальный Blob, максимум 30 секунд; запись освобождается при выходе из упражнения. Автоматической оценки произношения нет.
- История показывает результаты по карточке; необязательные errors/hints/mode совместимы со старыми событиями, экспорт только по белому списку.
- База fluency-v1, схема IndexedDB, 108 исходных карточек и AI router не изменены.
- Локальная проверка: 13 unit-тестов, Vite build, проверка типов исходной точки входа. Playwright: 4 браузерных сценария (запуск, мобильная тренировка и история, локальная запись на тестовом микрофоне, офлайн) добавлены в существующий Pages CI. Результат публикации проверять в GitHub Actions.
- Следующий этап: испытать микрофон на реальном Android, отдельно проверить API провайдеров с пользовательскими ключами, добавить расширенную статистику по языковым конструкциям.

## Полноэкранный режим и аналитика
- Кнопка Fullscreen API в шапке; состояние синхронизируется с fullscreenchange, предусмотрено сообщение при отсутствии поддержки.
- Аналитика по существующим тегам/глаголам и последним ошибкам, без изменения IndexedDB, FSRS и ключей ИИ.
- Добавлены unit и Playwright тесты; результат CI проверять в Actions. Реальный Android не проверен.
- Скоростной и слуховой режимы остаются следующими задачами.

## 2026-12-28 · Адаптивная практика v1
- Основа e29e392. Последняя публикация до этапа проверена в Actions. Данные — прежние 108 карточек и локальные события. Пакеты и схема IndexedDB не менялись.
- Новые модули activities.ts, language.ts, Practice.tsx. Обновлены TodayTab, ProgressTab, TrainingTab, ChunkDrill, App, стили, банк слов, расчёт прогноза и белый список бэкапа. Выбор упражнения на главной, существующий голосовой репетитор доступен из того же списка.
- Дополнительная практика и работа над ошибками сохраняют события с practice=true, без пересчёта карточек FSRS и расхода дневного лимита. Поле rating в таких событиях — внутренний код исхода, без вызова review. Длительность в мс. Старые события читаются без новых полей.
- Классификация по первому расхождению с образцом, одна категория на попытку. Сохраняются только пары из словаря. Автоматический выбор уровня, подсказок и похожих слов использует до 6 последних ответов, включая практику. Оценка освоения эвристическая, вес ответа растёт от 1 до N. Оценка с подсказкой даёт 0.55, «Трудно» без подсказки 0.75, ошибка 0. Прогноз FSRS рассчитывается отдельно, порог для предложения закрепления 90%.
- Покрытие стартовой базы: артикли 40, глагольные формы 71, управление 13, грамматические пропуски 102, диалоги и контекст 16 выражений с двумя ситуациями каждое. Режим скорости измеряет время ввода, не скорость речи.
- Проверки: TypeScript, Vitest, Vite PWA, Playwright Chromium, включая офлайн, микрофон-имитатор, исправление распознанного текста, экспорт и неизменность расписания. Результат CI привязан к коммиту в Actions.
- Ограничения: точное сравнение с образцом после нормализации, вариативные переводы и фонетика не оцениваются. Следующий шаг — проверка голосов de-DE на телефоне, расширение ситуаций и допустимых формулировок.
- Дополнительная мобильная проверка: в узком окне уведомление об отсутствии системного голоса сдвигало кнопки под меню. Уведомление уменьшено, на главной для меню оставлено отдельное место. В «Миксе» обычные задания чередуются без повторов подряд, приоритетная отработка ошибки может повторяться.

## 2026-12-28 · Студия карточек и Android (единая кодовая база)
- Основа GitHub main a5f00d1; проверено совпадение всех файлов с SHA из дерева. Исходная колода (108 карточек), имя и схема IndexedDB fluency-v1, FSRS, история, дневные лимиты и хранилище ключей сохранены.
- Библиотека: редактор с сохранением ID, колоды по теме, фильтрация по языку/избранному, архив и восстановление без удаления истории, запуск очереди FSRS из результата поиска. После перезагрузки пользовательские изменения встроенных карточек имеют приоритет.
- Студия: ручное создание, текст/фото, сжатие JPEG до 1200 px, проверка JSON и предпросмотр перед сохранением. По умолчанию API-ключ не требуется: копирование запроса и ручной импорт ответа внешнего Gemini. Фото не сохраняется в колоде и отправляется облачному провайдеру только по нажатию. Vision-запрос передаётся Gemini или совместимому OpenAI-формату; нужен мультимодальный model ID. Тест использует имитацию API.
- Немецкий, английский, французский, испанский, китайский, итальянский. Для остальных языков предусмотрена самопроверка в двух направлениях с общей карточкой FSRS и озвучкой по языку. Специализированная грамматическая практика и голосовой немецкий остаются немецкоязычными.
- Настройки ИИ: cloud/local/auto/off для текстовых упражнений и обычного разговорного режима. Auto разрешает облачный резерв; в local нет запроса с API-ключом. В студии источник выбирается отдельно, Realtime также отдельно.
- Capacitor 7.6.11, native/NanoPlugin.java (Google ML Kit GenAI Prompt 1.0.0), Android API 26+, проверка AICore, отдельное подтверждаемое скачивание модели, локальные текст/изображение; системный Share для текста и фото, системный диалог сохранения безопасного бэкапа. Android-проект генерируется скриптом, отдельная сборка со статическими relative URL и без SW. Резервная копия переносит данные PWA ↔ APK, API-ключи не переносятся.
- Локально: 24 unit-теста, TypeScript, Vite PWA и Vite Android + Capacitor sync; локальная компиляция Java заблокирована скачиванием Gradle (Network is unreachable), Android SDK отсутствует. APK собирает отдельный GitHub Actions workflow. Наличие Gemini Nano, качество его ответа, Android Share, микрофон и TTS требуют проверки на реальном смартфоне. Debug APK — тестовая подпись, стабильную release-подпись нужно настроить до регулярных обновлений.
- PWA precache ~478 KiB, модели Google в APK не включены. Следующий шаг — результат CI, измерение APK и тест на телефоне. Не обрабатывались лингвистические корпуса.
- GitHub Actions: первая Android-сборка успешно завершена (run 52210570863, APK artifact ZIP 6 009 342 байта). Android SDK установлен с явным списком пакетов, устаревший пакет tools исключён. После обнаружения нестабильного быстрого перезапуска в CI добавлена последовательная запись IndexedDB и подтверждение завершения сохранения в тесте.

## 2026-12-28 · Приоритет PWA
- По решению пользователя разработка Android приостановлена. APK workflow запускается только вручную (workflow_dispatch); автоматический push-триггер удалён. Код Capacitor, нативный модуль Java и скрипты сборки сохранены без изменений.
- Последняя подтверждённая Android-сборка: 52210895639, коммит 1cb8588, ZIP 6 009 392 байта. Совместимость Gemini Nano на устройстве не проверена.
- Дальнейшая разработка исключительно PWA; существующие Build и Publish PWA не изменены. Возобновление Android — только по отдельному решению пользователя.

## 2026-12-28 · Передача контекста между чатами
- Сохранена сводная дорожная карта [ROADMAP.md](ROADMAP.md): решения пользователя, исходная точка, десять предложенных этапов, ограничения и критерии качества. Она заменяет необходимость перечитывать этот чат, но порядок этапов ещё не утверждён отдельно.
- Следующий рекомендуемый этап — интерфейс и возобновление тренировки. Перед началом проверить актуальный main и согласованный порядок. Android остаётся замороженным.
- Только документация; код, данные, зависимости и CI не менялись.

## 2026-12-28 · PWA interface v1
- Added persistent queue checkpoint in existing main state, resume button, pause, UI preferences, focus/compact, gesture pause/reveal, rating vibration, handed rating layout, text size, keyboard and landscape CSS. Current unfinished answer restarts; completed answers and checkpoint share the same state write. Backup serializer unchanged. No native files or dependencies changed. CI pending; device checks pending.

- CI 83199c0: Build success; Pages blocked by Playwright strict locator collision (gesture option and answer button), 10/11 passed. Renamed option, narrowed locator to button, added pause/reload and focus persistence regression; new CI pending.

## 2026-12-28 · Library v1
- Previous commit 239ca8a: Build and Publish PWA success (52248509562, 52248509546). Real device verification pending.
- Added extra collection membership, priority marker, bulk selection/archive/restore, smart filters by FSRS and latest event, conservative duplicate detection (same language and normalized source+translation). No automatic deletion or FSRS merging. Backup whitelist extended; old backups remain accepted. Priority is a filter, not an FSRS scheduling override. CI pending. Metadata filters and change history remain pending.

## 2026-12-28 · Adaptive skills foundation (3.1)
- Library c91e782 Build and Pages succeeded (52248882816, 52248882793). Remaining library history/metadata work deferred, not claimed complete.
- Added derived skill observations from explicit activity only; no migration or inferred oral skill. Mixed task selection ranks eligible tasks by recent observed accuracy and exploration, retaining existing error repair priority. Display counts and missing evidence, not CEFR. No FSRS changes. CI pending. Further diagnostics, alternatives, transformations and expert validation remain pending.

## 2026-12-28 · 3.2 Written diagnostics v1
- a6291bc: Build 52250147923 and Publish PWA 52250147937 succeeded.
- src/lib/diagnostics.ts compares complete typed attempts in ChunkDrill and Practice against a single reference. Up to three differences displayed, case cues after support activates. Partial tile selections retain incremental checking. Editing clears stale feedback. New failed retries replace stale pairs.
- History keeps one primary issue and only a validated pair, no new raw answer fields. Storage, FSRS, AI keys, backups and Android unchanged.
- Local TypeScript, unit tests and production build passed. Local Chromium binary missing. See Publish PWA for Playwright including updated mobile smoke test. Next: accepted alternatives and validation on more real learner errors. No general syntactic parser or CEFR inference.

## 2026-12-28 · Stage 3 — constrained offline practice
- Baseline 9ba592b passed Build and Pages (52251083176, 52251083153). Shared plan page did not render text. Used the ten items in the conversation and ROADMAP section 3.
- Original German teaching frames in src/lib/patterns.ts for 24 anchored cards. Transformations cover pronoun case, person, number, questions, perfect, modality, fronting, negation where supported and subordinate clauses. Independent successes advance the pattern. Mixed practice targets pronoun errors. No FSRS migration.
- Accepted alternatives restricted to curated source pairs and open production. Dictation, tiles and fixed slots stay exact. Timed writing and explicit unedited ASR separated. Only an optional boolean added to allowed event fields. No audio/transcript/key export.
- IDS Mannheim, grammis, https://grammis.ids-mannheim.de/verbvalenz and linked Impressum (Urheberrechtshinweis). External reference link only. No rights to redistribute the complete dictionary verified. Seek written permission and machine-readable data before importing. No corpus reprocessing.
- Local type check and production build successful. Unit coverage includes every generated cycle and privacy. See Publish PWA for Chromium. Remaining: full lexical coverage, open-ended syntax/semantics, pronunciation and spontaneous speech assessment, expert validation with real learner data. Stage not signed off.

## 2026-12-28 · Offline verb dictionary v1
- Baseline e325b87 Build and Pages succeeded, 43 unit and 13 browser tests. Added src/lib/valency.ts, valency.test.ts, components/VerbBook.tsx and VerbBook.css. LibraryTab, ChunkDrill, Practice and smoke.e2e updated.
- 100 lemmas and examples from the existing starter deck plus anrufen, warten, zuhören. 122 teaching patterns across 103 entries. Own principal parts, Russian glosses, selective constructions and additional bilingual examples. No complete coverage of senses or mandatory/optional argument combinations claimed. Not a copy of the IDS database.
- Structural reference https://grammis.ids-mannheim.de/verbvalenz. Spot checks in IDS grammis /verbs/view/400561/2, 400306/1, 401186/2, 400445, 400611/1 and /2, 401123, 400292. No complete expert validation. Next: verify further senses individually, extend according to spoken frequency.
- Search, filters, audio and recall in База. Post-answer lookup guarded by original DE/RU. No FSRS, schema, key, Android or dependency changes. Local types passed, duplicate schreiben gloss fixed after unit check. Final tests and deploy tracked by GitHub Actions.

## 2026-12-28 · Dictionary maintenance
- Read [VALENCY_GUIDE.md](VALENCY_GUIDE.md) before extending verb data. Baseline bbb3127 passed 46 unit tests and 14 browser tests. Documentation only.

## 2026-12-28 · 300 verbs, 319 models
- Added 197 independent bilingual entries in src/lib/verbs197.ts, integrated via valency.ts and VerbBook.tsx. Counts are aggregate VERB lemma counts from Deutsch-667.zip/lexical.csv (640 videos + 27 podcast episodes). Selection from first 220 remaining candidates with manual exclusions for tagging noise and scope. No rank or sense-level frequency implied. IDS spot checks for abhängen and sich verlassen auf. Further editorial review needed.
- Dictionary only. Same 108 starter cards, no FSRS, Android or schema changes. Added unit and offline smoke coverage, indexed normalized fields once. Next: review sense coverage before 700. See VALENCY_GUIDE.md appendix.


## 2026-12-28 — актуальный приоритет
Словарь 300 глаголов/319 моделей: расширение приостановлено по решению пользователя. Этапы 1–3 в основном реализованы, остаются проверки и улучшения. Следующий этап 4.0 Speech Lab; подробный план, архитектурные гипотезы, критерии и источники: [AUDIO_SPEECH_PLAN.md](AUDIO_SPEECH_PLAN.md). Sherpa-ONNX + Pronunciada WASM — кандидаты, не подтверждённая интеграция. PWA only, без обязательного сервера; APK не запускать. Этапы 5–10 сохраняются.

Документация только; модели и код не изменены, тесты не запускались. Предыдущий отчёт: 47 unit, 14 Playwright, precache ~546 KiB. Корпус не пересчитывался.

## 2026-12-28 — Банк отложенных идей
[FUTURE_IDEAS.md](FUTURE_IDEAS.md) — единый реестр дополнений после завершения основного проекта. F-001 Intelligent Language Mining; F-002 Interactive Reading & Speech Trainer. Не включать в текущий план, не возвращаться к исследованию без отдельного решения пользователя. Новые идеи по запросу добавлять в этот файл. Следующий этап по-прежнему 4.0 Speech Lab. Только документация.

### 2026-12-28 — Speech Lab mobile test build
Separate /Deutsch-Trainer/speech-lab/ from feature/speech-lab e1aafb1. CI 52303192358, preview artifact 18054281028 (206944401 bytes), memory 18054530138. 47 unit tests passed. Chromium 360px with synthetic microphone passed online and offline page reload for TTS, VAD, ASR and Pronunciada. Sampled aggregate Chromium peak RSS (MiB): 1219.0, 892.1, 1554.7, 1364.8 respectively (TTS measured online only). Removed 104271045 bytes of unused ASR data. No claim of phone measurements, full RAM reclamation or accuracy. Pages workflow includes tested archive while available (expires 2027-03-28, next deploy after expiry drops preview). Main service worker excludes lab navigations. Next: verify Pages and real phone microphone, offline restart, memory and human German. No changes to learning data or native code.

Pages deployment 52303626965 (d87bd2a) succeeded. Live https://tral9l9.github.io/Deutsch-Trainer/speech-lab/ checked in Chromium after visiting the trainer. Deployed JS matched local build byte-for-byte, all four manifests reachable. VAD ran online and after offline reload with simulated input at 360 px. Other engine inference verified in the pre-deployment build only. Next: physical phone tests.

### 2026-12-28 — Speech Lab performance monitor
Feature ec183b0, CI 52304838442 passed. Event-driven metrics, last 60 events in sessionStorage, speech-performance.json, manual cache size, JS heap only. Four online and offline engines, checked export for finite RTF and zero remaining tracked workers. Local synthetic VAD offline used 11146015 cached bytes excluding manifest, no downloads. No device CPU/RSS or proof of OS reclamation. Next: phone measurements. No corpus changes.

### 2026-12-28 — Speech Lab bounded reuse
Phone report v1 (31 events): three Whisper initializations 1.64–1.71 s, Pronunciada 2.86 s, constant 10000000 JS heap reading cannot measure device RAM. Feature dd43635, CI 52308615483 passed 47 unit tests and four engines online/offline reload. New synthetic recordings in Chromium, elapsed button-to-result first vs immediate repeat (ms): Whisper 2402.8 / 1064.9, Pronunciada 1502.9 / 347.1. Different recordings and initial loads; no claim of device gains. Whisper 512 MiB WASM linear memory, combined sampled browser RSS peak 1539 MiB. Drop in-memory ASR files after session creation. Worker idle limits ASR/Pron 15 s, TTS 30 s, hidden page unload. ASR idle termination and repeat use tested. Next: physical phone repeat tests including rapid switching, thermal and memory behavior. No dictionary, FSRS or native changes.

## Kern-1000 — независимая база
- App.tsx: выбор через ?base=kern, отдельная IndexedDB fluency-kern-1000-v1, загрузка public/Kern-1000.json. Основной deck.json не изменён.
- JSON подготовлен локально; требуется загрузка в ветку feature/kern-1000, затем сборка и проверка упражнений, FSRS, офлайн и резервных копий. Не публиковать до проверки.

## AI diagnostics
Gemini models.list with pagination and generateContent filtering; HTTP details, latency and usage in AISettings. Browser key storage remains unencrypted; live API test requires user's key. CI pending.

- 2026-12-28: Compact PWA header with centered pause and icon-only study controls; AI example audio moved to separate right-side icon. Updated smoke locator. CI pending.

- 2026-12-28: CI 52359506516: 13/14 browser tests passed; settings overlay intercepted keyboard clicks. Updated mobile test to close/reopen settings before drill interaction; added explicit close button. Retest pending.

- 2026-12-28: Adjusted drill Russian prompt margins (+6mm top, +10mm bottom), aligned header controls to 44px, widened pause by 10mm and used thicker SVG bars. Narrow screens retain logo mark; CI pending.

- 2026-12-28: Publish 52361011838 failed: 47/47 unit tests, 13/14 browser tests; Focus Mode hid relocated pause button. Keep header accessible in Focus Mode. Close settings before pause in smoke test. Retest pending. npm audit reported 7 vulnerabilities; dependency remediation separate.

- 2026-12-28: AI cross-generation quality: strengthened grammatical prompt and added targeted rejection of missing predicates in pronoun + temporal adverb + los and malformed Russian infinitive translations. This is not a general grammar validator. CI and live provider retest pending.

- 2026-12-28: Reordered AI key settings to provider → key → model discovery → model → connection check → diagnostics → key controls. Preserved multi-key routing and storage; cleared discovered models on key/provider change. CI pending.

- 2026-12-28: AI settings audit: previous Build and Publish PWA succeeded. Fixed provider option value, disabled key edits during requests, preserved enabled flag during connection test. Retest pending.


### Structured import (2026-12-29)
Implemented module JSON import, source preservation, namespaced card IDs, collection filters and group inspection. CI and publication pending. Existing modules retain removed cards to protect progress; arbitrary relation schemas are not interpreted.

### 2026-12-29 — Universal Import, первая итерация (этап 0 и начало 1–2)
- Основа `31a25f5`; существующие изолированные базы PR #6 используются без смены IndexedDB. Изменены App, Settings/Library, backup, Vite, целевые тесты, Build CI. Добавлены universalImport, readImportFile, ImportWizard, Anki SQLite worker. `sql.js 1.17.0`, `fflate 0.8.4`, `@types/sql.js 1.16.1` (точные версии). Speech Lab, FSRS scheduler, Hybrid, APK и исходные словари не изменены.
- CSV/TSV/TXT/JSON и classic APKG, предпросмотр, назначения полей, целевые базы/разделы, четыре варианта дубликатов, атомарный импорт и безопасная отмена, исходные строки/метаданные/ссылки, бэкап с изоляцией базы, шаблон сопоставления. Ограничения — [UNIVERSAL_IMPORT_PLAN.md](UNIVERSAL_IMPORT_PLAN.md).
- TypeScript, 58/58 unit tests, Vite build успешно; precache 863.62 KiB, SQLite WASM 688.28 kB отдельно и на запрос, npm audit 0 уязвимостей на момент проверки. Системный Chromium отсутствовал (wrapper указывает на пустой каталог); стандартная загрузка Playwright блокирована HTTP 403. Отдельно подготовленный headless Chromium 158.0.8127.0 (вне репозитория) — 3/3 целевых и 18/18 полных браузерных сценариев, включая classic APKG online/offline после первого использования, сохранность FSRS и истории при обновлении/отмене, legacy migration. Полный suite 48.8 s, Debian 13. Ubuntu 24.04 CI Build 52618722239, кодовый коммит 0559d1b370a045b6773dcfe99e947947fa819ecf: success (unit, build, audit, Playwright, artifact upload). Установка системных библиотек не потребовалась. CI Build настроен Ubuntu 24.04, cache, timeout 25/5 минут; Pages workflow и Speech Lab не менялись.
- Следующий этап: завершить Card Profiles; затем Leitner scheduler и Daily Queue Manager. Не публиковать непроверенную ветку; не считать весь план выполненным.


### 2026-12-29 — Card Profiles (этап 2)
- Основа `a71c552` той же feature-ветки. Повторно использованы существующие репозиторий, node_modules, браузер Chromium 158, конфигурация Playwright. Новых зависимостей, миграции IndexedDB, изменений FSRS-алгоритма, Speech Lab, Android и словарей нет.
- Профиль хранит source key, mapping, name, languageExercises и необязательные preferences; производные карточки формируются по запросу, `profile:<id>:<source-key>` — независимые FSRS/event IDs. Обычные IDs неизменны. Источник: основные карточки, один исходный импорт либо raw legacy module. Изменение доп. отображения сохраняет identity, смена вопроса/ответа/типа заданий создаёт отдельный профиль без удаления прежнего. Собственные history, FSRS, session checkpoint, stats, favorites/archive/priority/collections. Generic Q/A не выдаётся за немецкое упражнение, AI generation доступно на основном профиле. SourceDetails лениво показывает поля и явные ID-связи; неизвестные схемы сохранены, но не интерпретируются.
- Backup: profiles, activeProfile, resume, profileResumes, mapping templates (точная сигнатура полей), validation of source refs/progress; совместимость старых копий. Отмена импорта не удаляет используемую профильную исходную базу. Undo journal остаётся локальным. Нет удаления профиля с полученным прогрессом.
- TypeScript, 64/64 unit tests (8.44 s), 19/19 browser scenarios (~1.1 min) и Vite build (9.03 s) локально успешны; precache 885.36 KiB. Новая интеграционная проверка: создание/переключение, исходные связи, независимые FSRS и очередь, изменение отображения/задачи, backup и восстановление в свежем browser context. Ubuntu 24.04 CI Build 52622802203: success, кодовый коммит fca3746ac4391935f1981e1f60046b04f06b84ad. Восстановлен кеш Chromium; установка браузера и системных библиотек пропущена; audit, Playwright и artifact upload успешны. Не опубликовано.
- Следующий этап: Leitner Scheduler, затем Daily Queue Manager и интерфейс Adaptive Learning Modes. Ограничения APKG/media и реальный смартфон остаются открыты.

### 2026-12-29 — Unified Adaptive Learning Modes, stages 3–6
- Ветка `feature/universal-import-adaptive`, исходный коммит 392117f. Все связанные изменения объединены без промежуточного CI и сборок: Leitner scheduler/day queue/state/UI/statistics, Hybrid/FSRS Classic selector, settings, backup/undo, local classic and modern APKG media. Существующий IndexedDB, FSRS and Speech Lab retained; no Android/corpus work.
- Изменены App, Settings/Today integration, Library/Training/StudyControls, backup, universalImport, Anki adapter/worker dependency, shared preview; добавлены leitner, Leitner UI, importMedia/LocalMedia, ankiModern and tests. Одна новая точная зависимость fzstd 0.1.1, только в импортном worker. Browser-cache fallback key retained compatible Chromium across lock changes; existing launch check unchanged.
- Детали методики, данные, инструкции и ограничения: UNIVERSAL_IMPORT_PLAN.md. До итогового результата статус «реализованный пакет, проверка ожидается». Физическое устройство, различные реальные APKG и публикация не подтверждены.
- Итоговая проверка одной сборки: TypeScript (включая src и smoke.e2e.ts) и git diff --check локально прошли после завершения всего пакета. Ubuntu 24.04 CI Build 52630048798, коммит d60c087d031507ae87953f8e06e08e79adbaa87b — success: 71/71 unit (22 файла, 2.26 s), 20/20 Playwright (26.3 s, 1 worker), Vite 2.11 s, precache 925.38 KiB/14 entries, 0 npm audit vulnerabilities. Browser cache reused via restore key; browser/system libraries not reinstalled. Verified artifact deutsch-fluency.zip ID 18191031330, 622569 bytes. No local duplicate unit/build/browser suite. No APK, no corpus processing, no production deployment.
- Этапы 3–6 реализованы и проверены в пределах поддерживаемых форматов/ограничений. Этап 7: автоматический набор прошёл; реальные экспортированные APKG разных версий, воспроизведение реального медиа и нагрузочные измерения на смартфоне остаются неподтверждёнными. Сложные шаблоны, cloze и Anki scheduling history не конвертируются (требуется отдельная совместимость); XLSX и самостоятельный SQLite — будущие адаптеры. Следующий шаг — пользовательская проверка на реальном устройстве и только после явного разрешения публикация проверенного артефакта (не пересобирать идентичный код).

### 2026-12-29 — publication authorized
- User authorized deployment to existing GitHub Pages. Release pin .github/pwa-release.json selects successful Build 52630048798, source d60c087, artifact 18191031330 by SHA-256. Publish PWA verifies run/artifact identity, source-tree equivalence excluding release-only documentation/workflow files and archive digest before using it. Main pushes no longer launch a duplicate Build job; if deployable inputs differ from the pin, Publish runs the full checks once. Preserve existing Speech Lab artifact 18056131614; missing preview blocks publication rather than removing Speech Lab. No new application code, dependencies or repeated suite. Publication result pending.
- Publication **SUCCESS**: main d421e961647dc9598847ec6c6b5853af1279406c, Publish PWA 52631214907 (build and deploy succeeded). Verification of pin and SHA-256 archive passed; npm install/test/build/audit/Chromium/Playwright steps all skipped in publication because identical verified trainer artifact reused. Speech Lab existing artifact 18056131614 downloaded and combined-site checks passed. Live https://tral9l9.github.io/Deutsch-Trainer/ returned HTTP 200; entry assets index-KSk9lkqN.js and index-DR_sjmgK.css match Build 52630048798. Service worker references this entry; manifest, Anki worker, Speech Lab entry and ASR manifest returned 200. Actual live Chromium page loaded main base and Settings showed all three learning methods, profiles and import. No changes to learning settings/progress made during live check. Physical phone/real APKG playback still open. Next: user tests on smartphone; do not clear website data or reimport existing bases.


## 2026-12-30 — Leitner card explanations (feature branch)
Implemented IndexedDB cache with legacy migration, Wiktionary lookup and AI fallback, follow-up questions, in-flight deduplication, source labels and backup integration. Commits 5dd3dc81, e4efc816, d14a5d62, 1ad4fce1. Pending targeted tests, live dictionary/API verification, generic import regression, final CI and release. No main merge yet.
