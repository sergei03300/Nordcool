// Customer information pages (pl, ru). Same format as the legal pages: {{field}} = seller details from COMPANY_*,
// {{price:method}} = delivery price, {{days}} = payment term, {{pickupHours}}, {{shippingDays}}, {{freeFrom}}: from the admin settings. [DO UZUPEŁNIENIA] / [ЗАПОЛНИТЬ] = waits for the owner.
import type { LegalDoc } from "@/lib/legal";
import { SITE_NAME } from "@/lib/site";

export const INFO_PAGES = ["delivery", "faq", "about"] as const;
export type InfoPage = (typeof INFO_PAGES)[number];

export const infoPl: Record<InfoPage, LegalDoc> = {
  delivery: {
    title: "Dostawa i płatność",
    sections: [
      { h: "Sposoby dostawy", p: [
        "InPost Paczkomat: {{price:inpost_locker}}. Odbiór 24/7 w wybranym automacie, kod odbioru przychodzi SMS-em i e-mailem.",
        "Kurier InPost: {{price:inpost_courier}}. Dostawa pod wskazany adres na terenie Polski.",
        "{{freeFrom}}",
        "Odbiór osobisty: {{price:pickup}}. Adres: {{address}}. Godziny odbioru: {{pickupHours}}. Prosimy poczekać na wiadomość, że zamówienie jest gotowe.",
      ]},
      { h: "Czas realizacji", p: [
        "Produkty oznaczone „W magazynie” wysyłamy w ciągu {{shippingDays}} dni roboczych od zaksięgowania wpłaty.",
        "Produkty oznaczone „Na zamówienie” sprowadzamy od dostawcy; termin podajemy e-mailem po złożeniu zamówienia.",
        "Wysyłka do innych krajów UE: [DO UZUPEŁNIENIA]. Napisz do nas, sprawdzimy koszt.",
      ]},
      { h: "Płatność", p: [
        "Przelew tradycyjny: dane do przelewu widać po złożeniu zamówienia i przychodzą e-mailem. W tytule przelewu podaj numer zamówienia. Prosimy o wpłatę w ciągu {{days}} dni.",
        "Płatność przy odbiorze osobistym: gotówką lub kartą.",
        "Płatności online (BLIK, karta, szybki przelew) uruchomimy wkrótce.",
      ]},
      { h: "Faktura", p: [
        "Do każdego zamówienia wystawiamy fakturę VAT. Aby otrzymać fakturę na firmę, podaj nazwę firmy i NIP w formularzu zamówienia.",
      ]},
    ],
  },
  faq: {
    title: "Najczęstsze pytania",
    sections: [
      { h: "Jak znaleźć właściwą część?", p: [
        "Najpewniej po numerze OEM (np. z tabliczki lub starej części): wpisz go w wyszukiwarkę, spacje i myślniki nie mają znaczenia. Możesz też wybrać model agregatu w zakładce „Modele” i przejść do odpowiedniego zespołu.",
        "Nie masz pewności? Napisz do nas przez stronę Kontakt: podaj model agregatu, numer seryjny i zdjęcie części. Pomożemy dobrać.",
      ]},
      { h: "Co oznacza „Na zamówienie”?", p: [
        "Produktu nie ma teraz w naszym magazynie, ale możemy go sprowadzić. Po złożeniu zamówienia potwierdzimy termin e-mailem.",
      ]},
      { h: "Skąd wiem, że część pasuje?", p: [
        "W karcie produktu podajemy producenta, numery OEM i modele agregatów, do których część pasuje. W razie wątpliwości napisz do nas.",
      ]},
      { h: "Czy mogę zwrócić część?", p: [
        "Konsument może odstąpić od umowy w ciągu 14 dni bez podania przyczyny. Szczegóły na stronie „Zwroty”.",
      ]},
      { h: "Czy muszę zakładać konto?", p: [
        "Nie. Można kupować jako gość. Konto zapamiętuje dane do zamówień i pokazuje historię zakupów.",
      ]},
    ],
  },
  about: {
    title: "O nas",
    sections: [
      { h: SITE_NAME.toUpperCase(), p: [
        "Sprzedajemy części do agregatów chłodniczych naczep i samochodów: Thermo King i Carrier Transicold. Wyszukiwanie po numerach OEM i modelach agregatów pomaga szybko znaleźć właściwą część.",
        "Sprzedawca: {{name}}, {{address}}, NIP {{nip}}.",
      ]},
    ],
  },
};

