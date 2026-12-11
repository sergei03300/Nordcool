import assert from "node:assert/strict";
import { breadcrumbList, clip, faqPage, ldJson, offerExtras, organization, productMetaDescription, website } from "./structured";

assert.equal(ldJson({ a: "</script>" }), '{"a":"\\u003c/script>"}');
const bc = breadcrumbList("https://x.pl", [["Katalog", "/pl/c"], ["Filtry ż", "/pl/c/filtry"]]);
assert.equal(bc.itemListElement[1].position, 2);
assert.equal(bc.itemListElement[1].item, "https://x.pl/pl/c/filtry");
assert.deepEqual(Object.keys(organization("https://x.pl", { name: "", email: "", phone: "", address: "", nip: "" })).sort(), ["@context", "@id", "@type", "name", "url"]);
assert.equal(organization("https://x.pl", { name: "A sp. z o.o.", email: "a@b.pl", phone: "", address: "", nip: "1234567890" }).vatID, "PL1234567890");
assert.equal(website("https://x.pl", "pl").potentialAction.target.urlTemplate, "https://x.pl/pl/search?q={search_term_string}");
assert.equal(faqPage([{ q: "Q?", a: "A." }]).mainEntity[0].acceptedAnswer.text, "A.");
assert.equal(offerExtras(null).shippingDetails, undefined);
assert.equal(offerExtras("15.99").shippingDetails?.shippingRate.value, "15.99");
assert.equal(offerExtras("15.99").hasMerchantReturnPolicy.merchantReturnDays, 14);

const d = productMetaDescription("pl", { name: "Pasek klinowy", oem: ["78-1234"], models: ["Thermo King SLX"], price: "120,00", inStock: true });
assert.equal(d, "Pasek klinowy. OEM 78-1234. Pasuje do Thermo King SLX. Cena 120,00 zł, w magazynie. Wysyłka InPost w Polsce.");
const long = productMetaDescription("ru", { name: "Очень длинное название детали ".repeat(5), oem: ["1", "2", "3", "4"], models: ["A", "B", "C", "D"], price: "1,00", inStock: false });
assert.ok(long.length <= 160, `${long.length}`);
assert.ok(long.endsWith("…"));
assert.equal(clip("short", 10), "short");
console.log("seo tests passed");
