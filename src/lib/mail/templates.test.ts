import assert from "node:assert/strict";
import { formatPlnPlain, newOrderStaffMail, orderConfirmationMail, orderStatusMail, passwordResetMail, welcomeMail, type OrderMailData } from "./templates";

const order: OrderMailData = {
  number: "NC-261211-ABC123",
  locale: "pl",
  fullName: "Jan <b>Kowalski</b>",
  items: [
    { name: "Pasek 1050 mm", sku: "NC-0001", quantity: 2, unitPricePln: "100.50" },
    { name: "Filtr", sku: "NC-0002", quantity: 1, unitPricePln: "20.00" },
  ],
  subtotalPln: "221.00",
  deliveryPln: "15.99",
  totalPln: "236.99",
  deliveryLabel: "InPost Paczkomat",
  deliveryAddress: { lockerId: "WAW01M" },
  orderUrl: "https://shop.example/pl/order/NC-261211-ABC123",
};

assert.equal(formatPlnPlain("236.99", "pl"), "236,99 zł");

const c = orderConfirmationMail(order);
assert.equal(c.subject, "Zamówienie NC-261211-ABC123 przyjęte");
assert.ok(c.text.includes("Pasek 1050 mm (NC-0001) × 2: 201,00 zł"));
assert.ok(c.text.includes("Do zapłaty: 236,99 zł"));
assert.ok(c.text.includes("WAW01M"));
assert.ok(c.html.includes("Jan &lt;b&gt;Kowalski&lt;/b&gt;"), "names are escaped in HTML");
assert.ok(!c.html.includes("<b>Kowalski"), "no raw HTML from user input");
assert.ok(c.html.includes(order.orderUrl));

const ru = orderConfirmationMail({ ...order, locale: "ru" });
assert.equal(ru.subject, "Заказ NC-261211-ABC123 принят");
assert.ok(ru.text.includes("К оплате"));

const staff = newOrderStaffMail({ ...order, email: "jan@example.com", phone: "600100200", companyName: null, nip: "1234567890", adminUrl: "https://shop.example/admin/orders/5" });
assert.ok(staff.subject.startsWith("Новый заказ NC-261211-ABC123"));
assert.ok(staff.text.includes("NIP 1234567890"));
assert.ok(staff.text.includes("Язык клиента: pl"));

// Payment instructions
const transfer = orderConfirmationMail({ ...order, payment: { method: "bank_transfer", recipient: "Firma <X>", iban: "PL61 1090 1014 0000 0712 1981 2874", bankName: "", days: 7 } });
assert.ok(transfer.text.includes("Numer rachunku: PL61 1090 1014 0000 0712 1981 2874"));
assert.ok(transfer.text.includes("Tytuł przelewu: NC-261211-ABC123"));
assert.ok(transfer.text.includes("Kwota: 236,99 zł"));
assert.ok(transfer.text.includes("7 dni"));
assert.ok(transfer.html.includes("Firma &lt;X&gt;"));
assert.ok(!transfer.text.includes("Bank:"), "empty bank name is left out");
const noIban = orderConfirmationMail({ ...order, payment: { method: "bank_transfer", recipient: "", iban: "", bankName: "", days: 7 } });
assert.ok(noIban.text.includes("wyślemy w osobnej wiadomości"));
assert.ok(orderConfirmationMail({ ...order, locale: "ru", payment: { method: "pay_on_pickup" } }).text.includes("Оплата при получении"));
assert.ok(c.text.includes("Link do płatności"), "old orders without a payment method keep the old text");
assert.ok(newOrderStaffMail({ ...order, payment: { method: "pay_on_pickup" }, email: "a@b.c", phone: "1", companyName: null, nip: null, adminUrl: "x" }).text.includes("Оплата: при самовывозе"));

const shipped = orderStatusMail({ number: order.number, locale: "pl", fullName: "Jan", status: "shipped", orderUrl: order.orderUrl, trackingNumber: "620000123456789012345678" });
assert.ok(shipped.text.includes("Numer przesyłki do śledzenia: 620000123456789012345678"));
assert.ok(shipped.html.includes("inpost.pl/sledzenie-przesylek?number=620000123456789012345678"));
assert.ok(!orderStatusMail({ number: order.number, locale: "pl", fullName: "Jan", status: "paid", orderUrl: order.orderUrl, trackingNumber: "X1" }).text.includes("X1"), "tracking only for shipped");

const st = orderStatusMail({ number: order.number, locale: "pl", fullName: "Jan", status: "shipped", orderUrl: order.orderUrl });
assert.equal(st.subject, "Zamówienie NC-261211-ABC123: wysłane");

assert.equal(welcomeMail({ locale: "ru", fullName: "Иван", accountUrl: "https://x/ru/account" }).subject, "Аккаунт в NORDCOOL создан");
const reset = passwordResetMail({ locale: "pl", fullName: "Jan", resetUrl: "https://x/pl/account/reset?token=abc" });
assert.ok(reset.text.includes("https://x/pl/account/reset?token=abc"));
assert.ok(reset.html.includes("token=abc"));

console.log("mail template tests passed");