export const infoRu: Record<InfoPage, LegalDoc> = {
  delivery: {
    title: "Доставка и оплата",
    sections: [
      { h: "Способы доставки", p: [
        "InPost Paczkomat (пачкомат): {{price:inpost_locker}}. Получение круглосуточно в выбранном автомате, код приходит по SMS и e-mail.",
        "Курьер InPost: {{price:inpost_courier}}. Доставка по адресу в Польше.",
        "{{freeFrom}}",
        "Самовывоз: {{price:pickup}}. Адрес: {{address}}. Часы выдачи: {{pickupHours}}. Дождитесь сообщения, что заказ готов.",
      ]},
      { h: "Сроки", p: [
        "Товары «В наличии» отправляем в течение {{shippingDays}} рабочих дней после поступления оплаты.",
        "Товары «Под заказ» привозим от поставщика; срок сообщим письмом после оформления.",
        "Доставка в другие страны ЕС: [ЗАПОЛНИТЬ]. Напишите нам, рассчитаем стоимость.",
      ]},
      { h: "Оплата", p: [
        "Банковский перевод: реквизиты видны после оформления заказа и приходят письмом. В назначении платежа укажите номер заказа. Оплатите, пожалуйста, в течение {{days}} дней.",
        "Оплата при самовывозе: наличными или картой.",
        "Онлайн-оплата (BLIK, карта, быстрый перевод) появится позже.",
      ]},
      { h: "Счёт-фактура", p: [
        "К каждому заказу выставляем счёт-фактуру VAT. Для фактуры на фирму укажите название компании и NIP при оформлении.",
      ]},
    ],
  },
  faq: {
    title: "Частые вопросы",
    sections: [
      { h: "Как найти нужную деталь?", p: [
        "Надёжнее всего по номеру OEM (с таблички или старой детали): введите его в поиск, пробелы и дефисы не важны. Можно также выбрать модель установки в разделе «Модели» и перейти в нужный узел.",
        "Не уверены? Напишите нам через страницу «Контакты»: модель установки, серийный номер и фото детали. Поможем подобрать.",
      ]},
      { h: "Что значит «Под заказ»?", p: [
        "Товара сейчас нет на нашем складе, но мы можем его привезти. После оформления подтвердим срок письмом.",
      ]},
      { h: "Как понять, что деталь подходит?", p: [
        "В карточке товара указаны производитель, номера OEM и модели установок, к которым деталь подходит. Если сомневаетесь, напишите нам.",
      ]},
      { h: "Можно ли вернуть деталь?", p: [
        "Потребитель может отказаться от договора в течение 14 дней без объяснения причин. Подробности на странице «Возвраты».",
      ]},
      { h: "Нужно ли регистрироваться?", p: [
        "Нет, можно покупать как гость. Аккаунт запоминает данные для заказов и показывает историю покупок.",
      ]},
    ],
  },
  about: {
    title: "О нас",
    sections: [
      { h: SITE_NAME.toUpperCase(), p: [
        "Продаём запчасти для рефрижераторных установок полуприцепов и грузовиков: Thermo King и Carrier Transicold. Поиск по номерам OEM и моделям установок помогает быстро найти нужную деталь.",
        "Продавец: {{name}}, {{address}}, NIP {{nip}}.",
      ]},
    ],
  },
};
