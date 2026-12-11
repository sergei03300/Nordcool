export const STATUS_LABELS: Record<string, string> = { draft: "Черновик", active: "В продаже", archived: "Архив" };
export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: "Ожидает оплаты", paid: "Оплачен", shipped: "Отправлен", delivered: "Доставлен", cancelled: "Отменён", refunded: "Возврат",
};

export const MAIL_KIND_LABELS: Record<string, string> = {
  order_confirmation: "Подтверждение заказа",
  order_new: "Новый заказ (магазину)",
  order_status: "Смена статуса",
  welcome: "Регистрация",
  password_reset: "Восстановление пароля",
  contact: "Сообщение с сайта",
};

export const MAIL_STATUS_LABELS: Record<string, string> = { pending: "ждёт отправки", sent: "отправлено", failed: "ошибка" };
export const PAYMENT_LABELS: Record<string, string> = { bank_transfer: "банковский перевод", pay_on_pickup: "при самовывозе", przelewy24: "Przelewy24 (не подключена)" };
