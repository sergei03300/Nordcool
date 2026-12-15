import assert from "node:assert/strict";
import { proposalKey, signAgentToken, signToken, verifyAgentToken, verifyToken } from "./token";

const key = "k".repeat(40);
const t = signAgentToken({ sub: "customer:7", cid: 7, loc: "pl", aud: "agent" }, key);
assert.equal(verifyAgentToken(t, key, "agent")?.cid, 7);
assert.equal(verifyAgentToken(t, key, "shop"), null, "audience is checked");
assert.equal(verifyAgentToken(t, "z".repeat(40), "agent"), null, "key is checked");
const [h, b, sig] = t.split(".");
const forged = Buffer.from(JSON.stringify({ sub: "customer:1", cid: 1, loc: "pl", aud: "agent", exp: 9e9 })).toString("base64url");
assert.equal(verifyAgentToken(`${h}.${forged}.${sig}`, key, "agent"), null, "payload change breaks the signature");
assert.equal(verifyToken(signToken({ exp: 1 }, key), key), null, "expired");
assert.equal(verifyToken(`${h}.${b}`, key), null, "malformed");
// A chat token is not a valid order proposal and the other way round.
assert.equal(verifyToken(t, proposalKey(key)), null);
assert.equal(verifyAgentToken(signToken({ sub: "x", aud: "agent", exp: 9e9 }, proposalKey(key)), key, "agent"), null);
console.log("agent token tests passed");
