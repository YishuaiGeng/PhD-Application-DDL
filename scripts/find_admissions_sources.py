"""Find school-published doctoral admissions pages for manual source verification."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import tempfile
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(tempfile.gettempdir()) / "phd-admissions-research" / "search"
ALTERNATE_DOMAINS = {
    "cn-31": {"pkusz.edu.cn"},
    "cn-75": {"shsmu.edu.cn"},
    "cn-1217": {"bjmu.edu.cn"},
}


def university_domain(url):
    host = urlsplit(url).hostname or ""
    suffix = next((suffix for suffix in (".edu.cn", ".ac.cn", ".org.cn", ".com.cn") if host.endswith(suffix)), None)
    if suffix:
        return host[:-len(suffix)].split(".")[-1] + suffix
    return ".".join(host.split(".")[-2:])


def search(school, year):
    path = CACHE / f"{year}-{school['slug']}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    name = school["name"]
    domain = university_domain(school.get("officialUrl") or "")
    expected = ALTERNATE_DOMAINS.get(school["slug"], set()) | {domain}
    query = f"{name} {year}年 博士研究生 招生简章 报名时间"
    request = Request(
        "https://www.bing.com/search?" + urlencode({"q": query, "format": "rss", "mkt": "zh-CN"}),
        headers={"User-Agent": "Mozilla/5.0", "Accept": "application/rss+xml"},
    )
    try:
        with urlopen(request, timeout=15) as response:
            root = ET.fromstring(response.read())
    except (OSError, ET.ParseError) as error:
        return {"name": name, "error": str(error), "results": []}
    results = []
    for item in root.findall("./channel/item"):
        title = item.findtext("title") or ""
        link = item.findtext("link") or ""
        if urlsplit(link).scheme not in {"https", "http"}:
            continue
        results.append({
            "title": title, "url": link, "description": item.findtext("description") or "",
            "schoolDomain": university_domain(link) in expected,
        })
    record = {"name": name, "query": query, "results": results}
    if results:
        path.write_text(json.dumps(record, ensure_ascii=False), encoding="utf-8")
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--workers", type=int, default=5)
    args = parser.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    schools = json.loads((ROOT / "src/data/university-catalog.json").read_text(encoding="utf-8"))
    searches = {}
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        records = pool.map(lambda school: search(school, args.year), schools)
        for index, (school, record) in enumerate(zip(schools, records), 1):
            searches[school["slug"]] = record
            if index % 25 == 0 or index == len(schools):
                print(f"Searches completed: {index}/{len(schools)}", flush=True)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    temp = args.out.with_suffix(".tmp")
    temp.write_text(json.dumps(searches, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(args.out)


if __name__ == "__main__":
    main()
