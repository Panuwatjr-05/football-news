@AGENTS.md

# บอลเดลี่ (football-news): ระบบถึงไหนแล้ว

เว็บข่าวบอลส่วนตัวของเจ้าของคนเดียว รวมข่าวพรีเมียร์ลีกกับลาลีกา ทั้งภาษาไทยและอังกฤษ พร้อมผลบอล ตารางคะแนน หน้าทีม หน้าแมตช์ และหน้านักเตะ
ดูว่าเว็บมีไว้ทำอะไรและหลักการออกแบบได้ที่ `PRODUCT.md` ส่วนวิธีติดตั้งอยู่ใน `README.md`

อัปเดตล่าสุด: 30 พ.ย. 2026 (ฤดูกาล 2026–27)

## Stack และการ deploy

- Next.js 16 (App Router), React 19, Tailwind 4, TypeScript
- Deploy บน **Vercel** ต่อกับ GitHub `Panuwatjr-05/football-news` ไว้แล้ว: แค่ push `main` ก็ deploy เอง
- Postgres (Neon) ผ่าน `DATABASE_URL`: เก็บข่าว 7 วัน และใช้เป็น cache กลางของ football-data
- cron-job.org เรียก `/api/cron/news` ทุก 30 นาที (ต้องมี `CRON_SECRET`) เพื่อดึงข่าว และอุ่น cache ของ football-data กับ ESPN

## แหล่งข้อมูล

| แหล่ง | ใช้ทำอะไร | ไฟล์ |
|---|---|---|
| RSS (BBC, Guardian, Sky, ESPN, Football España, ไทยรัฐ, ข่าวสด, มติชน, Google News TH) + Fabrizio Romano | ฟีดข่าว | `src/lib/news.ts`, `src/lib/cluster.ts` |
| football-data.org (free tier, 10 ครั้ง/นาที) | ผลบอล, ตาราง, ดาวซัลโว, โปรไฟล์นักเตะ, **รายชื่อนักเตะทั้งทีม** | `src/lib/football.ts` |
| ESPN public API (ไม่ต้องใช้คีย์) | timeline แมตช์, สถิติทีม, ไลน์อัป, ประวัตินักเตะ, สถิตินักเตะ | `src/lib/espn.ts`, `src/lib/espnPlayers.ts` |
| YouTube search page (ไม่ใช้ API key) | คลิปไฮไลต์ของนัดที่จบแล้ว รับเฉพาะช่องทางการ (Monomax, TrueVisions, LALIGA, beIN, Sky, NBC และช่องของสโมสร) | `src/lib/highlights.ts` |
| TheSportsDB (คีย์ฟรี `123`, ประมาณ 10 ครั้ง/นาที) | รูปนักเตะแบบไดคัท (PNG พื้นใส) ใช้วันเกิดจาก ESPN กันคนชื่อซ้ำ เก็บ cache 30 วัน ใช้ทั้งหน้านักเตะและรูปบนสนามไลน์อัป (`/api/lineup-photos` ทยอยดึงทีละรอบ) | `src/lib/photos.ts` |
| พิมพ์เอง | ค่าตัวนักเตะ (ไม่มีฟีดฟรี) | `src/lib/transfers.ts` |

ทุกครั้งที่เรียก football-data จะผ่าน `fd()` ใน `football.ts`: เช็ก memory ก่อน แล้วไป cache ใน Postgres แล้วค่อยเรียก API ถ้า API ไม่ตอบหรือติดโควตา จะใช้ข้อมูลเก่าที่เก็บไว้แทน
ถ้าเพิ่ม endpoint ใหม่ ให้ใส่ไว้ใน `warmCache()` ด้วย

## หน้าเว็บ

