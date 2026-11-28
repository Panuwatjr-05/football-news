# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One user: the owner, a Thai football fan who follows the Premier League and La Liga. It is a personal tool. Nobody else uses it, and there are no plans to open it to the public.

They open it at three moments in the day:

- **Morning:** see how their teams did in last night's matches (European kick-offs fall at night or after midnight Bangkok time), then read the news.
- **During the day:** check back for new stories: transfers, breaking news, team news.
- **While matches are on:** keep the page open for live scores and goal notifications for favourite teams.

They use a phone and a computer about equally, so both have to work well. The site is also installable to the home screen as a PWA (`src/app/manifest.ts`). They follow **one** favourite team.

## Product Purpose

บอลเดลี่ puts Premier League and La Liga news, results, fixtures and tables, in Thai and English, on one page that updates itself. The user no longer has to visit several news sites and a scores app. Success means every visit answers "what happened and what's next for the teams I care about" quickly, with no hunting.

## Positioning

- It aggregates Thai and English sources side by side: BBC Sport, The Guardian, Sky Sports, ESPN, Football España, ไทยรัฐ, ข่าวสด, มติชน and Google News Thai.
- Stories are tagged with teams using both Thai and English names and nicknames (`src/lib/teams.ts`).
- Fixtures are shown on Bangkok time.
- It is shaped around one person's favourite teams, not a general audience.

## Operating Context

- **Refresh:** the page checks for news every minute and shows a "มีข่าวใหม่ N ข่าว" pill instead of reflowing the feed.
- **Live scores:** shown while matches are in play.
- **Notifications:** goals and new stories for favourite teams, but only while the page is open.
- **Fixtures:** times are in Bangkok time, grouped as เมื่อวาน / วันนี้ / พรุ่งนี้.

## Capabilities and Constraints

- **Stack:** Next.js 16 (App Router) with Tailwind 4, deployed as a website.
- **Cost:** 100% free.
  - News comes from RSS feeds, cached for 90 seconds.
  - Scores and tables come from the free tier of football-data.org and need `FOOTBALL_DATA_API_KEY`. Without the key the news still works.
- **Copyright:** the site shows only the headline and a short summary, and always links back to the original source. It never republishes full articles.
- **Leagues:** Premier League and La Liga only. Team data covers the 2026–27 season and must be updated for promotion and relegation.
- **Browser storage:** favourite teams, read and saved stories, and dark mode live in the browser. There are no accounts and no server-side data.
- **Features:**
  - tabs: ทั้งหมด / พรีเมียร์ลีก / ลาลีกา / ซื้อขาย / ทีมโปรด / บันทึก
  - a language filter and search
  - "ด่วน" badges, merged duplicate stories, and read and saved marks
  - team pages at `/team/<id>`
- **Language:** Thai and English news carry **equal weight**, confirmed by the owner. The interface itself is Thai.

## Brand Commitments

- The name is **บอลเดลี่**.
- League identity colours (Premier League purple, La Liga red) are used to mark which league a story or match belongs to.

## Evidence on Hand

- All content is real, live data from RSS and football-data.org. There are no testimonials, users or press, and none should be invented.

## Product Principles

1. **My teams first.** What happened and what's next for the favourite teams outranks general news.
2. **Match the time of day.** Morning is for results, the day is for news, matchday is for live scores. The page should serve the moment the user opens it.
3. **Two languages, equal weight.** Neither language is a second-class citizen. Each story shows in its original language, with its source made clear.
4. **Fast and quiet.** It updates itself without stealing the reader's place, and gives no unnecessary notifications.
5. **Respect sources.** Show only the headline and summary, always link to the source, and add no cost.
