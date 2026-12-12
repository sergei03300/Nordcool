// E-mail templates (ru/pl). Pure functions: data in, { subject, text, html } out. Tested in templates.test.ts.

import { SITE_NAME } from "@/lib/site";

const BRAND = SITE_NAME.toUpperCase();
export type MailLocale = "ru" | "pl";

export interface Mail { subject: string; text: string; html: string }

export interface OrderMailData {
  number: string;
  locale: MailLocale;
  fullName: string;
  items: { name: string; sku: string; quantity: number; unitPricePln: string }[];
  subtotalPln: string;
  deliveryPln: string;
  totalPln: string;
  deliveryLabel: string;
  deliveryAddress: Record<string, string> | null;
  orderUrl: string;
  /** How the customer pays. Missing = old behaviour (payment link later). */
  payment?: OrderPayment;
}

export type OrderPayment =
  | { method: "bank_transfer"; recipient: string; iban: string; bankName: string; days: number }
  | { method: "pay_on_pickup" };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function formatPlnPlain(value: string, locale: MailLocale): string {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "pl-PL", { style: "currency", currency: "PLN" })
    .format(Number(value))
    .replace(/ | /g, " ");
}

const T = {
  ru: {
    hello: (n: string) => `Здравствуйте, ${n}!`,
    confirmSubject: (n: string) => `Заказ ${n} принят`,
    confirmIntro: `Спасибо за заказ в ${BRAND}. Мы его получили.`,
    paymentSoon: "Ссылку на оплату пришлём отдельно: онлайн-оплата будет подключена позже.",
    tracking: "Номер посылки для отслеживания",
    transferTitle: "Данные для перевода", recipient: "Получатель", bankAccount: "Номер счёта", bank: "Банк", amount: "Сумма", reference: "Назначение платежа",
    transferDeadline: (d: number) => `Оплатите, пожалуйста, в течение ${d} дней. Заказ отправим после поступления денег.`,
    transferLater: "Номер счёта для перевода пришлём отдельным письмом.",
    payOnPickup: "Оплата при получении заказа, наличными или картой.",
    items: "Товары", qty: "шт.", subtotal: "Товары", delivery: "Доставка", total: "К оплате", address: "Адрес доставки",
    view: "Посмотреть заказ",
    statusSubject: (n: string, st: string) => `Заказ ${n}: ${st}`,
    statusIntro: (n: string, st: string) => `Статус вашего заказа ${n} изменился: ${st}.`,
    statuses: { pending: "ожидает оплаты", paid: "оплачен", shipped: "отправлен", delivered: "доставлен", cancelled: "отменён", refunded: "деньги возвращены" } as Record<string, string>,
    welcomeSubject: `Аккаунт в ${BRAND} создан`,
    welcomeIntro: "Ваш аккаунт создан. В личном кабинете видны заказы, а ваши данные подставляются при оформлении.",
    account: "Личный кабинет",
    resetSubject: `Восстановление пароля ${BRAND}`,
    resetIntro: "Мы получили запрос на смену пароля. Ссылка действует 1 час и работает один раз.",
    resetButton: "Задать новый пароль",
    resetIgnore: "Если вы не запрашивали смену пароля, просто проигнорируйте это письмо.",
    footer: `${BRAND}: запчасти для рефрижераторов. Это автоматическое письмо.`,
  },
  pl: {
    hello: (n: string) => `Dzień dobry, ${n}!`,
    confirmSubject: (n: string) => `Zamówienie ${n} przyjęte`,
    confirmIntro: `Dziękujemy za zamówienie w ${BRAND}. Otrzymaliśmy je.`,
    paymentSoon: "Link do płatności wyślemy osobno: płatności online zostaną uruchomione wkrótce.",
    tracking: "Numer przesyłki do śledzenia",
    transferTitle: "Dane do przelewu", recipient: "Odbiorca", bankAccount: "Numer rachunku", bank: "Bank", amount: "Kwota", reference: "Tytuł przelewu",
    transferDeadline: (d: number) => `Prosimy o wpłatę w ciągu ${d} dni. Wyślemy zamówienie po zaksięgowaniu wpłaty.`,
    transferLater: "Numer rachunku do przelewu wyślemy w osobnej wiadomości.",
    payOnPickup: "Płatność przy odbiorze zamówienia, gotówką lub kartą.",
    items: "Produkty", qty: "szt.", subtotal: "Produkty", delivery: "Dostawa", total: "Do zapłaty", address: "Adres dostawy",
    view: "Zobacz zamówienie",
    statusSubject: (n: string, st: string) => `Zamówienie ${n}: ${st}`,
    statusIntro: (n: string, st: string) => `Status Twojego zamówienia ${n} zmienił się: ${st}.`,
    statuses: { pending: "oczekuje na płatność", paid: "opłacone", shipped: "wysłane", delivered: "dostarczone", cancelled: "anulowane", refunded: "zwrot pieniędzy" } as Record<string, string>,
    welcomeSubject: `Konto w ${BRAND} zostało utworzone`,
    welcomeIntro: "Twoje konto zostało utworzone. W panelu widzisz zamówienia, a Twoje dane uzupełniają się przy zamówieniu.",
    account: "Moje konto",
    resetSubject: `Resetowanie hasła ${BRAND}`,
    resetIntro: "Otrzymaliśmy prośbę o zmianę hasła. Link jest ważny 1 godzinę i działa jeden raz.",
    resetButton: "Ustaw nowe hasło",
    resetIgnore: "Jeśli to nie Ty, zignoruj tę wiadomość.",
    footer: `${BRAND}: części do agregatów chłodniczych. To wiadomość automatyczna.`,
  },
};

