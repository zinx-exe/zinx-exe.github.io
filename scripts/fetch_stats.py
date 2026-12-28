"""Fetch public stats into data/stats.json. A failed source keeps its last good data."""
import json
import os
import time
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "stats.json"


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def day(ts):
    return datetime.fromtimestamp(int(ts), timezone.utc).date().isoformat()


def call(method, url, **kw):
    r = requests.request(method, url, timeout=30, **kw)
    if not r.ok:  # never print the URL: it can carry a token
        raise RuntimeError(f"HTTP {r.status_code}")
    return r.json()


def github(user):
    auth = {"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}"}
    info = call("GET", f"https://api.github.com/users/{user}", headers=auth)
    query = """query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{
      totalContributions weeks{contributionDays{date contributionCount}}}}}}"""
    res = call("POST", "https://api.github.com/graphql", headers=auth,
               json={"query": query, "variables": {"u": user}})
    if res.get("errors"):
        raise RuntimeError(res["errors"][0]["message"])
    cal = res["data"]["user"]["contributionsCollection"]["contributionCalendar"]
    return {"avatar": info["avatar_url"], "repos": info["public_repos"],
            "followers": info["followers"], "following": info["following"],
            "total": cal["totalContributions"],
            "calendar": {d["date"]: d["contributionCount"]
                         for w in cal["weeks"] for d in w["contributionDays"] if d["contributionCount"]}}


def cf_call(method, **params):
    time.sleep(2.1)  # Codeforces allows about one request per two seconds
    res = call("GET", f"https://codeforces.com/api/{method}", params=params)
    if res["status"] != "OK":
        raise RuntimeError(res.get("comment", "Codeforces error"))
    return res["result"]


def codeforces(user):
    info = cf_call("user.info", handles=user)[0]
    rating = cf_call("user.rating", handle=user)
    subs = cf_call("user.status", handle=user)
    solved = {(s["problem"].get("contestId"), s["problem"]["name"]) for s in subs if s.get("verdict") == "OK"}
    return {"handle": info["handle"], **{k: info.get(k) for k in ("rating", "maxRating", "rank", "maxRank")},
            "solved": len(solved),
            "calendar": Counter(day(s["creationTimeSeconds"]) for s in subs),
            "history": [{"time": c["ratingUpdateTimeSeconds"], "rating": c["newRating"],
                         "change": c["newRating"] - c["oldRating"], "contest": c["contestName"]} for c in rating]}


def leetcode(user):
    """Unofficial endpoint: LeetCode may change or block it at any time."""
    query = """query($u:String!){
      allQuestionsCount{difficulty count}
      matchedUser(username:$u){profile{ranking}
        submitStatsGlobal{acSubmissionNum{difficulty count} totalSubmissionNum{difficulty submissions}}
        userCalendar{submissionCalendar}}
      userContestRanking(username:$u){rating}}"""
    d = call("POST", "https://leetcode.com/graphql",
             json={"query": query, "variables": {"u": user}},
             headers={"Referer": "https://leetcode.com"})["data"]
    m = d["matchedUser"]
    s = m["submitStatsGlobal"]
    contest = d.get("userContestRanking")
    return {"solved": {x["difficulty"]: x["count"] for x in s["acSubmissionNum"]},
            "available": {x["difficulty"]: x["count"] for x in d["allQuestionsCount"]},
            "submissions": next(x["submissions"] for x in s["totalSubmissionNum"] if x["difficulty"] == "All"),
            "ranking": m["profile"]["ranking"],
            "contestRating": round(contest["rating"]) if contest else None,
            "calendar": {day(k): v for k, v in json.loads(m["userCalendar"]["submissionCalendar"]).items()}}


def instagram(_user):
    """Official API; needs a Business or Creator account and IG_ACCESS_TOKEN."""
    r = call("GET", "https://graph.instagram.com/v26.0/me", params={
        "fields": "name,biography,followers_count,follows_count,media_count",
        "access_token": os.environ["IG_ACCESS_TOKEN"]})
    return {"name": r.get("name"), "bio": r.get("biography"), "posts": r["media_count"],
            "followers": r["followers_count"], "following": r["follows_count"]}


def main():
    users = json.loads((ROOT / "data" / "profile.json").read_text(encoding="utf-8"))["usernames"]
    try:
        stats = json.loads(OUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        stats = {}
    failed = []
    for fn in (github, codeforces, leetcode, instagram):
        key = fn.__name__
        user = users.get(key)
        if not user or (key == "instagram" and not os.getenv("IG_ACCESS_TOKEN")):
            stats.pop(key, None)
            continue
        previous = stats.get(key, {})
        if previous.get("user") != user:
            previous = {}
        try:
            stats[key] = {"user": user, "ok": True, "updated_at": now(), "data": fn(user)}
            print(f"OK   {key}")
        except Exception as e:  # one broken platform must not stop the others
            reason = type(e).__name__ if isinstance(e, requests.RequestException) else str(e)
            stats[key] = {**previous, "user": user, "ok": False}
            failed.append(key)
            print(f"::warning::{key} failed: {reason}")
    stats["generated_at"] = now()
    OUT.write_text(json.dumps(stats, separators=(",", ":")), encoding="utf-8")
    print(f"Done. Failed: {', '.join(failed) or 'none'}")


if __name__ == "__main__":
    main()
