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

## 2026-12-28 — Speech Lab 4.0 (in progress)
Experimental branch feature/speech-lab: added isolated browser capability probe, local 30-second recording/playback and JSON diagnostic export; navigation integration. Code commit af56c912. No model integration, build verification or device measurements yet. Next: verify build, pin Sherpa and Pronunciada artifacts and run actual inference. No corpus, dictionary, FSRS or Android changes.

### Speech Lab checkpoint — reference CI
Draft PR #1. Build at 0c97de7: 47/47 unit tests, precache 549.03 KiB. Build at 68c8a9c passed with experimental file-based Pronunciada worker; no browser inference verified. Reference run 52287748084 installed Python/npm 1.6.0 and eSpeak successfully, failed before inference because scipy missing. Fixed in ec563f7, rerun pending. Sherpa integration, real browser/device tests, Python parity and verified model manifest remain open. No Android, dictionary, corpus or FSRS changes.

### Speech Lab — first real WASM inference
Reference run 52288416641 succeeded at ec563f7. German synthetic eSpeak fixture, Pronunciada 1.6.0: init 1038.199874 ms, inference 326.177967 ms, RTF 0.1927623, process RSS 502865920 bytes (not peak or phone RAM). Five words, completeness 1, prob 0.9180683, scores.total 0.6373657, helfen stress_prob 0.9966985. Build 52288416607 passed. No human accuracy claim. Next: Python parity, browser lifecycle tests, Sherpa and phone measurements. Artifact hashes generated but not yet independently verified.

### Vowel contrast experiment
CI 52289140903 at 9c055ba succeeded (18 synthetic recordings, 9 pairs). Target phone prob percentages reference/contrast: Tür 81.9/78.8; müssen 83.8/39.5; schön 99.7/11.9; möchte 99.3/5.3; später 76.3/8.9; Hände 99.3/86.8; brauche 97.5/56.0; aufräumen 98.3/60.0; heute 96.4/45.0. All nine target phone scores decreased; word scores decreased in seven, increased for Tür and Hände. Synthetic spelling contrasts not verified acoustically; no human accuracy claim. Do not use global word prob as sole feedback. Workflow overwrites contrast text with result; preserve separate field in future. No rerun needed for these results.

### Sherpa browser checkpoint
Asset run 52290717580 succeeded: TTS archive 83082987 bytes, unpacked 106616908; VAD archive 3039762, unpacked 11161721. Archive hashes pinned in sherpa-reference.yml. Chromium run 52290922627 failed with null function and initialization timeout; root cause unconfirmed. Worker retry deb9d2e adds explicit asset URLs and diagnostics. Local file-based SherpaProbe and shared microphone recording added through 675fbee; not yet validated or deployed. Upstream v1.12.20 TTS CMake sets INITIAL_MEMORY=512MB, not measured RSS. Further synthetic phonetic tests deferred by user. No Android or corpus changes.

### Speech Lab TTS checkpoint
CI 52295474679 succeeded: packaged model /de_DE-thorsten_emotional-medium.onnx, /tokens.txt, /espeak-ng-data; Chromium worker init 1950 ms, synthesis 548.7 ms, 31488 samples at 22050 Hz, RTF 0.384236. In-app paths fixed adbd961. Optional same-origin download and Cache Storage added 8f383c5; asset packaging and offline CI pending; no deployment. VAD, ASR, pronunciation auto-download and device verification remain open.

### 4.0 German ASR — verified Chromium reference
- Run 52298404061 passed, Build 52298404031 passed. Sherpa WASM v1.12.20 with multilingual Whisper Tiny INT8, de/transcribe, one thread. Model metadata is_multilingual=1.
- Synthetic eSpeak input `Kannst du mir kurz helfen?` returned `Kannst du mich kurz helfen.` Init 898.9 ms, decode 1315.2 ms, RTF 0.7772475. Test asserts kurz/helfen only; not exact transcription. No human/mobile or offline restart validation. Do not use ASR as pronunciation or grammar ground truth.
- Initial run 52298097125 failed due to shell escaping; fixed in 22788e4. Archive hashes pinned and cache saved. VAD UI and packaging added; integrated browser tests pending. ASR app integration and preview pending. No corpus or Android changes.

### 2026-12-28 — integrated Speech Lab success
Run 52300993574 (b4660a9) passed after explicit React imports in SherpaProbe/VadProbe/AsrProbe. All four engines passed online and cached offline smoke tests; TTS full reload, others remount. Chromium aggregate sampled RSS peaks MiB: TTS 1237.5, VAD 1161.9, ASR 1917.9, Pronunciada 1662.6 (max across modes). Not device RAM or isolated model memory. UI unmount passed; full memory reclamation, phone validation and offline cold reload for other engines remain open. Preview artifact 18050509488 (268776238 bytes), memory artifact 18053340149. No production deployment. Stage 4.0 remains open.