function layout(locale: MailLocale, bodyHtml: string): string {
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:8px">
<tr><td style="background:#0a2a4a;color:#ffffff;padding:16px 24px;font-size:20px;font-weight:bold;letter-spacing:1px;border-radius:8px 8px 0 0">${BRAND}</td></tr>
<tr><td style="padding:24px;font-size:14px;line-height:1.5">${bodyHtml}</td></tr>
<tr><td style="padding:16px 24px;font-size:12px;color:#71717a;border-top:1px solid #e4e4e7">${esc(T[locale].footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${esc(href)}" style="background:#0b5cab;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;display:inline-block">${esc(label)}</a></p>`;

function orderTable(d: OrderMailData): { html: string; text: string } {
  const t = T[d.locale];
  const money = (v: string) => formatPlnPlain(v, d.locale);
  const rows = d.items.map((i) =>
    `<tr><td style="padding:6px 0;border-bottom:1px solid #e4e4e7">${esc(i.name)}<br><span style="color:#71717a;font-size:12px">${esc(i.sku)} · ${i.quantity} ${t.qty}</span></td>` +
    `<td style="padding:6px 0;border-bottom:1px solid #e4e4e7;text-align:right;white-space:nowrap">${money(String(Number(i.unitPricePln) * i.quantity))}</td></tr>`).join("");
  const sum = (label: string, v: string, bold = false) =>
    `<tr><td style="padding:4px 0${bold ? ";font-weight:bold" : ""}">${esc(label)}</td><td style="padding:4px 0;text-align:right${bold ? ";font-weight:bold" : ""}">${money(v)}</td></tr>`;
  const address = d.deliveryAddress && Object.keys(d.deliveryAddress).length
    ? Object.entries(d.deliveryAddress).filter(([k]) => k !== "country").map(([, v]) => v).join(", ")
    : "";
  const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${rows}
${sum(t.subtotal, d.subtotalPln)}${sum(`${t.delivery}: ${d.deliveryLabel}`, d.deliveryPln)}${sum(t.total, d.totalPln, true)}</table>
${address ? `<p style="margin-top:16px"><b>${esc(t.address)}:</b> ${esc(address)}</p>` : ""}`;
  const text = [
    ...d.items.map((i) => `- ${i.name} (${i.sku}) × ${i.quantity}: ${money(String(Number(i.unitPricePln) * i.quantity))}`),
    `${t.subtotal}: ${money(d.subtotalPln)}`,
    `${t.delivery} (${d.deliveryLabel}): ${money(d.deliveryPln)}`,
    `${t.total}: ${money(d.totalPln)}`,
    ...(address ? [`${t.address}: ${address}`] : []),
  ].join("\n");
  return { html, text };
}

function paymentBlock(d: OrderMailData): { html: string; text: string } {
  const t = T[d.locale];
  const p = d.payment;
  if (!p) return { html: `<p style="color:#52525b">${esc(t.paymentSoon)}</p>`, text: t.paymentSoon };
  if (p.method === "pay_on_pickup") return { html: `<p>${esc(t.payOnPickup)}</p>`, text: t.payOnPickup };
  if (!p.iban) return { html: `<p>${esc(t.transferLater)}</p>`, text: t.transferLater };
  const rows: [string, string][] = [
    [t.recipient, p.recipient], [t.bankAccount, p.iban], ...(p.bankName ? [[t.bank, p.bankName] as [string, string]] : []),
    [t.amount, formatPlnPlain(d.totalPln, d.locale)], [t.reference, d.number],
  ];
  return {
    html: `<h2 style="font-size:16px;margin:20px 0 8px">${esc(t.transferTitle)}</h2>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;background:#f4f4f5;border-radius:6px;padding:12px;width:100%">${rows
      .map(([k, v]) => `<tr><td style="padding:3px 8px;color:#52525b">${esc(k)}</td><td style="padding:3px 8px;font-weight:bold">${esc(v)}</td></tr>`).join("")}</table>
<p>${esc(t.transferDeadline(p.days))}</p>`,
    text: [`${t.transferTitle}:`, ...rows.map(([k, v]) => `${k}: ${v}`), t.transferDeadline(p.days)].join("\n"),
  };
}

export function orderConfirmationMail(d: OrderMailData): Mail {
  const t = T[d.locale];
  const table = orderTable(d);
  const pay = paymentBlock(d);
  return {
    subject: t.confirmSubject(d.number),
    text: [t.hello(d.fullName), "", t.confirmIntro, "", table.text, "", pay.text, "", `${t.view}: ${d.orderUrl}`].join("\n"),
    html: layout(d.locale, `<p>${esc(t.hello(d.fullName))}</p><p>${esc(t.confirmIntro)}</p>
<h2 style="font-size:16px;margin:20px 0 8px">${esc(t.confirmSubject(d.number))}</h2>${table.html}
${pay.html}${button(d.orderUrl, t.view)}`),
  };
}

/** Notification for the shop staff (always Russian: the team works in Russian). */
export function newOrderStaffMail(d: OrderMailData & { email: string; phone: string; companyName: string | null; nip: string | null; adminUrl: string }): Mail {
  const ru = { ...d, locale: "ru" as const };
  const table = orderTable(ru);
  const contact = [d.fullName, d.email, d.phone, d.companyName, d.nip && `NIP ${d.nip}`].filter(Boolean).join(" · ");
  const pay = d.payment ? (d.payment.method === "bank_transfer" ? "банковский перевод (ждём оплату)" : "при самовывозе") : "не выбрана";
  return {
    subject: `Новый заказ ${d.number} на ${formatPlnPlain(d.totalPln, "ru")}`,
    text: [`Новый заказ ${d.number}`, `Клиент: ${contact}`, `Язык клиента: ${d.locale}`, `Оплата: ${pay}`, "", table.text, "", `В админке: ${d.adminUrl}`].join("\n"),
    html: layout("ru", `<p><b>Новый заказ ${esc(d.number)}</b></p><p>Клиент: ${esc(contact)}<br>Язык клиента: ${esc(d.locale)}<br>Оплата: ${esc(pay)}</p>${table.html}${button(d.adminUrl, "Открыть в админке")}`),
  };
}

/** Public tracking page for an InPost parcel number. */
export function trackingUrl(trackingNumber: string): string {
  return `https://inpost.pl/sledzenie-przesylek?number=${encodeURIComponent(trackingNumber)}`;
}

export function orderStatusMail(d: { number: string; locale: MailLocale; fullName: string; status: string; orderUrl: string; trackingNumber?: string | null }): Mail {
  const t = T[d.locale];
  const st = t.statuses[d.status] ?? d.status;
  const track = d.status === "shipped" && d.trackingNumber ? d.trackingNumber : null;
  return {
    subject: t.statusSubject(d.number, st),
    text: [t.hello(d.fullName), "", t.statusIntro(d.number, st), ...(track ? ["", `${t.tracking}: ${track}`, trackingUrl(track)] : []), "", `${t.view}: ${d.orderUrl}`].join("\n"),
    html: layout(d.locale, `<p>${esc(t.hello(d.fullName))}</p><p>${esc(t.statusIntro(d.number, st))}</p>${track ? `<p>${esc(t.tracking)}: <a href="${esc(trackingUrl(track))}">${esc(track)}</a></p>` : ""}${button(d.orderUrl, t.view)}`),
  };
}

export function welcomeMail(d: { locale: MailLocale; fullName: string; accountUrl: string }): Mail {
  const t = T[d.locale];
  return {
    subject: t.welcomeSubject,
    text: [t.hello(d.fullName), "", t.welcomeIntro, "", `${t.account}: ${d.accountUrl}`].join("\n"),
    html: layout(d.locale, `<p>${esc(t.hello(d.fullName))}</p><p>${esc(t.welcomeIntro)}</p>${button(d.accountUrl, t.account)}`),
  };
}

export function passwordResetMail(d: { locale: MailLocale; fullName: string; resetUrl: string }): Mail {
  const t = T[d.locale];
  return {
    subject: t.resetSubject,
    text: [t.hello(d.fullName), "", t.resetIntro, "", d.resetUrl, "", t.resetIgnore].join("\n"),
    html: layout(d.locale, `<p>${esc(t.hello(d.fullName))}</p><p>${esc(t.resetIntro)}</p>${button(d.resetUrl, t.resetButton)}<p style="color:#71717a">${esc(t.resetIgnore)}</p>`),
  };
}

/** Contact form message for the shop staff (Russian). Reply-To is the customer, so "Reply" answers them. */
export function contactStaffMail(d: { name: string; email: string; phone: string | null; orderNumber: string | null; message: string; locale: MailLocale; adminUrl: string }): Mail {
  const meta = [`От: ${d.name} <${d.email}>`, d.phone && `Телефон: ${d.phone}`, d.orderNumber && `Заказ: ${d.orderNumber}`, `Язык: ${d.locale}`].filter(Boolean) as string[];
  return {
    subject: `Сообщение с сайта от ${d.name}`.slice(0, 300),
    text: [...meta, "", d.message, "", `В админке: ${d.adminUrl}`].join("\n"),
    html: layout("ru", `<p>${meta.map(esc).join("<br>")}</p><p style="white-space:pre-wrap;background:#f4f4f5;padding:12px;border-radius:6px">${esc(d.message)}</p>${button(d.adminUrl, "Открыть в админке")}`),
  };
}
