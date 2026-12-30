"""List official doctoral notices published since a date, starting from the sources already on file.

Re-run with the same --out to continue; hosts that could not be read are tried again.
"""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from http.client import HTTPException
import json
from pathlib import Path
import re
import socket
import threading
import time
from urllib.error import URLError
from urllib.parse import urldefrag, urljoin, urlsplit
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup

from find_admissions_sources import university_domain

ROOT = Path(__file__).resolve().parents[1]
LISTING = re.compile(r"博士.{0,4}招生|招生信息|招生工作|招生通知|招生公告|招生动态|招生简章|通知公告|研究生招生|研究生教育|研究生培养|^博士(生|研究生)?$|^公告$|^通知$")
TOPIC = re.compile(r"博士|博招|直博|硕博|攻博|申请.{0,2}考核")
ACTION = re.compile(r"招生|报名|网报|申请|考核|复试|材料|缴费|简章|章程|目录|细则|方案|延期|延长|调整|批次|初审|面试|笔试")
SKIP = re.compile(r"博士后|答辩|学位论文|拟录取|开题|中期|毕业|招聘|奖学金|优秀博士|导师.{0,4}(遴选|认定)|讲座|论坛|2026年.{0,12}(拟录|录取)")
FULL_DATE = re.compile(r"(20\d\d)\s*[-./年]\s*(\d{1,2})\s*[-./月]\s*(\d{1,2})")
PATH_DATE = re.compile(r"/(20\d\d)/(\d{2})(\d{2})/")
MAX_BYTES = 6_000_000
REQUESTS_PER_SECOND = 1.5
MAX_TIMEOUTS = 8
pace = threading.Lock()
timeouts = 0


def iso(match):
    year, month, day = map(int, match.groups())
    return f"{year}-{month:02}-{day:02}" if 1 <= month <= 12 and 1 <= day <= 31 else None


def published(anchor, url):
    if match := PATH_DATE.search(url):
        return iso(match)
    node = anchor
    for _ in range(3):
        node = node.parent
        if node is None:
            break
        text = " ".join(node.get_text(" ").split())
        if len(text) > 260:
            break
        if match := FULL_DATE.search(text):
            return iso(match)
    return None


def ipv4_only():
    """Many school sites publish IPv6 addresses; without IPv6 here, that error hides the real one."""
    resolve = socket.getaddrinfo
    socket.getaddrinfo = lambda host, port, family=0, *rest, **options: resolve(host, port, socket.AF_INET, *rest, **options)


def fetch(url):
    # Opening connections faster than this makes the local network drop them.
    global timeouts
    with pace:
        if timeouts >= MAX_TIMEOUTS:
            print("Many timeouts in a row; pausing for 90 seconds", flush=True)
            time.sleep(90)
            timeouts = 0
        time.sleep(1 / REQUESTS_PER_SECOND)
    try:
        result = read(url)
    except TimeoutError:
        timeouts += 1
        raise
    except URLError as error:
        timeouts = timeouts + 1 if isinstance(error.reason, TimeoutError) else 0
        raise
    timeouts = 0
    return result


def read(url):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "text/html"})
    with urlopen(request, timeout=9) as response:
        if "html" not in response.headers.get("Content-Type", "html"):
            return response.url, None
        return response.url, response.read(MAX_BYTES)


