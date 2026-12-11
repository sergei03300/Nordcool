// Seller details for legal pages, invoices and the footer. EMPTY until the owner provides them:
// empty values are shown on the site as highlighted placeholders.
export const COMPANY = {
  name: process.env.COMPANY_NAME ?? "",
  address: process.env.COMPANY_ADDRESS ?? "",
  nip: process.env.COMPANY_NIP ?? "",
  regon: process.env.COMPANY_REGON ?? "",
  register: process.env.COMPANY_REGISTER ?? "", // CEIDG or KRS entry
  email: process.env.COMPANY_EMAIL ?? "",
  phone: process.env.COMPANY_PHONE ?? "",
  returnAddress: process.env.COMPANY_RETURN_ADDRESS ?? "",
  bankAccount: process.env.COMPANY_BANK_ACCOUNT ?? "", // IBAN for bank transfers (PL + 26 digits)
  bankName: process.env.COMPANY_BANK_NAME ?? "",
};
export type CompanyField = keyof typeof COMPANY;
