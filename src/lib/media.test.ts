import assert from "node:assert/strict";
import path from "node:path";
import { absoluteImageUrl, detectImageType, isValidImageUrl, mediaFileName, resolveMediaPath } from "./media";

const bytes = (...x: number[]) => new Uint8Array(x);
const ascii = (s: string, pad = 0) => new Uint8Array([...Buffer.from(s), ...new Array(pad).fill(0)]);

assert.equal(detectImageType(bytes(0xff, 0xd8, 0xff, 0xe0)), "jpeg");
assert.equal(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "png");
assert.equal(detectImageType(ascii("RIFF\0\0\0\0WEBPVP8 ")), "webp");
assert.equal(detectImageType(ascii("GIF89a", 4)), "gif");
assert.equal(detectImageType(ascii("<svg xmlns=")), null);
assert.equal(detectImageType(ascii("%PDF-1.7")), null);
assert.equal(detectImageType(bytes()), null);

const root = path.resolve("/srv/uploads");
assert.equal(resolveMediaPath(["products", "nc-0001-ab12.webp"], root), path.join(root, "products", "nc-0001-ab12.webp"));
assert.equal(resolveMediaPath(["..", "etc", "passwd.png"], root), null);
assert.equal(resolveMediaPath(["products", "..", "..", "x.webp"], root), null);
assert.equal(resolveMediaPath(["products", "a%2F..%2Fb.webp"], root), null);
assert.equal(resolveMediaPath(["products", "script.js"], root), null);
assert.equal(resolveMediaPath([], root), null);

assert.equal(mediaFileName("NC-0001", "ab12cd34"), "nc-0001-ab12cd34.webp");
assert.equal(mediaFileName("Ä/..", "00"), "item-00.webp");

assert.ok(isValidImageUrl("https://cdn.example.com/a.jpg"));
assert.ok(isValidImageUrl("/media/products/nc-0001-ab12.webp"));
assert.ok(!isValidImageUrl("/media/../secret.webp"));
assert.ok(!isValidImageUrl("img.jpg"));
assert.ok(!isValidImageUrl("javascript:alert(1)"));

assert.equal(absoluteImageUrl("/media/products/a.webp", "https://nordcool.pl"), "https://nordcool.pl/media/products/a.webp");
assert.equal(absoluteImageUrl("https://cdn.example.com/a.jpg", "https://nordcool.pl"), "https://cdn.example.com/a.jpg");

console.log("media tests passed");
