// Creates a secret for two-factor sign-in to the admin. Run: npm run admin:2fa
// 1. Put the printed ADMIN_TOTP_SECRET into .env (or the hosting settings) and restart the app.
// 2. Add the account to an authenticator app: scan a QR code made from the otpauth:// link, or type the secret by hand.
import { newTotpSecret, totpUri } from "../src/lib/admin-auth";

const secret = newTotpSecret();
console.log(`ADMIN_TOTP_SECRET=${secret}`);
console.log(`\nAuthenticator app link (QR code content):\n${totpUri(secret)}`);
console.log("\nKeep the secret private. Changing it signs out all admin sessions.");
