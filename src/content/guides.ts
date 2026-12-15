// Buyer guides (pl, ru), kept in the code and copied into the articles table by `npm run content:guides`.
// Each guide is one article; `key` is its Polish slug and identifies it on later runs (texts are updated, not duplicated).
// `nodes`: products of these assembly nodes are listed under the article (first 8 active). Markdown: see src/lib/markdown.ts.
// Facts only: no invented specifications or service intervals; for those the texts point to the unit's manual.

export interface GuideText { slug: string; title: string; excerpt: string; seoDescription: string; body: string }
export interface Guide { key: string; nodes?: string[]; pl: GuideText; ru: GuideText }

export const GUIDES: Guide[] = [
  {
    key: "jak-znalezc-czesc-po-numerze-oem",
    pl: {
      slug: "jak-znalezc-czesc-po-numerze-oem",
      title: "Jak znaleźć część do agregatu chłodniczego po numerze OEM",
      excerpt: "Gdzie szukać numeru części na agregacie Thermo King lub Carrier, jak go wpisać w wyszukiwarkę i co zrobić, gdy numer się zmienił.",
      seoDescription: "Numer OEM części agregatu Thermo King i Carrier: gdzie go znaleźć, jak wyszukać zamiennik i co zrobić, gdy numer został zastąpiony.",
      body: `Numer OEM to numer części nadany przez producenta agregatu. To najpewniejszy sposób, żeby zamówić właściwą część: nazwa „wentylator” czy „czujnik” pasuje do dziesiątek różnych pozycji, a numer wskazuje jedną.

## Gdzie znaleźć numer części

- **Na starej części.** Szukaj naklejki, tabliczki lub numeru wybitego na obudowie. Przed demontażem zrób zdjęcie: naklejki często się ścierają.
- **W katalogu części do agregatu.** Producent podaje numery w katalogu części (parts manual) dla danego modelu.
- **Na fakturze z poprzedniej naprawy.** Serwisy zwykle wpisują numer części na fakturze lub w zleceniu.

## Model i numer seryjny agregatu

Jeśli numeru części nie da się odczytać, potrzebny będzie model i numer seryjny agregatu. Znajdziesz je na tabliczce znamionowej agregatu. Ten sam model bywa produkowany w kilku wersjach, dlatego numer seryjny pomaga dobrać właściwą część.

## Jak wyszukać część w sklepie

1. Wpisz numer w wyszukiwarkę na górze strony. Spacje, kropki i myślniki nie mają znaczenia: \`78-1234\` i \`781234\` dadzą ten sam wynik.
2. Jeśli znasz tylko model agregatu, otwórz [katalog](/pl/catalog), wybierz markę, serię i model agregatu, a potem zespół, np. wentylatory albo filtry.
3. W karcie produktu sprawdź listę numerów OEM, modele agregatów i wymiary.

## Numer został zastąpiony

Producenci czasem zastępują stary numer nowym. W karcie produktu widać, które numery dana część zastępuje. Jeśli wyszukiwarka nic nie znajduje, [napisz do nas](/pl/contact): podaj numer, model i numer seryjny agregatu oraz zdjęcie części. Sprawdzimy zamiennik.`,
    },
    ru: {
      slug: "kak-najti-zapchast-po-oem-nomeru",
      title: "Как найти запчасть для рефрижератора по OEM-номеру",
      excerpt: "Где искать номер детали на агрегате Thermo King или Carrier, как искать его на сайте и что делать, если номер заменён.",
      seoDescription: "OEM-номер детали рефрижератора Thermo King и Carrier: где его найти, как подобрать аналог и что делать, если номер заменён новым.",
      body: `OEM-номер — это номер детали, который присвоил производитель агрегата. Это самый надёжный способ заказать нужную деталь: под словом «вентилятор» или «датчик» скрываются десятки разных позиций, а номер указывает на одну.

## Где найти номер детали

- **На старой детали.** Ищите наклейку, табличку или номер, выбитый на корпусе. Сфотографируйте деталь до снятия: наклейки часто стираются.
- **В каталоге запчастей агрегата.** Производитель указывает номера в каталоге запчастей (parts manual) для конкретной модели.
- **В счёте за прошлый ремонт.** Сервисы обычно пишут номер детали в счёте или заказ-наряде.

## Модель и серийный номер агрегата

Если номер детали не читается, понадобятся модель и серийный номер агрегата. Они указаны на заводской табличке агрегата. Одна модель бывает в нескольких исполнениях, поэтому серийный номер помогает подобрать правильную деталь.

## Как искать деталь на сайте

1. Введите номер в поиск вверху страницы. Пробелы, точки и дефисы не важны: \`78-1234\` и \`781234\` дадут одинаковый результат.
2. Если известна только модель агрегата, откройте [каталог](/ru/catalog), выберите марку, серию и модель установки, а затем узел, например вентиляторы или фильтры.
3. В карточке товара проверьте список OEM-номеров, модели агрегатов и размеры.

## Номер заменён новым

Производители иногда заменяют старый номер новым. В карточке товара видно, какие номера заменяет деталь. Если поиск ничего не нашёл, [напишите нам](/ru/contact): укажите номер, модель и серийный номер агрегата и приложите фото детали. Мы проверим замену.`,
    },
  },
  {
    key: "zamiennik-czy-oryginal-czesci-do-agregatu",
    pl: {
      slug: "zamiennik-czy-oryginal-czesci-do-agregatu",
      title: "Zamiennik czy oryginał: jak wybrać część do agregatu chłodniczego",
      excerpt: "Czym jest zamiennik części do Thermo King i Carrier, jak sprawdzić, czy pasuje, i jakie prawa ma kupujący.",
      seoDescription: "Zamienniki części do agregatów Thermo King i Carrier: czym różnią się od oryginału, jak sprawdzić dopasowanie i jaka obowiązuje odpowiedzialność.",
      body: `Zamiennik to część innego producenta, zaprojektowana tak, by zastąpić część oryginalną: ma te same wymiary montażowe, przyłącza i parametry pracy. Zamienniki są zwykle tańsze i często łatwiej dostępne niż części oryginalne.

## Co sprawdzić przed zakupem

- **Numer OEM.** W karcie produktu podajemy numery oryginalnych części, które dana pozycja zastępuje. Porównaj je z numerem z Twojej części.
- **Model agregatu.** Sprawdź, czy Twój model jest na liście pasujących modeli.
- **Wymiary i przyłącza.** Porównaj wymiary, rozstaw otworów, typ złącza elektrycznego i średnice przyłączy.
- **Parametry elektryczne.** Dla wentylatorów, cewek i czujników sprawdź napięcie zasilania i typ złącza.

## Kiedy wybrać oryginał

Jeśli agregat jest na gwarancji producenta, sprawdź jej warunki przed użyciem zamiennika. W razie wątpliwości co do dopasowania [zapytaj nas](/pl/contact) przed zamówieniem: podaj model i numer seryjny agregatu.

## Prawa kupującego

Konsument może odstąpić od umowy zawartej przez internet w ciągu 14 dni bez podania przyczyny. Sprzedawca odpowiada też za zgodność towaru z umową. Szczegóły znajdziesz w [regulaminie](/pl/legal/terms) i na stronie [zwrotów](/pl/legal/returns).

## Montaż

Prace przy układzie chłodniczym, w tym odzysk i napełnianie czynnika, może wykonywać tylko osoba z certyfikatem F-gazowym. Części elektryczne montuj przy odłączonym zasilaniu agregatu.`,
    },
    ru: {
      slug: "analog-ili-original-zapchasti-refrizheratora",
      title: "Аналог или оригинал: как выбрать запчасть для рефрижератора",
      excerpt: "Что такое аналог запчасти для Thermo King и Carrier, как проверить совместимость и какие права у покупателя.",
      seoDescription: "Аналоги запчастей для рефрижераторов Thermo King и Carrier: чем отличаются от оригинала, как проверить совместимость, права покупателя.",
      body: `Аналог (заменитель) — это деталь другого производителя, сделанная так, чтобы заменить оригинальную: те же посадочные размеры, подключения и рабочие параметры. Аналоги обычно дешевле и часто доступнее оригинальных деталей.

## Что проверить перед покупкой

- **OEM-номер.** В карточке товара мы указываем номера оригинальных деталей, которые заменяет позиция. Сравните их с номером вашей детали.
- **Модель агрегата.** Проверьте, есть ли ваша модель в списке совместимых.
- **Размеры и подключения.** Сравните размеры, расположение крепёжных отверстий, тип электрического разъёма и диаметры штуцеров.
- **Электрические параметры.** Для вентиляторов, катушек и датчиков проверьте напряжение питания и тип разъёма.

## Когда выбрать оригинал

Если агрегат на гарантии производителя, проверьте её условия до установки аналога. Если сомневаетесь в совместимости, [спросите нас](/ru/contact) до заказа: укажите модель и серийный номер агрегата.

## Права покупателя

Потребитель может отказаться от договора, заключённого через интернет, в течение 14 дней без объяснения причин. Продавец также отвечает за соответствие товара договору. Подробности — в [правилах магазина](/ru/legal/terms) и на странице [возвратов](/ru/legal/returns).

## Установка

Работы с холодильным контуром, в том числе откачку и заправку хладагента, может выполнять только специалист с F-gas сертификатом. Электрические детали меняйте при отключённом питании агрегата.`,
    },
  },
  {
    key: "przeglad-agregatu-chlodniczego-przed-sezonem",
    nodes: ["engine-filters", "engine-belts"],
    pl: {
      slug: "przeglad-agregatu-chlodniczego-przed-sezonem",
      title: "Przegląd agregatu chłodniczego przed sezonem: lista kontrolna",
      excerpt: "Co sprawdzić w agregacie Thermo King lub Carrier przed latem, żeby uniknąć awarii w trasie, i jakie części warto mieć pod ręką.",
      seoDescription: "Lista kontrolna przeglądu agregatu chłodniczego Thermo King i Carrier przed sezonem: paski, filtry, skraplacz, wentylatory, test pre-trip.",
      body: `Awaria agregatu w trasie to ryzyko utraty ładunku. Krótki przegląd przed sezonem pozwala wychwycić większość typowych usterek. Terminy wymiany filtrów i oleju podaje instrukcja obsługi Twojego modelu: trzymaj się ich.

## Lista kontrolna

- **Paski napędowe.** Sprawdź, czy nie mają pęknięć i przetarć, i czy są prawidłowo napięte.
- **Skraplacz i parownik.** Oczyść lamele z kurzu, owadów i liści. Zabrudzony skraplacz obniża wydajność chłodzenia.
- **Wentylatory.** Sprawdź, czy obracają się swobodnie, bez hałasu i bicia, i czy łopatki nie są uszkodzone.
- **Filtry.** Wymień filtry paliwa, oleju i powietrza zgodnie z instrukcją.
- **Ślady wycieku czynnika.** Tłuste plamy na przewodach i złączach mogą oznaczać nieszczelność. Naprawę układu chłodniczego zleć osobie z certyfikatem F-gazowym.
- **Odszranianie.** Sprawdź, czy cykl odszraniania uruchamia się i kończy prawidłowo.
- **Akumulator i przewody.** Sprawdź stan akumulatora, zaciski i izolację przewodów.
- **Uszczelki drzwi zabudowy.** Nieszczelne drzwi zwiększają obciążenie agregatu.

## Test przed trasą

Agregaty Thermo King i Carrier mają funkcję testu przed trasą (pre-trip). Uruchom go po przeglądzie i sprawdź kody alarmów na sterowniku.

## Części, które warto mieć

Filtry, paski i bezpieczniki to części, które najczęściej wymienia się przy przeglądzie. W [katalogu](/pl/catalog) wybierz model agregatu i zespół „Silnik”: tam są filtry i paski. Kilka z nich jest poniżej. Jeśli nie wiesz, która część pasuje, wpisz numer OEM w wyszukiwarkę.`,
    },
    ru: {
      slug: "podgotovka-refrizheratora-k-sezonu",
      title: "Подготовка рефрижератора к сезону: чек-лист",
      excerpt: "Что проверить в агрегате Thermo King или Carrier перед летом, чтобы не встать в рейсе, и какие запчасти держать под рукой.",
      seoDescription: "Чек-лист подготовки рефрижераторного агрегата Thermo King и Carrier к сезону: ремни, фильтры, конденсатор, вентиляторы, тест pre-trip.",
      body: `Поломка агрегата в рейсе — это риск потерять груз. Короткий осмотр перед сезоном помогает найти большинство типичных неисправностей. Сроки замены фильтров и масла указаны в руководстве к вашей модели: придерживайтесь их.

## Чек-лист

- **Приводные ремни.** Проверьте, нет ли трещин и потёртостей, и правильно ли они натянуты.
- **Конденсатор и испаритель.** Очистите ламели от пыли, насекомых и листьев. Грязный конденсатор снижает холодопроизводительность.
- **Вентиляторы.** Проверьте, что они вращаются свободно, без шума и биения, и лопасти не повреждены.
- **Фильтры.** Замените топливный, масляный и воздушный фильтры по руководству.
- **Следы утечки хладагента.** Масляные пятна на трубках и соединениях могут означать негерметичность. Ремонт холодильного контура доверьте специалисту с F-gas сертификатом.
- **Оттайка.** Проверьте, что цикл оттайки запускается и завершается правильно.
- **Аккумулятор и проводка.** Проверьте аккумулятор, клеммы и изоляцию проводов.
- **Уплотнители дверей кузова.** Негерметичные двери увеличивают нагрузку на агрегат.

## Тест перед рейсом

У агрегатов Thermo King и Carrier есть функция проверки перед рейсом (pre-trip). Запустите её после осмотра и проверьте коды аварий на контроллере.

## Какие запчасти держать под рукой

Фильтры, ремни и предохранители меняют при ТО чаще всего. В [каталоге](/ru/catalog) выберите модель установки и узел «Двигатель»: там фильтры и ремни. Несколько из них ниже. Если не уверены, какая деталь подходит, введите OEM-номер в поиск.`,
    },
  },
];
