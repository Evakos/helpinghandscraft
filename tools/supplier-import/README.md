# Supplier import

This tool brings a wholesaler's product file into the Helping Hands Craft shop.

It compares the supplier's file with the live shop and reports what it would change. Nothing is written to the shop until you add `--apply`.

```
python3 hhc_import.py ~/Downloads/westdesign.csv --supplier "West Design" --scope ~/Desktop/hhc-west-design-shortlist.csv
python3 hhc_import.py ~/Downloads/westdesign.csv --supplier "West Design" --scope ~/Desktop/hhc-west-design-shortlist.csv --apply
python3 hhc_import.py --undo runs/<stamp>-backup.json
```

## What it does

**Matching.** Each line in the file is matched to a shop product in this order:

1. barcode;
2. product code, ignoring spaces and dashes;
3. the numbers in the code.

**Matched products** get:

- the new price;
- stock status;
- barcode;
- supplier, supplier code and trade price, stored on the product;
- a description, if the product has none;
- photos, if the product has none.

A matched product that was a draft is published again, unless the file shows it out of stock. Product names and web addresses are kept as they are, so old links still work.

**New lines** are created as drafts for you to review. Their category comes from the supplier's category, or from `category_map` in config.json if you've set one.

**Missing lines.** Products this supplier should cover, but which aren't in the file, are set to draft. "Should cover" means the product is in `--scope` or was tagged by an earlier run. To skip this step, add `--no-draft-missing`. Nothing is ever deleted.

**Reports and backups.** Every run writes a report to `runs/`. Every apply also saves a backup there, and `--undo` puts that backup back.

## Settings (config.json)

**Pricing**

- The default is the maker's recommended price (RRP), unchanged.
- To sell below RRP, set `rrp_factor`. For example, `0.95` sells 5% under RRP.
- Without an RRP, the price is worked out as: trade price, plus VAT, times `markup_on_trade`, rounded up to .99.
- A margin under 30% is flagged in the report.

**Column names.** If the tool can't find a column, add that supplier's header name to `columns`.

**Excel files.** These need `pip3 install openpyxl`. Otherwise, save the file as CSV.
