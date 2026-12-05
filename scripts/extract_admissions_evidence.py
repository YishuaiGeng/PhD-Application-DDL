"""Extract dated passages from official notices into a review file."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
from subprocess import run
import unicodedata

from bs4 import BeautifulSoup

from probe_admissions import ROOT, WORK, page, university_domain

DATE = r"(?:(?:20[0-9]{2})[年./-])?[0-9]{1,2}[月./-][0-9]{1,2}(?:日|号)?(?:[上午下午中午晚间]*?[0-9]{1,2}(?::[0-9]{2}|时(?:[0-9]{1,2}分?)?))?"
DATED_RANGE = re.compile(rf"(?P<start>{DATE})(?:起)?(?:至|到|—+|–|－|~|～|-)+(?P<end>{DATE})")
DEADLINE = re.compile(rf"(?:(?:报名|网报|材料)[^。;；]{{0,12}}?(?:截止|截至)(?:时间)?[为：:]?(?P<end>{DATE})|(?P<before>{DATE})[前止])")
CONTEXT = re.compile(r"报名|网报|提交|材料|考核|复试|缴费|申请时间|填报时间")
INVALID = re.compile(r"账号|推荐资格|学位证|应届硕士|体检报告|外语成绩|有效期|回国人员|专利|出生|科研获奖")


def normalize(text):
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", text))


def paragraphs(file, url):
    body = file.read_bytes()
    if body.startswith(b"%PDF-"):
        result = run(["pdftotext", "-enc", "UTF-8", "-layout", str(file), "-"], capture_output=True, timeout=10)
        return result.stdout.decode("utf-8", errors="replace").splitlines()
    document = BeautifulSoup(body, "html.parser")
    article = document.select_one("#vsb_content, .v_news_content, .wp_articlecontent, .article-content, article") or document
    return [block.get_text() for block in article.select("p,td,li") if not block.select_one("p,td,li")]


def evidence(record):
    try:
        url, file = page(record["url"])
        if university_domain(url) != university_domain(record["url"]):
            return []
        blocks = [normalize(block) for block in paragraphs(file, url) if block.strip()]
    except (OSError, ValueError, TimeoutError):
        return []
    matches = []
    for index, block in enumerate(blocks):
        if not re.search(r"[0-9]月|[0-9]-[0-9]", block) or INVALID.search(block):
            continue
        previous = blocks[index - 1] if index else ""
        if not CONTEXT.search(block) and not (len(previous) <= 28 and CONTEXT.search(previous)):
            continue
        for sentence in re.split(r"[。；;]", block):
            spans = [*DATED_RANGE.finditer(sentence), *DEADLINE.finditer(sentence)]
            if spans:
                matches.append({"passage": (previous + " " if len(previous) <= 28 else "") + sentence,
                                "dates": [span.groupdict() for span in spans]})
        if len(matches) >= 12:
            break
    return matches


def main():
    dataset = json.loads((WORK / "official-results.json").read_text(encoding="utf-8"))
    current = json.loads((ROOT / "src/data/admissions-2027.json").read_text(encoding="utf-8"))["schools"]
    work = []
    for slug, item in dataset.items():
        selected = []
        if slug in current:
            selected.extend(department["source"] for department in current[slug]["departments"] if department.get("source"))
        titles = [notice for notice in item["notices"] if re.search(r"招生章程|招生简章|报考说明|报名通知|招生工作通知|报名公告", notice["title"])]
        selected.extend(titles[:5])
        unique = {record["url"]: record for record in selected}
        work.extend((slug, record) for record in unique.values())
    output = WORK / "date-evidence.jsonl"
    with ThreadPoolExecutor(max_workers=9) as pool, output.open("w", encoding="utf-8") as handle:
        for slug, record, matches in pool.map(lambda item: (*item, evidence(item[1])), work):
            if matches:
                handle.write(json.dumps({"slug": slug, **record, "matches": matches}, ensure_ascii=False) + "\n")
                handle.flush()


if __name__ == "__main__":
    main()
