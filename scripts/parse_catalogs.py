"""Read college-by-major rows from the doctoral catalogs that universities publish themselves.

A row is kept only when its college is certain: named in the same table row (merged cells expanded)
or in the catalog's own title. Heading lines are trusted only when no major precedes the first heading
and nearly every known college has one; vertically centred college cells fail that test. The major code
must also belong to a discipline the school is known to offer. Anything else is dropped, never guessed.
"""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha1
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
CODE = re.compile(r"(?<![0-9A-Za-z])((?:0[1-9]|1[0-4])\d{2}[0-9A-Z]{2})(?![0-9A-Za-z])")
SKIP_TITLE = re.compile(r"推免|推荐免试|非全日制|在职|国际|留学|硕士|直博|联合培养|东方理工|转载|01班|专项")
OFFICIAL_HOST = re.compile(r"\.(edu|ac|cas)\.cn$|\.cas\.cn$")
NOT_A_NAME = re.compile(r"不区分|研究方向|方向$|拟招|招生")
MIN_ROWS = 5
MIN_HEADINGS = 0.75


def key(text):
    return re.sub(r"\s", "", re.sub(r"\(.*?\)", "", unicodedata.normalize("NFKC", text)))


def flat(text):
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", text or ""))


def pdf_rows(path):
    """Table rows with merged cells filled downwards, or plain lines on pages without tables."""
    import fitz
    fitz.TOOLS.mupdf_display_errors(False)
    with fitz.open(path) as document:
        for page in document:
            tables = page.find_tables().tables
            if not tables:
                yield from ([line] for line in page.get_text("text", sort=True).splitlines())
            for table in tables:
                above = []
                for row in table.extract():
                    above = [cell if cell is not None else (above[i] if i < len(above) else "") for i, cell in enumerate(row)]
                    yield above


def html_rows(path):
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(path.read_bytes()[:6_000_000], "lxml")
    for table in soup.select("table"):
        if table.select_one("table"):
            continue
        carried = {}
        for row in table.select("tr"):
            cells, column = [], 0
            queue = row.find_all(["td", "th"], recursive=False)
            while queue or column in carried:
                if column in carried:
                    text, left = carried[column]
                    cells.append(text)
                    if left > 1:
                        carried[column] = (text, left - 1)
                    else:
                        del carried[column]
                    column += 1
                    continue
                cell = queue.pop(0)
                text = cell.get_text(" ", strip=True)
                span = lambda name: int(cell.get(name)) if str(cell.get(name, "")).isdigit() else 1
                for _ in range(max(1, min(span("colspan"), 30))):
                    cells.append(text)
                    if span("rowspan") > 1:
                        carried[column] = (text, span("rowspan") - 1)
                    column += 1
            yield cells


def major_name(cells, index, code):
    """The name printed after the code in its cell, otherwise the next cell."""
    after = flat(cells[index]).split(code, 1)[1]
    after = re.sub(r"^[)）\]】]*(?:\((?:学术|专业)学位\))?", "", after)
    text = after or next((flat(cell) for cell in cells[index + 1:index + 3] if flat(cell)), "")
    match = re.match(r"[一-鿿][一-鿿、与和及·]*", key(text))
    return match[0] if match and 2 <= len(match[0]) <= 22 and not NOT_A_NAME.search(match[0]) else ""


