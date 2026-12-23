#!/usr/bin/env python3
"""整理某一週的比賽數字，給寫戰報用（見 NEWS_REPORT.md）。只讀公開試算表，不需要金鑰。

    python3 scripts/week_report.py             # 最近一個有賽果的比賽日
    python3 scripts/week_report.py 2026/12/15  # 指定比賽日
"""
import csv, io, sys, urllib.parse, urllib.request
from collections import defaultdict
from datetime import datetime

SHEET = '1gXWx_QRm_MZkLvrnecBi0x5QpL2XmsoXZXPGYbUD_nc'
BONUS = 2   # 勝隊加分
SETS = 15


def tab(name):
    q = urllib.parse.urlencode({'tqx': 'out:csv', 'headers': 1, 'sheet': name})
    with urllib.request.urlopen(f'https://docs.google.com/spreadsheets/d/{SHEET}/gviz/tq?{q}', timeout=30) as r:
        return list(csv.reader(io.StringIO(r.read().decode('utf-8'))))[1:]


def day(s):
    try:
        return datetime.strptime(s.strip(), '%Y/%m/%d').date()
    except ValueError:
        return None


def num(s):
    return int(float(s)) if s.strip() else 0


def fmt(d):
    return f'{d.year}/{d.month}/{d.day}'


results = [r for r in tab('results') if day(r[0])]
awards = [r for r in tab('awards') if day(r[0])]
# schedule：遊戲編號, 日期, 客場, 客場分數, vs, 主場分數, 主場, 比賽地點
schedule = [r for r in tab('schedule') if r[0].startswith('G') and day(r[1])]
if not results:
    sys.exit('試算表還沒有任何賽果')

target = day(sys.argv[1]) if len(sys.argv) > 1 else max(day(r[0]) for r in results)
if not target:
    sys.exit('日期格式要像 2026/12/15')
today = [s for s in schedule if day(s[1]) == target]
if not today:
    sys.exit(f'{fmt(target)} 沒有排比賽')
teams = {t for s in schedule for t in (s[2], s[6]) if t}
warn = []


def bye(games):
    return '、'.join(sorted(teams - {t for s in games for t in (s[2], s[6])})) or '無'


print(f'# {fmt(target)} 比賽日（輪空：{bye(today)}）')
for s in today:
    gid, away, home, venue = s[0], s[2], s[6], s[7]
    rows = sorted((r for r in results if r[1] == gid), key=lambda r: num(r[2]))
    print(f'\n## {gid} 主 {home} vs 客 {away}（@{venue}）')
    if not rows:
        print('還沒有賽果')
        warn.append(f'{gid} 還沒有賽果')
        continue
    if (rows[0][4], rows[0][6]) != (home, away):
        warn.append(f'{gid} 賽果的主客隊（主 {rows[0][4]}／客 {rows[0][6]}）跟賽程不同')
    if [num(r[2]) for r in rows] != list(range(1, SETS + 1)):
        warn.append(f'{gid} 賽果不是剛好 SET1～{SETS} 各一筆')
    h = sum(r[8] == home for r in rows)
    a = sum(r[8] == away for r in rows)
    if h + a != len(rows):
        warn.append(f'{gid} 有局數的勝方不是這兩隊')
    if (num(s[5]), num(s[3])) != (h, a):
        warn.append(f'{gid} 賽程分數 {s[5]}:{s[3]} 跟賽果 {h}:{a} 不同')
    print(f'比分：{home} {h}:{a} {away}')
    print('逐局：')
    x = y = 0
    for r in rows:
        x += r[8] == home
        y += r[8] == away
        print(f'  SET{r[2]} {r[3]}｜{r[5]} vs {r[7]}｜勝 {r[8]}｜{x}:{y}')
    for team, col in ((home, 5), (away, 7)):
        rec = defaultdict(lambda: [0, 0])
        for r in rows:
            for n in filter(None, (p.strip() for p in r[col].split('、'))):
                rec[n][0] += 1
                rec[n][1] += r[8] == team
        order = sorted(rec.items(), key=lambda kv: (-kv[1][1], kv[1][0]))
        print(f'{team} 個人：' + '、'.join(f'{n} {p}局{w}勝' for n, (p, w) in order))
        aw = [f'{r[3]}（' + '、'.join(f'{k} {num(v)}' for k, v in zip(('HAT', '白馬', '床', '三黑'), r[4:8]) if num(v)) + '）'
              for r in awards if r[1] == gid and r[2] == team and any(num(v) for v in r[4:8])]
        print(f'{team} 獎項：' + ('、'.join(aw) or '無'))

games = defaultdict(list)
for r in results:
    if day(r[0]) <= target:
        games[r[1]].append(r)
pts = dict.fromkeys(teams, 0)
played = dict.fromkeys(teams, 0)
for rows in games.values():
    pair = (rows[0][4], rows[0][6])
    won = {t: sum(r[8] == t for r in rows) for t in pair}
    for t in pair:
        pts[t] = pts.get(t, 0) + won[t] + (BONUS if won[t] == max(won.values()) else 0)
        played[t] = played.get(t, 0) + 1
print(f'\n# 累計積分（到 {fmt(target)}，勝局數＋勝隊 {BONUS} 分）')
print('、'.join(f'{t} {p}（{played[t]}場）' for t, p in sorted(pts.items(), key=lambda kv: -kv[1])))

hat = defaultdict(int)
for r in awards:
    if day(r[0]) <= target:
        hat[f'{r[3]}（{r[2]}）'] += num(r[4])
print('\n# 累計 HAT 前五（全季，不是本週）')
print('、'.join(f'{n} {c}' for n, c in sorted(hat.items(), key=lambda kv: -kv[1])[:5] if c))

future = [day(s[1]) for s in schedule if day(s[1]) > target]
if future:
    nxt = [s for s in schedule if day(s[1]) == min(future)]
    print(f'\n# 下一個比賽日 {fmt(min(future))}（隔 {(min(future) - target).days} 天，輪空：{bye(nxt)}）')
    for s in nxt:
        print(f'{s[0]} 主 {s[6]} vs 客 {s[2]}（@{s[7]}）')

print('\n# 需要先確認的問題')
print('\n'.join('⚠️ ' + w for w in warn) or '無')
