"""Generate 02_seed_data.sql from the project workbook.

Usage (from the bharat_games_db folder, needs: pip install openpyxl):
    python tools/generate_seed_from_workbook.py docs/Indian_Traditional_Games_DBMS_Data.xlsx postgresql/02_seed_data.sql

It rewrites 02_seed_data.sql and also rebuilds bharat_games_full.sql next to it.
Use the generated SQL only on a disposable coursework server. It rebuilds the public tables.
"""
import sys
import datetime
import openpyxl

WB_PATH, OUT_PATH = sys.argv[1], sys.argv[2]

# (sheet, table, columns, id column for identity reset or None)
TABLES = [
    ("CATEGORY", "category", ["category_id", "category_name", "description"], "category_id"),
    ("REGION", "region", ["region_id", "region_name", "region_type", "country"], "region_id"),
    ("EQUIPMENT", "equipment", ["equipment_id", "equipment_name", "description", "material"], "equipment_id"),
    ("SOURCE", "source", ["source_id", "title", "publisher", "source_url", "accessed_on"], "source_id"),
    ("GAME", "game", ["game_id", "game_name", "description", "origin_period", "environment",
                      "min_players", "duration_minutes", "created_at"], "game_id"),
    ("GAME_CATEGORY", "game_category", ["game_id", "category_id"], None),
    ("GAME_REGION", "game_region", ["game_id", "region_id", "association_type", "cultural_notes"], None),
    ("GAME_ALIAS", "game_alias", ["alias_id", "game_id", "alias_name", "language"], "alias_id"),
    ("GAME_EQUIPMENT", "game_equipment", ["game_id", "equipment_id", "quantity", "is_mandatory", "notes"], None),
    ("GAME_SOURCE", "game_source", ["game_id", "source_id", "supporting_information"], None),
    ("RULESET", "ruleset", ["ruleset_id", "game_id", "ruleset_name", "setup_instructions",
                            "winning_condition", "min_players", "max_players", "is_verified"], "ruleset_id"),
]

DATE_ONLY = {"accessed_on"}


def lit(value, col):
    if value is None or (isinstance(value, str) and value.strip() == ""):
        return "NULL"
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return str(int(value)) if float(value).is_integer() else str(value)
    if isinstance(value, datetime.datetime):
        if col in DATE_ONLY:
            return f"DATE '{value.date().isoformat()}'"
        return f"TIMESTAMP '{value.strftime('%Y-%m-%d %H:%M:%S')}'"
    if isinstance(value, datetime.date):
        return f"DATE '{value.isoformat()}'"
    text = str(value).strip().replace("'", "''")
    return f"'{text}'"


def read_sheet(ws, columns):
    rows, header_found = [], False
    for row in ws.iter_rows(values_only=True):
        cells = list(row[: len(columns)])
        if not header_found:
            if [str(c).strip() if c is not None else None for c in cells] == columns:
                header_found = True
            continue
        if all(c is None for c in cells):
            continue
        rows.append(cells)
    if not header_found:
        raise SystemExit(f"Header {columns} not found in sheet {ws.title}")
    return rows


wb = openpyxl.load_workbook(WB_PATH, data_only=True)
out = []
out.append("""-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 02_seed_data.sql : Researched seed data (DML - INSERT)
-- ---------------------------------------------------------------------
-- Generated directly from Indian_Traditional_Games_DBMS_Data.xlsx so the
-- values match the workbook exactly. IDs are the workbook's stable seed IDs.
-- APP_USER, FAVORITE and REVIEW are intentionally left empty: they are
-- filled by real registrations or by the optional test script.
-- The whole load runs as ONE transaction: either every row loads or none.
-- =====================================================================

SET client_encoding = 'UTF8';

BEGIN;
""")

counts = {}
for sheet, table, cols, id_col in TABLES:
    rows = read_sheet(wb[sheet], cols)
    counts[table] = len(rows)
    out.append(f"-- {table.upper()} ({len(rows)} rows)")
    out.append(f"INSERT INTO {table} ({', '.join(cols)}) VALUES")
    values = [
        "    (" + ", ".join(lit(v, c) for v, c in zip(r, cols)) + ")" for r in rows
    ]
    out.append(",\n".join(values) + ";\n")

out.append("""-- ---------------------------------------------------------------------
-- Move each identity sequence past the highest seeded ID, so the next
-- INSERT without an explicit ID (e.g. a new game) gets the next free number.
-- ---------------------------------------------------------------------""")
resets = [
    f"    setval(pg_get_serial_sequence('{table}', '{id_col}'), (SELECT MAX({id_col}) FROM {table})) AS {table}_last_id"
    for sheet, table, cols, id_col in TABLES if id_col
]
out.append("SELECT\n" + ",\n".join(resets) + ";")
out.append("\nCOMMIT;\n")

with open(OUT_PATH, "w", encoding="utf-8") as fh:
    fh.write("\n".join(out))

for t, n in counts.items():
    print(f"{t:16s} {n}")


# ---------------------------------------------------------------------
# Rebuild the one-file pgAdmin script (01-07) so it carries the new data
# ---------------------------------------------------------------------
import os
folder = os.path.dirname(os.path.abspath(OUT_PATH))
parts = ["01_schema.sql", "02_seed_data.sql", "03_indexes.sql", "04_functions_triggers.sql",
         "05_views.sql", "06_security.sql", "07_validate_data.sql"]
full_path = os.path.join(folder, "bharat_games_full.sql")
if all(os.path.exists(os.path.join(folder, f)) for f in parts) and os.path.exists(full_path):
    with open(full_path, encoding="utf-8") as fh:
        header = fh.read().split("\n\n-- #####", 1)[0]
    with open(full_path, "w", encoding="utf-8") as fh:
        fh.write(header)
        for f in parts:
            fh.write("\n\n-- " + "#" * 69 + "\n-- ##### " + f + "\n-- " + "#" * 69 + "\n\n")
            with open(os.path.join(folder, f), encoding="utf-8") as part:
                fh.write(part.read())
    print("rebuilt", full_path)
    print("Note: 07_validate_data.sql has the expected row counts - update them if you added rows.")