def scan_host(host, sources, since, year, known, pages_per_host, deadline):
    """Read a few source pages, then the listing pages they link to."""
    if time.monotonic() > deadline:
        return None
    queue = [(50, url) for url in sources[:3]]
    queue.append((40, f"{urlsplit(sources[0]).scheme}://{host}/"))
    visited, errors, found = set(), [], {}
    domain = university_domain(sources[0])
    while queue and len(visited) < pages_per_host:
        queue.sort(key=lambda entry: entry[0])
        _, url = queue.pop()
        if url in visited:
            continue
        visited.add(url)
        try:
            canonical, body = fetch(url)
        except (OSError, HTTPException, ValueError) as error:
            errors.append(f"{url} {error}"[:200])
            continue
        if not body:
            continue
        soup = BeautifulSoup(body, "lxml")
        for anchor in soup.select("a[href]"):
            title = " ".join((anchor.get("title") or anchor.get_text(" ")).split())
            if not 2 <= len(title) <= 160:
                continue
            try:
                link = urldefrag(urljoin(canonical, anchor["href"].strip()))[0]
                parts = urlsplit(link)
                same_domain = university_domain(link) == domain
            except ValueError:
                continue
            if parts.scheme not in {"http", "https"} or not same_domain:
                continue
            if len(title) <= 14 and parts.hostname == urlsplit(canonical).hostname and LISTING.search(title):
                queue.append((70 if "博士" in title else 60, link))
            elif TOPIC.search(title) and ACTION.search(title) and not SKIP.search(title) and link not in known:
                day = published(anchor, link)
                if day and day >= since or not day and str(year) in title:
                    found[link] = {"title": title, "url": link, "publishedAt": day, "index": canonical}
    return {"host": host, "visited": len(visited), "errors": errors, "notices": list(found.values())}


def collect_sources(admissions, audit):
    """Group every known official page by host, newest first, and keep which schools use it."""
    pages, schools, known = defaultdict(dict), defaultdict(set), set()

    def add(slug, source):
        url = (source or {}).get("url") if isinstance(source, dict) else source
        if not url or urlsplit(url).scheme not in {"http", "https"} or "chsi.com.cn" in url:
            return
        known.add(url)
        host = urlsplit(url).netloc
        schools[host].add(slug)
        day = source.get("publishedAt") if isinstance(source, dict) else None
        pages[host][url] = max(day or "", pages[host].get(url, ""))

    for slug, record in admissions.items():
        add(slug, record.get("notice"))
        for department in [record, *record["departments"]]:
            add(slug, department.get("source"))
            for window in department["windows"]:
                add(slug, window["source"])
    for check in audit["checks"]:
        for source in [*check.get("candidateSourceUrls", []), *check.get("followUp", {}).get("sources", [])]:
            add(check["slug"], source)
        add(check["slug"], check.get("schoolAdmissionsIndex"))
    ordered = {host: sorted(urls, key=lambda url: (".pdf" not in url, urls[url]), reverse=True) for host, urls in pages.items()}
    return ordered, schools, known


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--since", required=True, help="YYYY-MM-DD")
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--minutes", type=float, default=30, help="stop starting new sites after this long")
    parser.add_argument("--pages", type=int, default=6)
    parser.add_argument("--match", default="", help="only sites whose host matches this pattern")
    args = parser.parse_args()
    ipv4_only()
    admissions = json.loads((ROOT / f"src/data/admissions-{args.year}.json").read_text(encoding="utf-8"))["schools"]
    audit = json.loads((ROOT / f"docs/admissions-{args.year}-audit.json").read_text(encoding="utf-8"))
    ordered, schools, known = collect_sources(admissions, audit)
    done = set()
    if args.out.exists():
        records = [json.loads(line) for line in args.out.read_text(encoding="utf-8").splitlines()]
        done = {record["host"] for record in records if len(record["errors"]) < record["visited"]}
    hosts = [host for host in sorted(ordered) if host not in done and re.search(args.match, host)]
    args.out.parent.mkdir(parents=True, exist_ok=True)
    deadline, checked = time.monotonic() + args.minutes * 60, 0
    with ThreadPoolExecutor(args.workers) as pool, args.out.open("a", encoding="utf-8") as output:
        jobs = [pool.submit(scan_host, host, ordered[host], args.since, args.year, known, args.pages, deadline) for host in hosts]
        for job in as_completed(jobs):
            result = job.result()
            if result is None:
                continue
            checked += 1
            result["schools"] = sorted(schools[result["host"]])
            output.write(json.dumps(result, ensure_ascii=False) + "\n")
            output.flush()
    print(f"{checked} of {len(hosts)} remaining hosts checked, {len(done)} already done", flush=True)


if __name__ == "__main__":
    main()
