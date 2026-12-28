# zinx.py developer dashboard

Static site. GitHub Actions runs `scripts/fetch_stats.py`, saves `data/stats.json`, and deploys to GitHub Pages.

## What is automatic

| Platform | Source | Automatic | Manual |
|---|---|---|---|
| GitHub | Official REST and GraphQL API | Avatar, repos, followers, contributions | Username |
| Codeforces | Official API | Ratings, ranks, solved, contests, activity | Handle |
| LeetCode | **Unofficial** GraphQL, may break or block Actions | Solved, submissions, rating, ranking, calendar | Username |
| Instagram | Official API, Business/Creator accounts only | Counts, name, bio (with token) | Everything, without a token |
| LinkedIn | None used. Self-serve sign-in gives basic identity only, not this profile data | Nothing | Headline, about, education, clubs, connections |
| X, Pinterest | Links only | Nothing | URLs |

## 1. Fill in `data/profile.json`
- `name`, `bio`, `status`
- `usernames`: Instagram, GitHub, Codeforces, LeetCode (username only, not URL)
- `links`: full `https://` URLs for LinkedIn, X, Pinterest
- `avatar`: e.g. `assets/images/avatar.jpg` after adding the file (blank uses your GitHub avatar)
- `instagram`: fallback counts as plain numbers, plus `as_of` date
- `linkedin.organizations`: `[{"name": "Club name", "role": "Member"}, {"name": "Another", "role": "Lead"}]`

## 2. Test locally (Python 3.10+)
    pip install -r requirements.txt
    export GITHUB_TOKEN=your_token      # PowerShell: $env:GITHUB_TOKEN="your_token"
    python scripts/fetch_stats.py
    python -m http.server 8000

Open http://localhost:8000. Create the token at GitHub Settings > Developer settings > Personal access tokens (public, read-only access). Never put it in a file. In browser dev tools, check widths 1440, 1024, 768 and 390.

## 3. Deploy
1. Create a public repository and upload the contents of this folder to the `main` branch. Include the hidden `.github` folder (using `git push` is the safest way):

        git init -b main
        git add .
        git commit -m "Dashboard"
        git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
        git push -u origin main

2. Repository Settings > Pages > Source: **GitHub Actions**.
3. Actions tab > Update stats > **Run workflow**.
4. Put the Pages URL in your Instagram bio.

## 4. Secrets (optional)
Settings > Secrets and variables > Actions > New repository secret.
- GitHub needs none: the built-in workflow token is used. If the GitHub step fails with a permission error, add `GH_STATS_TOKEN`.
- `IG_ACCESS_TOKEN`: switch Instagram to a Creator or Business account, create an app at developers.facebook.com, add "Instagram API with Instagram login", and generate a token for your account. Long-lived tokens expire after about 60 days; this project does not renew them, so replace the secret before then.

If the push step is refused, set Settings > Actions > General > Workflow permissions to read and write, and allow the Actions bot in any branch protection.

## 5. Verify automatic updates
- The Actions run log shows `OK` or a warning per platform. A green run can still contain warnings.
- After a scheduled run, look for an "Update stats" commit and the new time in the site footer.
- Schedules can start late. GitHub may disable them after 60 days without repository activity; re-enable in the Actions tab.
- After a run, do `git pull` before editing locally.
