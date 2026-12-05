"""Collect source excerpts for verifying registration windows and departmental notices."""
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPException
import json
from pathlib import Path
import re
from subprocess import TimeoutExpired, run
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from extract_admissions_evidence import normalize
from probe_admissions import ROOT, WORK, page, university_domain

SCHEDULE = re.compile(r"报名|网报|报考|缴费|材料|考核|审核|日程|截止")
DATE = re.compile(r"(?:20\d\d[年./-])?[01]?\d[月./-][0-3]?\d(?:日|号)?")
LABELS = re.compile(
    r"网上报名(?:及(?:支付|缴费))?时间|(?:网报|报名|报名系统(?:开放)?|注册报名|在线申请|申请|报名及缴费)"
    r"(?:时间|日期|起止|截止|安排)|(?:时间|日期)[:为](?:20\d\d年)?[01]?\d月"
    r"|(?:报名|申报|报考|缴费|材料|考核)[^。！；;]{0,32}(?:截止|截至|开放|开始|结束)"
)
DOC = re.compile(r"章程|简章|报考|报名|工作通知|实施方案|专业目录|实施细则|时间安排")
SKIP = re.compile(r"硕士研究生招生简章|在读在职博士.*外语|外语统一考试|宣传周|宣讲会|录取名单|复试名单")
ATTACHMENT = re.compile(r"简章|章程|报名|网上报考|时间安排|专业目录|招生目录|实施细则|附件")
APP_CYCLE = re.compile(r"2027.{0,100}(?:博士|攻读博士)|博士.{0,70}2027")
VSB_PDF = re.compile(r"""showVsbpdfIframe\(\s*['"](/__local/[^'"\s]+\.pdf)['"]""", re.I)


def inspect_source(record, follow=True):
    url = record["url"]
    canonical, document = page(url)
    if university_domain(url) != university_domain(canonical):
        return []
    raw = document.read_bytes()
    child_docs = []
    if raw.startswith(b"%PDF-"):
        extraction = run(["pdftotext", "-enc", "UTF-8", "-layout", str(document), "-"],
                         capture_output=True, timeout=12)
        body = extraction.stdout.decode("utf-8", errors="replace")
        title = record["title"]
        fmt = "pdf"
    else:
        doc = BeautifulSoup(raw, "html.parser")
        title = doc.title.get_text(" ", strip=True) if doc.title else record["title"]
        section = doc.select_one("#vsb_content, .v_news_content, .wp_articlecontent, .article-content, article") or doc
        body = section.get_text()
        fmt = "html"
        if follow:
            for script in doc.find_all("script", string=VSB_PDF):
                for path in VSB_PDF.findall(script.string):
                    child_docs.append({"title": record["title"], "url": urljoin(canonical, path)})
            for player in section.select("[pdfsrc]"):
                href = urljoin(canonical, player["pdfsrc"].strip())
                if university_domain(href) == university_domain(canonical):
                    child_docs.append({"title": record["title"], "url": href})
            for a in section.select("a[href]"):
                label = a.get_text(" ", strip=True)
                try:
                    href = urljoin(canonical, a["href"].strip())
                    same_domain = university_domain(href) == university_domain(canonical)
                except ValueError:
                    continue
                if same_domain and ATTACHMENT.search(label) and (".pdf" in href.lower() or "DownloadAttachUrl" in href):
                    child_docs.append({"title": label, "url": href})
    flat = normalize(body)
    passages = []
    for match in LABELS.finditer(flat):
        span = flat[max(0, match.start() - 26):match.end() + 155]
        if DATE.search(span) and SCHEDULE.search(span) and span not in passages:
            passages.append(span)
    for match in re.finditer(r"(?:20(?:26|27)年)[01]?\d月[0-3]?\d日", flat):
        span = flat[max(0, match.start() - 45):match.end() + 68]
        if SCHEDULE.search(span) and not any(span in excerpt for excerpt in passages):
            passages.append(span)
    if not APP_CYCLE.search(normalize(record["title"]) + flat[:4000]):
        return []
    links = {}
    for child in child_docs:
        if child["url"] not in {url, canonical}:
            links.setdefault(child["url"], child)
    return [{
        "title": title, "listedTitle": record["title"], "url": canonical, "format": fmt,
        "contentHead": flat[:280], "passages": passages[:26],
    }, *list(links.values())[:4]]


def school_sources(slug, candidates, existing):
    sources = []
    if existing.get("notice"):
        sources.append(existing["notice"])
    departments = existing.get("departments", [])
    sources.extend(department["source"] for department in departments
                   if department.get("source") and not department["windows"])
    filtered = [r for r in candidates if 5 < len(r["title"]) < 135 and DOC.search(r["title"]) and not SKIP.search(r["title"])]
    filtered.sort(key=lambda r: (
        not bool(re.search(r"网上报名|招生报名|报考须知", r["title"])),
        not bool(re.search(r"招生简章|招生章程", r["title"])),
        not (r["url"].startswith("https:")),
    ))
    sources.extend(filtered[:6])
    results = []
    seen = set()
    for s in sources:
        if s["url"] in seen:
            continue
        seen.add(s["url"])
        try:
            result = inspect_source(s)
        except (OSError, HTTPException, TimeoutExpired, ValueError):
            continue
        if not result:
            continue
        results.append(result[0])
        for child in result[1:]:
            if child["url"] in seen:
                continue
            seen.add(child["url"])
            try:
                results.extend(inspect_source(child, follow=False))
            except (OSError, HTTPException, TimeoutExpired, ValueError):
                continue
    return slug, results


def main():
    probes = json.loads((WORK / "official-results.json").read_text(encoding="utf-8"))
    current = json.loads((ROOT / "src/data/admissions-2027.json").read_text(encoding="utf-8"))["schools"]
    queue = [(slug, item["notices"], current.get(slug, {})) for slug, item in probes.items() if item["notices"] or slug in current]
    with ThreadPoolExecutor(max_workers=8) as pool, (WORK / "notice-review.jsonl").open("w", encoding="utf-8") as output:
        for index, (slug, records) in enumerate(pool.map(lambda args: school_sources(*args), queue), 1):
            output.write(json.dumps({"slug": slug, "records": records}, ensure_ascii=False) + "\n")
            output.flush()
            if index % 20 == 0 or index == len(queue):
                print(f"Reviewed source documents for {index}/{len(queue)} schools", flush=True)


if __name__ == "__main__":
    main()
