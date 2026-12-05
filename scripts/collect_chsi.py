"""Collect published doctoral admissions departments from the CHSI directory."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import tempfile
import time
import unicodedata
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CHSI = "https://yz.chsi.com.cn/bsmlcx/cx/"
CACHE = Path(tempfile.gettempdir()) / "phd-admissions-research" / "chsi"
ALIASES = {
    "华北电力大学（北京）": "华北电力大学",
    "中国人民解放军空军军医大学": "空军军医大学",
    "中国人民解放军国防科技大学": "国防科技大学",
    "中国人民解放军陆军军医大学": "陆军军医大学",
    "中国人民解放军战略支援部队信息工程大学": "信息工程大学",
}


def fetch(url):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "text/html"})
    for attempt in range(3):
        try:
            time.sleep(0.25 * (attempt + 1))
            with urlopen(request, timeout=15) as response:
                return response.read().decode("utf-8-sig")
        except (OSError, UnicodeError):
            if attempt == 2:
                raise


def read_cache(name, loader):
    path = CACHE / f"{name}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    result = loader()
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
    temp.replace(path)
    return result


def js_json(page, name):
    match = re.search(rf"\b{re.escape(name)}:\s*", page)
    if not match:
        raise ValueError(f"CHSI field missing: {name}")
    return json.JSONDecoder().raw_decode(page[match.end():])[0]


def norm(name):
    return "".join(unicodedata.normalize("NFKC", name).split())


def school_catalog(code):
    url = CHSI + "zymlIndex?" + urlencode({"dwdm": code})
    page = fetch(url)
    if js_json(page, "dwdm") != code:
        raise ValueError(f"CHSI returned a different unit for {code}")
    departments = [
        {"code": entry["dm"], "name": entry["mc"].strip()}
        for entry in js_json(page, "yxsList")
    ]
    if len({entry["code"] for entry in departments}) != len(departments):
        raise ValueError(f"Duplicate department code for {code}")
    return {
        "year": int(js_json(page, "curYear")),
        "url": url,
        "code": code,
        "name": js_json(page, "dwmc"),
        "departments": departments,
    }


def collect_school(school, year):
    names = list(dict.fromkeys([school["name"], ALIASES.get(school["name"], school["name"])]))
    acceptable = {norm(name) for name in names}
    checked_codes = set()

    def inspect(code):
        if code in checked_codes:
            return None
        checked_codes.add(code)
        try:
            record = read_cache(f"catalog-{year}-{code}", lambda: school_catalog(code))
        except (OSError, ValueError):
            return None
        if record["year"] == year and norm(record["name"]) in acceptable and record["departments"]:
            return record
        return None

    code = (school.get("collegeCode") or "")[-5:]
    if re.fullmatch(r"\d{5}", code) and (record := inspect(code)):
        return record
    for name in names:
        for mode in ("1", "2"):
            query = urlencode(dict(dwmc=name, zymc="", dsxm="", xxfs=mode, yjfxmc=""))
            url = CHSI + "dwIndex?" + query
            try:
                page = fetch(url)
                matches = js_json(page, "pageList")["list"] or []
            except (OSError, ValueError, TypeError):
                continue
            for item in matches:
                if norm(item["dwmc"]) in acceptable and (record := inspect(item["dwdm"])):
                    return record
    return {"error": "no nonempty CHSI catalog verified by name"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    schools = json.loads((ROOT / "src/data/university-catalog.json").read_text(encoding="utf-8"))
    year = int(js_json(fetch("https://yz.chsi.com.cn/bsmlcx/"), "curYear"))
    entries = {}
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        records = pool.map(lambda school: collect_school(school, year), schools)
        for index, (school, record) in enumerate(zip(schools, records), 1):
            entries[school["slug"]] = record
            if index % 25 == 0 or index == len(schools):
                print(f"CHSI checked {index}/{len(schools)} catalogs", flush=True)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    temp = args.out.with_suffix(".tmp")
    temp.write_text(json.dumps({"year": year, "schools": entries}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(args.out)


if __name__ == "__main__":
    main()
