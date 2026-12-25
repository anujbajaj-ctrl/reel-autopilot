"""Build YouTube Shorts metadata (title, description, tags, publish time) for every autopilot reel.

Writes youtube/shorts.json. Titles keep the open loop (never give away the fix), carry the search
keywords people type (ChatGPT, AI, prompt, the work problem) and end with #shorts.
"""
import json
import re
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "output"

# Order = order they reach Instagram. One Short a day at 18:00 IST from START.
START = datetime(2026, 12, 26, 18, 0)

SHORTS = [
    ("ai-ko-5-sawaal", "AI bekaar answer deta hai? Prompt ke end mein ye 1 line jodo | ChatGPT Prompt Tip #shorts",
     ["chatgpt prompt tips", "better ai answers", "prompt engineering hindi"], "#chatgpt #aiprompts"),
    ("ai-ko-ek-example", "AI ka answer boring lagta hai? Ye 1 trick tone hi badal degi | ChatGPT Hindi #shorts",
     ["chatgpt writing tips", "few shot prompting", "ai writing hindi"], "#chatgpt #promptengineering"),
    ("ai-idea-todwao", "AI har idea ko \"amazing\" kyun bolta hai? Ye line sach bulwati hai | Startup Idea #shorts",
     ["startup idea validation", "chatgpt honest feedback", "ai for founders"], "#startup #chatgpt"),
    ("pdf-sawaal-poochho", "Lambi PDF ki summary yaad nahi rehti? Summary mat maango, ye karo | AI PDF Tip #shorts",
     ["chatgpt pdf summary", "ai pdf reader", "notebooklm hindi"], "#aitools #productivity"),
    ("report-verify-karo", "AI se report likhwate ho? Bhejne se pehle ye check zaroor karo | AI at Work #shorts",
     ["ai report writing", "ai hallucination", "fact check ai"], "#reportwriting #corporatelife"),
    ("scope-creep-reply", "Client bolta hai \"bas ek chhota sa kaam\"? Free kaam band karne ka tareeka #shorts",
     ["scope creep", "freelancer client tips", "client email reply"], "#freelancing #clientmanagement"),
    ("feedback-sbi", "Feedback diya aur team chup ho gayi? Galti shayad format mein hai | Manager Tip #shorts",
     ["sbi feedback model", "how to give feedback", "manager tips hindi"], "#leadership #management"),
    ("bad-news-bluf", "Boss ko bad news kaise dein? Bahane nahi, ye format use karo | Work Email Tip #shorts",
     ["bluf email", "bad news email to boss", "professional email writing"], "#emailtips #corporatelife"),
    ("freelance-pricing", "Client ne poocha \"kitna lagega?\" Ek price mat bolo, ye karo | Freelance Pricing #shorts",
     ["freelance pricing", "pricing packages", "how to quote clients"], "#freelancing #pricing"),
    ("scam-email-check", "Ek link click aur account khaali! Scam email pakadne ka tareeka | Cyber Safety #shorts",
     ["scam email check", "phishing email", "online fraud india"], "#cybersecurity #scamalert"),
    ("meeting-decision-table", "Meeting khatam, par decide kya hua? Notes ko action plan banao AI se #shorts",
     ["meeting notes ai", "meeting action items", "chatgpt for meetings"], "#productivity #meetings"),
    ("data-mask-karo", "Client ka data ChatGPT mein paste kiya? Pehle ye zaroor karo | AI Data Privacy #shorts",
     ["chatgpt data privacy", "ai confidential data", "safe ai use at work"], "#dataprivacy #chatgpt"),
    ("pre-mortem-plan", "Perfect plan bhi fail kyun hota hai? Launch se pehle ye AI test karo | Pre-mortem #shorts",
     ["pre mortem", "project risk planning", "business plan risks"], "#businessstrategy #planning"),
    ("salary-practice-hr", "Salary negotiation mein chup ho jaate ho? AI se pehle practice karo | Salary Tips #shorts",
     ["salary negotiation", "counter offer hr", "salary negotiation hindi"], "#salarynegotiation #careergrowth"),
    ("angry-client-reply", "Client gusse mein hai? Pehli line excuse mat likho | Client Reply Tip #shorts",
     ["angry client reply", "customer complaint email", "client handling"], "#customerservice #clientmanagement"),
    ("contract-risky-clauses", "Offer letter bina padhe sign kiya? Ek clause phansa sakta hai | Contract Check #shorts",
     ["offer letter check", "contract risky clauses", "notice period bond"], "#offerletter #careertips"),
    ("resume-jd-gap", "Apply karte ho par call nahi aata? Resume mein ye missing hai | Resume Tip #shorts",
     ["resume tips", "resume jd match", "ats resume hindi"], "#resumetips #jobsearch"),
    ("cold-email-reader", "Cold email ka reply nahi aata? Reader kahan padhna band karta hai | Cold Email #shorts",
     ["cold email tips", "sales email", "cold outreach"], "#coldemail #sales"),
    ("job-offer-score", "Do job offers, dimaag confused? Sirf salary se faisla mat karo | Career Tip #shorts",
     ["job offer comparison", "which job offer to choose", "career decision"], "#careeradvice #jobs"),
    ("boss-objections-prep", "Boss ke tough sawaal pe blank ho jaate ho? Meeting se pehle ye karo #shorts",
     ["presentation preparation", "handle objections", "proposal to boss"], "#careergrowth #presentation"),
    ("excel-formula-explain", "Excel formula copy kiya par samjha nahi? Ek galti, poori sheet galat | Excel AI #shorts",
     ["excel formula explained", "chatgpt excel", "excel tips hindi"], "#excel #exceltips"),
]

BASE_TAGS = ["ai tips hindi", "chatgpt hindi", "ai for work", "chatgpt", "claude ai", "gemini", "ai prompts"]


def body(slug):
    """Caption body without the Instagram footer (follow line, voice line, hashtags)."""
    text = (OUT / f"{slug}.caption.txt").read_text(encoding="utf-8")
    keep = []
    for line in text.splitlines():
        if line.startswith(("Follow @", "Voice:", "#")):
            continue
        keep.append(line)
    return re.sub(r"\n{3,}", "\n\n", "\n".join(keep)).strip()


def main():
    rows = []
    for i, (slug, title, tags, hashtags) in enumerate(SHORTS):
        assert len(title) <= 100, (slug, len(title))
        assert "<" not in title and ">" not in title
        desc = (
            f"{body(slug)}\n\n"
            "Subscribe for AI workflows that solve real work problems, in Hindi.\n"
            "Instagram: @anuj_bajaj17\n\n"
            "Voice: ElevenLabs (AI)\n\n"
            f"#shorts {hashtags} #aiatwork"
        )
        all_tags = tags + BASE_TAGS
        assert len(",".join(all_tags)) < 450
        rows.append({
            "slug": slug,
            # Browser uploads take at most ~10 MB: bigger reels get a re-encoded copy in youtube/upload/.
            "file": str(next(p for p in (ROOT / "youtube" / "upload" / f"{slug}.mp4", OUT / f"{slug}.mp4") if p.exists())),
            "title": title,
            "description": desc,
            "tags": all_tags,
            "publish": (START + timedelta(days=i)).strftime("%Y-%m-%dT%H:%M"),
        })
    path = Path(__file__).with_name("shorts.json")
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")
    for r in rows:
        print(r["publish"], len(r["title"]), r["title"])


if __name__ == "__main__":
    main()
