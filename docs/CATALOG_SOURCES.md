# Catalog draft: sources and status

Status: DRAFT. Every product is `draft`, stock is the owner's hypothesis, nothing is verified yet.

## Source
- Stock sheet "Стартовый склад — аналоги Thermo King и Carrier" (https://claude.ai/artifact/Qux3dEtdmADVFbuqdFs1Ad), sheet "Позиции", read on 2026-12-10 (revision 9).
- 419 positions were imported. 10 rows without an OEM number were skipped.
- Competitor net price (`competitor_net_pln`) comes from tk.istore.pl. Our price is calculated by src/lib/pricing.ts (net = competitor net x 0.97, gross = net x 1.23).
- Stock quantities (`stock_qty`) are the owner's hypothesis, not sales data.
- Weights come from the sheet's estimate (kg, converted to grams).
- Compatibility (`equipment_models`) and OEM numbers are the competitor's and suppliers' data. Not verified.

## Category mapping
- Срочный ремонт -> urgent-repair (202)
- ТО-расходники -> service-consumables (33)
- Корпус / капремонт -> body-overhaul (184)

## Known gaps
- `name_ru` holds the internal "Узел" (component) name. Final product names and all descriptions are still needed.
- Polish names, descriptions, dimensions and images: empty.
- Analog and accessory relations: empty.
- Interchange numbers: empty.
- The 10 skipped rows need a look: they have no OEM number.
- The stock sheet's summary shows 429 rows. Import gives 419 (see above).

## Conflicts to resolve
- Pricing: the business plan (Claude Doc 4xEdwu7Fc5EYp4a6xKM25C) says the base price equals the competitor's net price, with a gross margin of about 75% on the starting stock. The rule given in this project is net -3%. Decide which one applies.
- Supplier prices on the "Поставщики Alibaba" sheet are unverified.

## Open checks
- Verify every OEM and interchange number against the manufacturer's catalogue.
- Verify compatibility per model. Use the status A/B/C process from the business plan.
- Confirm stock quantities and weights with the owner.
