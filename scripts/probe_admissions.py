"""Follow official graduate-admissions links and record current-cycle notice candidates."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from http.client import HTTPException
import json
from pathlib import Path
import re
import tempfile
from urllib.parse import urldefrag, urljoin, urlsplit
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup

from find_admissions_sources import ALTERNATE_DOMAINS, university_domain

ROOT = Path(__file__).resolve().parents[1]
WORK = Path(tempfile.gettempdir()) / "phd-admissions-research"
START_PAGES = {
    "cn-31": ["https://admission.pku.edu.cn/zsxx/bszs/index.htm"],
    "cn-140": ["https://yz.tsinghua.edu.cn/info/1024/3297.htm",
               "https://yz.tsinghua.edu.cn/info/1010/3243.htm",
               "https://yz.tsinghua.edu.cn/"],
}


def text(element):
    return " ".join(element.get_text().split())


def page(url):
    key = sha256(url.encode()).hexdigest()
    destination = WORK / "pages" / f"{key}.html"
    redirect = destination.with_suffix(".url")
    if destination.exists() and redirect.exists():
        return redirect.read_text(encoding="utf-8"), destination
    request = Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "text/html,application/pdf"})
    with urlopen(request, timeout=7) as response:
        body = response.read(12_000_001)
        canonical = response.url
    if len(body) > 12_000_000:
        raise ValueError("Document exceeds cache limit")
    destination.write_bytes(body)
    redirect.write_text(canonical, encoding="utf-8")
    return canonical, destination


def notice(title, year):
    return (str(year) in title and "博士" in title
            and re.search(r"简章|章程|报名|申请|招生说明|招生通知|招生公告|招生工作|招生实施|招生细则|招生办法|招生目录|专业目录|报考须知|招生安排|招生方案", title))


def crawl(school, search, year, limit):
    slug = school["slug"]
    official = school.get("officialUrl")
    current = WORK / "official" / f"{year}-{slug}.json"
    if current.exists():
        return json.loads(current.read_text(encoding="utf-8"))
    domains = ALTERNATE_DOMAINS.get(slug, set()) | {university_domain(official or "")}
    queue = {url: (105, "") for url in START_PAGES.get(slug, [])}
    if official:
        queue[official] = (35, "学校官网")
    for result in search.get("results", []):
        if result["schoolDomain"]:
            title = result["title"]
            priority = 95 if notice(title, year) else 85 if re.search("研究生招生|研究生院|研究生处|研招", title) else 0
            if priority:
                queue[result["url"]] = (priority, title)
    visited = {}
    found = {}
    while queue and len(visited) < limit:
        url = max(queue, key=lambda key: queue[key][0])
        _, hint = queue.pop(url)
        if url in visited:
            continue
        visited[url] = ""
        try:
            canonical, path = page(url)
            if university_domain(canonical) not in domains:
                continue
            body = path.read_bytes()
        except (OSError, HTTPException, ValueError) as error:
            visited[url] = str(error)
            continue
        if body.startswith(b"%PDF-"):
            if notice(hint, year):
                found[canonical] = {"title": hint, "url": canonical, "cache": path.name, "format": "pdf"}
            continue
        if not re.search(br"<(?:!doctype html|html|head|body)", body[:8192], re.I):
            continue
        soup = BeautifulSoup(body, "html.parser")
        heading = soup.find("h1") or soup.find("title")
        if heading:
            title = text(heading)
            if notice(title, year):
                found[canonical] = {"title": title, "url": canonical, "cache": path.name, "format": "html"}
        for anchor in soup.select("a[href]"):
            href = anchor["href"].strip()
            title = anchor.get("title") or text(anchor)
            try:
                link = urldefrag(urljoin(canonical, href))[0]
                link_domain = university_domain(link)
            except ValueError:
                continue
            if urlsplit(link).scheme not in {"http", "https"} or link_domain not in domains:
                continue
            if not title or link in visited or len(link) > 500 or re.search(r"[\s<>]", link):
                continue
            if notice(title, year):
                found.setdefault(link, {"title": title, "url": link, "index": canonical})
                priority = 70
            elif re.fullmatch(r"(博士|博士生|博士研究生)(招生|招生信息|招生工作|招生简章)?", title):
                priority = 99
            elif re.search(r"博士招生|博士研究生招生|博招|报考博士", title) and "20" not in title and len(title) <= 16:
                priority = 96
            elif re.search(r"研究生招生网|招生办公室|研究生院|研究生处|招生信息|研究生招生", title) and len(title) <= 15:
                priority = 86
            else:
                continue
            if priority > queue.get(link, (0, ""))[0]:
                queue[link] = (priority, title)
    result = {"name": school["name"], "visited": visited, "notices": list(found.values())}
    current.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--workers", type=int, default=8)
    parser.add_argument("--limit", type=int, default=12)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    for directory in ("official", "pages"):
        (WORK / directory).mkdir(parents=True, exist_ok=True)
    searches = json.loads((WORK / "search-results.json").read_text(encoding="utf-8"))
    schools = json.loads((ROOT / "src/data/university-catalog.json").read_text(encoding="utf-8"))
    results = {}
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        records = pool.map(lambda school: crawl(school, searches.get(school["slug"], {}), args.year, args.limit), schools)
        for index, (school, record) in enumerate(zip(schools, records), 1):
            results[school["slug"]] = record
            if index % 25 == 0 or index == len(schools):
                print(f"Official websites checked: {index}/{len(schools)}", flush=True)
    args.out.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
