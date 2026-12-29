# Место — интерактивное портфолио ремонта

Демонстрационная концепция сайта для ремонта и отделки квартир. На карте Екатеринбурга — девять условных объектов; реальные фотографии Poly Haven показывают интерьеры, но не работы по указанным адресам. Сметы и сроки — примеры. У карточек материалов есть проверенные на 27.12.2026 ссылки на аналоги, а не утверждение о точном товаре.

## Запуск

В домашней папке проекта уже установлены зависимости этажом выше. Этот каталог **не требует повторной установки**, если сборка находит их. Для самостоятельной копии нужны Node.js, npm и Chrome для браузерных тестов.

```sh
# Только для отдельной копии, если node_modules отсутствуют:
npm ci

# Обновить статический bundle после изменения JS или JSON:
npm run build

# Локальная витрина:
npm start
# http://127.0.0.1:4177/
# http://127.0.0.1:4177/about.html

# Проверки (доменный контракт + браузер, отдельный локальный порт):
npm test
```

Сервер привязан к loopback, не публикует проект наружу. Форма обращения создаёт **локальный черновик**, не посылает его по сети и не сохраняет персональные данные. В исходниках нет секретов и серверной отправки заявки.

## Где менять

| Задача | Файл |
|---|---|
| Добавить проект/скорректировать адрес и связь с картой | `src/catalog.js` + данные ниже |
| Изменить условное описание / смету / срок | `data/projects/portfolio-cases.json` |
| Сменить фото, панораму, точку материала или ссылку | `tours/panoramas.json` + JPEG |
| Цвета дорог, карта, освещение, устранение наложений | `src/map/scene.js` и данные геометрии |
| Путь подлёта, зум, вращение, выбор объекта | `src/map/controller.js` |
| Мультитач карты и фотосфер | `src/ui/touch-gestures.js` |
| Иллюстративные фары вдоль дорог | `src/map/traffic.js` |
| Вращение/масштабирование фотосферы | `src/tour/viewer.js` |
| Содержание кейса и просмотр фотографий | `src/ui/gallery.js` |
| Метки в туре, товары, полноэкранный режим | `src/ui/tour-details.js` |
| Черновик обращения и валидация | `src/ui/contact.js` |
| Внешний вид карты, кейса, тура и формы | `index.html`, `styles/portfolio.css`, `styles/case-concept.css` |
| Страница о студии | `about.html`, `styles/about.css` |
| Жизненный цикл приложения | `portfolio.js` (точка композиции) |
| Проверки | `tests/` |

### Данные

Все JSON набора данных находятся в data/ (кроме tours/panoramas.json, лежащего рядом с фотосферами). В корне остались только package.json и package-lock.json — конфигурация npm. См. [data/README.md](data/README.md).

- `src/catalog.js` объединяет записи из `data/map/city.json`, `data/projects/extra-markers.json`, `data/projects/portfolio-cases.json` и `tours/panoramas.json` в единый каталог.
- `data/map/city.json` и `data/map/outer.json`: компактная геометрия открытых данных OpenStreetMap; условные адреса связаны с порядком маркеров. `data/map/outer-roads-classed.json`, `data/map/building-clean.json` — подготовленные дороги и маски очистки наложений.
- `tours/panoramas.json`: имя источника, фотосфера, ракурсы, направление камеры и предметы. JPEG `pano-*.jpg` / `detail-*.jpg` используются напрямую. Вход в тур загружает одну фотосферу по запросу; на первом экране её нет.
- При добавлении объекта надо одновременно согласовать id, адрес, индекс и центр маркера, кейс и манифест панорамы. `npm run test:domain` проверяет соответствие.

### Проверки

`tests/run.cjs` запускает отдельный сервер на свободном порту и автоматически останавливает его. Снимки браузерных проверок складываются в отдельную временную папку. Проверяются все девять кейсов, вход и возврат, реальные снимки/точки, вращение и масштаб, форма без сетевой отправки, About, мобильная ширина 390px, автооблёт/движение/ограничение анимации, скрытие транспорта, Escape и полноэкранный режим.

В рабочей папке сохранены прежние тесты, патч-скрипты, старые GLB и резервные копии: они принадлежат предыдущим итерациям и **не являются исходником текущей витрины**. Используйте `npm test`, а не исторические `check-*.cjs` в корне. Исторические скрипты миграции по-прежнему сохранены, но не запускаются вместо сборки. Старые GLB не используются девятью текущими объектами. Их не удаляли с домашнего ПК; переносимая копия их не содержит.

Подробности решений — [docs/architecture.md](docs/architecture.md), язык предметной области — [GLOSSARY.md](GLOSSARY.md).

## Источники и лицензии

**Карта:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Исходные ответы и производные наборы геометрии доступны в [data/raw](https://github.com/patriciasmashp/mesto/tree/main/data/raw) и [data/map](https://github.com/patriciasmashp/mesto/tree/main/data/map) под ODbL 1.0. Обязательная атрибуция сохранена непосредственно на интерактивной карте.

**Фотографии и панорамы:** [Poly Haven](https://polyhaven.com/license), CC0. Это интерьерные референсы, а не фотографии подтверждённого ремонта по указанным условным адресам. Манифест [tours/panoramas.json](tours/panoramas.json) содержит авторов, источники и лицензии ракурсов.

| Объект | Фотосфера и ракурсы | Автор | Лицензия |
|---|---|---|---|
| villa | [Lythwood Room](https://polyhaven.com/a/lythwood_room) | Poly Haven | CC0 |
| japandi | [Glasshouse Interior](https://polyhaven.com/a/glasshouse_interior) | Poly Haven | CC0 |
| light-classic | [Cayley Interior](https://polyhaven.com/a/cayley_interior) | Poly Haven | CC0 |
| bath | [Modern Bathroom](https://polyhaven.com/a/modern_bathroom) | Adrian Kubasa | CC0 |
| kitchen | [Kiara Interior](https://polyhaven.com/a/kiara_interior) | Greg Zaal | CC0 |
| classic | [Combination Room](https://polyhaven.com/a/combination_room) | Sergej Majboroda | CC0 |
| minimal | [Lebombo](https://polyhaven.com/a/lebombo) | Greg Zaal | CC0 |
| attic | [Pine Attic](https://polyhaven.com/a/pine_attic) | Sergej Majboroda | CC0 |
| lounge | [Anniversary Lounge](https://polyhaven.com/a/anniversary_lounge) | Greg Zaal | CC0 |

Фото деталей получены из этих же фотосфер. Полные исходные данные об авторах и лицензиях каждого изображения сохранены в манифесте.

**Компоненты:** Three.js, Bootstrap Icons и esbuild — MIT; Playwright Core — Apache 2.0; Manrope — SIL Open Font License 1.1. Тексты лицензий остаются в [licenses/](licenses/), включая [Three.js](licenses/three.txt), [Bootstrap Icons](licenses/bootstrap-icons.txt), [esbuild](licenses/esbuild.txt), [Playwright Core](licenses/playwright-core.txt) и [Manrope](licenses/Manrope-OFL.txt).

## GitHub Pages

Публичная витрина размещается из отдельной ветки `gh-pages` (HTML, CSS, JS, фото, лицензии). Исходники и данные — в `main`. При обновлении: `npm run build`, затем скопировать только `index.html`, `about.html`, `bundle.js`, `styles/`, `tours/`, `licenses/` и `data-sources.html` в ветку публикации. Все ссылки на сайт относительные. Туры возвращают в исходный кейс, затем кнопка «К карте» возвращает обзор.
