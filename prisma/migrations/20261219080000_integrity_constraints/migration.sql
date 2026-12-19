-- Constraint integritas yang tidak bisa dinyatakan di schema Prisma.
-- Stok hanya berubah lewat StockMovement; nilai uang selalu integer rupiah >= 0.

ALTER TABLE "Part"
  ADD CONSTRAINT part_prices_nonneg_chk CHECK ("costPrice" >= 0 AND "priceRetail" >= 0 AND "priceWorkshop" >= 0 AND "priceWholesale" >= 0),
  ADD CONSTRAINT part_min_stock_nonneg_chk CHECK ("minStock" >= 0);

-- Nota tempo wajib punya jatuh tempo; nota tunai tidak.
ALTER TABLE "Invoice"
  ADD CONSTRAINT invoice_total_nonneg_chk CHECK ("total" >= 0),
  ADD CONSTRAINT invoice_credit_due_chk CHECK ("paymentTerm" = 'CASH' OR "dueDate" IS NOT NULL);

ALTER TABLE "InvoiceLine"
  ADD CONSTRAINT invoice_line_qty_chk CHECK ("qty" > 0),
  ADD CONSTRAINT invoice_line_amount_chk CHECK ("unitPrice" >= 0 AND "unitCost" >= 0 AND "lineTotal" = "qty" * "unitPrice");

ALTER TABLE "Payment"
  ADD CONSTRAINT payment_amount_pos_chk CHECK ("amount" > 0);

ALTER TABLE "StockMovement"
  ADD CONSTRAINT stock_movement_qty_chk CHECK (
    ("type" = 'IN' AND "qty" > 0) OR
    ("type" = 'SALE' AND "qty" < 0) OR
    ("type" = 'ADJUSTMENT' AND "qty" <> 0)
  ),
  ADD CONSTRAINT stock_movement_adjustment_reason_chk CHECK (
    "type" <> 'ADJUSTMENT' OR (length(btrim(coalesce("reason", ''))) > 0)
  ),
  ADD CONSTRAINT stock_movement_unit_cost_chk CHECK ("unitCost" >= 0);

-- Nomor nota dari sequence agar aman dari race saat banyak kasir.
CREATE SEQUENCE invoice_number_seq START 1;