- `/`: ฟีดข่าว แท็บ ทั้งหมด / พรีเมียร์ลีก / ลาลีกา / ซื้อขาย / Fabrizio Romano / ทีมโปรด / บันทึก, สกอร์สด, แจ้งเตือน
- `/team/<id>`: ฟอร์ม สถิติฤดูกาล ผล โปรแกรม ข่าว ตารางคะแนนรอบ ๆ ทีม และ**รายชื่อทีมชุดใหญ่ทั้งหมด** (แบ่งตามตำแหน่ง กดเข้าหน้านักเตะได้)
- `/match/<id>`: timeline สถิติ ไลน์อัป คะแนนนักเตะ และ**คลิปไฮไลต์จาก YouTube** เมื่อแข่งจบ (`/api/highlights` เก็บผลไว้ใน cache ถ้ายังไม่มีคลิปจะค้นใหม่ทุก 30 นาที)
- `/player/<id>`: ประวัติ สถิติฤดูกาล (รวมและต่อ 90 นาที) match log กราฟค่าตัว เรดาร์ความสามารถ และลิงก์ FootyStats
- `/players`: ดาวซัลโว 20 อันดับ**รวมทุกรายการ** (`src/lib/allScorers.ts`: ลีกกับ UCL จาก football-data บวกถ้วยในประเทศ ยูโรปา/คอนเฟอเรนซ์ และซูเปอร์คัพจาก ESPN ทีละคน 40 คนแรก เก็บ cache 3 ชม. และ cron อุ่นไว้), `/table`: ตารางคะแนนเต็ม

### id ของนักเตะ
- นักเตะดัง 33 คนอยู่ใน `PLAYERS` (`src/lib/players.ts`) ใช้ slug ชื่อ เช่น `/player/isak` และใช้ชื่อไทยติดแท็กข่าวได้
- นักเตะคนอื่นใช้ `/player/fd-<football-data id>` และหาตัวได้จาก `resolvePlayer()` (`src/lib/playerLookup.ts`) ซึ่งหาจากตารางดาวซัลโวก่อน ถ้าไม่เจอก็ดูทีมปัจจุบันจาก `/persons/<id>` ต้องเป็นทีมของเราเท่านั้น
- เวลาทำลิงก์ไปหน้านักเตะ ให้ใช้ `playerHref(fdId)` ทุกครั้ง

## ข้อควรรู้ตอนทำงานในเครื่องนี้

- ใน `.env.local` ยังไม่ได้ใส่ `FOOTBALL_DATA_API_KEY` กับ `DATABASE_URL` ดังนั้นในเครื่องผลบอล รายชื่อทีม และสถิติจะขึ้น `no_key` ส่วนข่าวกับ ESPN ยังใช้ได้ ถ้าจะทดสอบกับข้อมูลจริงต้องดูบนเว็บที่ deploy แล้ว (หรือขอคีย์จากเจ้าของมาใส่)
- เปิด dev server ได้ด้วย `.claude/launch.json` (`npm run dev`, port 3000)
- ก่อนใช้ `tsc` ต้องรัน `npx next typegen` ก่อน ไม่งั้นจะ error ว่าหา `PageProps` / `RouteContext` ไม่เจอ
- ไฟล์ใน repo ใช้ CRLF และเครื่องนี้ไม่มี Python ถ้าจะแก้ไฟล์ด้วยสคริปต์ให้ใช้ Node
- เครื่องนี้ยังไม่ได้ตั้งชื่อกับอีเมลของ git ตอน commit ให้ใช้ชื่อผู้เขียนเดียวกับ commit ก่อนหน้า (`GIT_AUTHOR_*` / `GIT_COMMITTER_*`) อย่าไปแก้ git config เอง
- UI เป็นภาษาไทย ส่วนข้อความ commit เป็นภาษาอังกฤษ

## ที่ยังค้าง / ต้องเช็ก

- รายชื่อทีมชุดใหญ่ (commit `aa551c8`) ยังไม่ได้ทดสอบกับข้อมูลจริงจาก football-data ต้องเช็กบนเว็บจริงว่า `/teams/<id>` ส่ง `squad` มาครบ และหน้า `fd-<id>` ของนักเตะที่ไม่ได้อยู่ในตารางดาวซัลโวเปิดได้
- ทุกฤดูกาลต้องอัปเดตทีมที่ขึ้นชั้นและตกชั้นใน `src/lib/teams.ts` และอัปเดตทีมของนักเตะดังใน `src/lib/players.ts` เมื่อมีการย้ายทีม
