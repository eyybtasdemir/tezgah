"""ISO (İstanbul Sanayi Odası) üye listesini çeker.
Kullanım: python iso_scrape.py [çıktı.csv] [ek sorgu, ör. "ISCI1=10&ISCI2=49"]"""
import csv, html, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

OUT = sys.argv[1] if len(sys.argv) > 1 else "iso_uyeler.csv"
QUERY = sys.argv[2] if len(sys.argv) > 2 else ""
BASE = "https://eoda.iso.org.tr/UyeArama/UyeAramaIcerik?page1={}&IL=0&IHRACATCI=0&" + QUERY + "&AspxAutoDetectCookieSupport=1"
ROW = re.compile(r'data-id="(\d+)">([^<]*)</a></td>\s*<td>(.*?)</td>\s*<td>(.*?)</td>\s*<td>(.*?)</td>', re.S)


def get(page):
    req = urllib.request.Request(BASE.format(page), headers={
        "User-Agent": "Mozilla/5.0", "Cookie": "AspxAutoDetectCookieSupport=1"})
    return urllib.request.urlopen(req, timeout=30).read().decode("utf-8")


def fetch(page, tries=3):
    for i in range(tries):
        try:
            return [[page, id_] + [html.unescape(x).strip() for x in rest]
                    for id_, *rest in ROW.findall(get(page))]
        except Exception as e:
            if i == tries - 1:
                print(f"page {page} failed: {e}", file=sys.stderr)
                return []


first = get(1)
last = max(map(int, re.findall(r"page1=(\d+)", first) or [1]))
assert 0 < len(ROW.findall(first)) <= 20 and "0" not in [m[0] for m in ROW.findall(first)], "parser broken"
with ThreadPoolExecutor(4) as ex:
    rows = [r for page in ex.map(fetch, range(1, last + 1)) for r in page]
with open(OUT, "w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f)
    w.writerow(["sayfa", "id", "unvan", "meslek_grubu", "nace", "ihracatci"])
    w.writerows(rows)
print(OUT, last, "pages,", len(rows), "rows,", len({r[1] for r in rows}), "unique ids")
