"""Écrit un classeur Excel (sortie standard) à partir d'une ligne JSON par table (entrée standard).

Chaque ligne : {"table": ..., "colonnes": [...], "lignes": [{colonne: valeur}, ...]}.
Une feuille par table. Bibliothèque standard seulement : rien à installer sur la machine de sauvegarde.
"""
import io
import json
import re
import sys
import zipfile
from xml.sax.saxutils import escape

FEUILLES = {
    "User": "Comptes", "UserEvent": "Journal des comptes", "Order": "Commandes", "OrderItem": "Articles commandés",
    "OrderEvent": "Suivi des commandes", "Product": "Produits", "ProductPriceChange": "Historique des prix",
    "Category": "Rayons", "Company": "Entreprises clientes", "Merchant": "Commerçants", "MerchantMember": "Gérants", "Store": "Boutiques",
    "Courier": "Livreurs", "Address": "Adresses", "PartnerApplication": "Dossiers partenaires",
    "ApplicationDocument": "Pièces des dossiers", "ApplicationEvent": "Suivi des dossiers",
    "BackupEvent": "Journal des sauvegardes", "OutboxEvent": "Messages techniques",
}
ORDRE = list(FEUILLES)
INTERDITS = re.compile("[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\U00010000-\U0010ffff]")
DATE = re.compile(r"^(\d{4}-\d\d-\d\d)T(\d\d:\d\d:\d\d)(\.\d+)?$")


def cellule(valeur, style=""):
    if valeur is None:
        return "<c/>"
    if isinstance(valeur, bool):
        valeur = "oui" if valeur else "non"
    if isinstance(valeur, (int, float)) and abs(valeur) < 1e15:
        return f"<c><v>{valeur}</v></c>"
    if isinstance(valeur, list) and all(isinstance(v, str) for v in valeur):
        valeur = ", ".join(valeur)
    if not isinstance(valeur, str):
        valeur = json.dumps(valeur, ensure_ascii=False)
    valeur = DATE.sub(r"\1 \2", valeur)
    # Texte littéral (inlineStr) : une valeur commençant par « = » n'est jamais lue comme une formule.
    texte = escape(INTERDITS.sub("", valeur)[:32000])
    return f'<c t="inlineStr"{style}><is><t xml:space="preserve">{texte}</t></is></c>'


def feuille(table):
    colonnes = table["colonnes"]
    titres = [re.sub(r"Cents$", " (MAD)", c) for c in colonnes]
    yield (
        '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
        f'<cols><col min="1" max="{len(colonnes)}" width="22" customWidth="1"/></cols><sheetData>'
    )
    yield "<row>" + "".join(cellule(t, ' s="1"') for t in titres) + "</row>"
    for ligne in table["lignes"]:
        valeurs = (ligne.get(c) for c in colonnes)
        yield "<row>" + "".join(
            cellule(v / 100 if c.endswith("Cents") and isinstance(v, int) else v) for c, v in zip(colonnes, valeurs)
        ) + "</row>"
    yield "</sheetData></worksheet>"


def main():
    tables = [json.loads(ligne) for ligne in sys.stdin if ligne.strip()]
    if not tables:
        sys.exit("aucune table à exporter")
    tables.sort(key=lambda t: (ORDRE.index(t["table"]) if t["table"] in ORDRE else len(ORDRE), t["table"]))
    ns = "http://schemas.openxmlformats.org"
    entete = '<?xml version="1.0" encoding="UTF-8"?>'
    numeros = range(1, len(tables) + 1)
    sortie = io.BytesIO()
    with zipfile.ZipFile(sortie, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", entete + f'<Types xmlns="{ns}/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            + "".join(f'<Override PartName="/xl/worksheets/sheet{n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' for n in numeros)
            + "</Types>")
        z.writestr("_rels/.rels", entete + f'<Relationships xmlns="{ns}/package/2006/relationships">'
            f'<Relationship Id="rId1" Type="{ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        z.writestr("xl/workbook.xml", entete + f'<workbook xmlns="{ns}/spreadsheetml/2006/main" xmlns:r="{ns}/officeDocument/2006/relationships"><sheets>'
            + "".join(f'<sheet name="{escape(FEUILLES.get(t["table"], t["table"])[:31])}" sheetId="{n}" r:id="rId{n}"/>' for n, t in zip(numeros, tables))
            + "</sheets></workbook>")
        z.writestr("xl/_rels/workbook.xml.rels", entete + f'<Relationships xmlns="{ns}/package/2006/relationships">'
            + "".join(f'<Relationship Id="rId{n}" Type="{ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{n}.xml"/>' for n in numeros)
            + f'<Relationship Id="rId{len(tables) + 1}" Type="{ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')
        z.writestr("xl/styles.xml", entete + f'<styleSheet xmlns="{ns}/spreadsheetml/2006/main">'
            '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
            '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
            '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>'
            '<cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>')
        for n, t in zip(numeros, tables):
            z.writestr(f"xl/worksheets/sheet{n}.xml", "".join(feuille(t)))
    sys.stdout.buffer.write(sortie.getvalue())


main()