def parse(job):
    path, catalog, colleges, disciplines = job
    path = Path(path)
    known = sorted((name for name in colleges if len(name) >= 3), key=len, reverse=True)
    find = lambda text: next((name for name in known if name in text), None)
    whole = find(key(catalog["title"]))
    kept, under, dropped, orphans, heading, how = defaultdict(dict), defaultdict(dict), 0, 0, None, Counter()
    try:
        rows = pdf_rows(path) if path.read_bytes()[:5] == b"%PDF-" else html_rows(path)
        for cells in rows:
            cells = [cell or "" for cell in cells]
            compact = [key(cell) for cell in cells]
            codes = [(index, code) for index, cell in enumerate(cells) for code in dict.fromkeys(CODE.findall(cell))]
            # 学院单元格应只写学院名和编号；夹在长文本里的学院名不可靠
            placed = {index: name for index, name in enumerate(map(find, compact)) if name and len(compact[index]) <= len(name) + 12}
            inline = set(placed.values())
            if not codes:
                line = "".join(dict.fromkeys(compact))
                # 学院标题行：除编号、人数、电话外只有学院名
                if len(inline) == 1 and len(re.sub(r"[\d\W]|招生|人数|计划|拟招收?|学院名称|电话|人", "", line)) <= len(next(iter(inline))) + 2:
                    heading = next(iter(inline))
                continue
            owner = whole or (next(iter(inline)) if len(inline) == 1 else None if inline else heading)
            orphans += not owner
            for index, code in codes:
                left = not inline or whole or index in placed or min(placed) < index or max(placed) > index and len(cells) == max(placed) + 1
                if not left or not owner or code[:4] not in disciplines or len(CODE.findall(cells[index])) > 3:
                    dropped += 1
                    continue
                name = major_name(cells, index, code)
                if not name:  # 邮政编码也是六位数字，如 100190，旁边没有专业名的一律不收
                    dropped += 1
                    continue
                how["title" if whole else "row" if inline else "heading"] += 1
                target = kept if whole or inline else under
                target[owner][code] = target[owner].get(code) or name
    except Exception as error:  # one unreadable file must not stop the others
        return catalog, {}, 0, {"error": str(error)[:80]}
    if under:
        if not orphans and len(under) >= MIN_HEADINGS * len(known):
            for college, majors in under.items():
                kept[college] = {**majors, **kept[college]}
        elif how["heading"] > how["row"]:
            # 多数行的学院无法确定，说明版式不可靠，整份放弃
            return catalog, {}, dropped + sum(map(len, [*under.values(), *kept.values()])), {}
        else:
            dropped += sum(map(len, under.values()))
    return catalog, {college: dict(majors) for college, majors in kept.items()}, dropped, dict(how)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sources", type=Path, required=True, help="JSON list of {slug, name, sources: [{title, url}]}")
    parser.add_argument("--cache", type=Path, required=True, help="downloaded files named by the SHA-1 of their URL")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    load = lambda path: json.loads(path.read_text(encoding="utf-8"))
    admissions = load(ROOT / "src/data/admissions-2027.json")["schools"]
    history = load(ROOT / "src/data/chsi-departments.json")["schools"]
    offered = load(ROOT / "src/data/chsi-disciplines.json")
    standard = {item["code"]: key(item["name"]) for group in offered["groups"] for item in group["disciplines"]}
    departments, names, jobs = {}, {}, []
    for school in load(args.sources):
        slug = school["slug"]
        names[slug] = school["name"]
        departments[slug] = {key(item["name"]): item for item in [
            *history.get(slug, {}).get("departments", []), *admissions.get(slug, {}).get("departments", [])]}
        for source in school["sources"]:
            path = args.cache / (sha1(source["url"].encode()).hexdigest()[:16] + ".bin")
            if path.exists() and OFFICIAL_HOST.search(urlsplit(source["url"]).hostname or "") and "2027" in source["title"] and not SKIP_TITLE.search(source["title"]):
                jobs.append((str(path), {**source, "slug": slug}, list(departments[slug]), set(offered["schools"].get(slug, []))))
    merged, methods, lost = defaultdict(dict), defaultdict(Counter), Counter()
    with ProcessPoolExecutor(6) as pool:
        for catalog, rows, dropped, how in pool.map(parse, jobs):
            slug = catalog["slug"]
            lost[slug] += dropped
            methods[slug].update({name: count for name, count in how.items() if isinstance(count, int)})
            for college, majors in rows.items():
                entry = merged[slug].setdefault(college, {"majors": {}, "source": {"title": catalog["title"], "url": catalog["url"]}})
                for code, name in majors.items():
                    entry["majors"][code] = standard.get(code[:4], name) if code.endswith("00") else name or entry["majors"].get(code, "")
    schools = {}
    for slug, colleges in sorted(merged.items(), key=lambda item: -sum(len(c["majors"]) for c in item[1].values())):
        count = sum(len(college["majors"]) for college in colleges.values())
        print(slug, names[slug], f"colleges {len(colleges)}/{len(departments[slug])} rows {count} dropped {lost[slug]}", dict(methods[slug]))
        if count >= MIN_ROWS:
            schools[slug] = [{
                **({"code": departments[slug][college]["code"]} if departments[slug][college].get("code") else {}),
                "name": departments[slug][college]["name"], "majors": sorted(entry["majors"].items()), "source": entry["source"],
            } for college, entry in colleges.items()]
    args.out.write_text(json.dumps({"year": 2027, "schools": schools}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"files {len(jobs)}, kept {len(schools)} schools, {sum(map(len, schools.values()))} colleges, "
          f"{sum(len(c['majors']) for s in schools.values() for c in s)} rows")


if __name__ == "__main__":
    main()
