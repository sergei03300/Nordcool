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
- Pricing: resolved on 2026-12-10. The owner keeps net -3% from the competitor. The business plan's base-price wording is outdated for pricing; its other figures are still used. The 75% gross-margin figure and the scenarios in the plan assume the old base price and need recalculation.
- Below-cost items: resolved on 2026-12-10. The price is never below landed cost; for 5 items the -3% rule does not apply (see docs/PRICING_RECALC.md).
- Supplier prices on the "Поставщики Alibaba" sheet are unverified.

## Open checks
- Verify every OEM and interchange number against the manufacturer's catalogue.
- Verify compatibility per model. Use the status A/B/C process from the business plan.
- Confirm stock quantities and weights with the owner.
