# Business rules (Briholm)

Brand: Briholm (umbrella brand, chosen by the owner 2026-12-11). Domains: briholm.pl (main), briholm.com (redirect).

## Scope
- Aftermarket (analog) refrigeration parts for trailer and truck reefer units: Thermo King and Carrier Transicold.
- No original (OEM-brand) parts sold as originals.
- Single brand for the store's own products.

## Languages
- Launch: Russian (ru), Polish (pl).
- Later: Czech (cs), Slovak (sk), English (en), German (de), Lithuanian (lt).

## Pricing
- Decided by the owner on 2026-12-10: -3% from the competitor's NET price. This overrides the base-price wording in the business plan (Claude Doc 4xEdwu7Fc5EYp4a6xKM25C).
- Competitor reference: tk.istore.pl (CHŁODNICTWO Rakoniewice). Their listed net price is the reference.
- Our NET price = competitor NET price x 0.97 (3% below). Rounded to grosz (0.01 PLN).
- The price is never below our landed cost (owner, 2026-12-10). If -3% would go below cost, the -3% rule does not apply and our NET price = landed cost + 20%, rounded up to the grosz. If -3% is at or above cost, -3% applies as usual.
- Our GROSS price = our NET x (1 + VAT rate). Default VAT rate 23%. Rounded to grosz.
- The competitor price, the date it was checked and our landed cost are stored on each product.
- Implemented in src/lib/pricing.ts.

## Catalog
- Owner creates the catalog in data/catalog.csv using docs/CATALOG_TEMPLATE.csv as the template.
- Each product needs: SKU, brand, assembly node, compatible unit models, names and descriptions in ru and pl, competitor net price, stock, weight and dimensions.
- Compatibility (equipment models) and relations (analogs, accessories, kits) are referenced by SKU.
- Import: `npm run catalog:import` (validates first; report in docs/CATALOG_VALIDATION.md). Editing after import: admin panel at /admin.

## Delivery and payments (planned)
- Payments: Przelewy24 (BLIK included). Not yet connected.
- Delivery: InPost first, then other popular services. Not yet connected.
- Free-delivery thresholds, return policy and terms: to be decided by the owner.

## Legal (to be prepared before launch)
- Terms of sale (regulamin), privacy policy (RODO), cookie consent, returns (14 days for consumers), seller details.

## Business assumptions source
- Business plan (Claude Doc 4xEdwu7Fc5EYp4a6xKM25C) is the source for budget, costs, duties, logistics, sales scenarios and the launch plan.
- Starting stock: sheet "Стартовый склад" (https://claude.ai/artifact/Qux3dEtdmADVFbuqdFs1Ad), imported into data/catalog.csv.
- Where the plan and this file differ, this file's pricing rule applies. Other sections of the plan are used as written, unless the owner says otherwise.
