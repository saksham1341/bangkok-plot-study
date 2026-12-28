"""Read the plan's own road lists (annex lists 11-14: 10-11.99, 12-15.99, 16-29.99 and 30+ m) from the PDF text.
The PDF text loses some vowels and tone marks, so names are matched on a 'skeleton' without them."""
import json, re, sys
TH = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
def skeleton(s):
    s = s.translate(TH).replace('ำ', 'า').replace('เเ', 'แ')
    s = re.sub(r'[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e\uf700-\uf71a]', '', s)
    s = re.sub(r'[\s\-.]+', '', s)
    return s.replace('พระรามท', 'พระราม')      # "พระรามที่ 3" and "พระราม 3" are the same road
def parse():
    t = open('data/raw/plan.txt', encoding='utf8').read().translate(TH)
    pat = [r'11\.\s*รายช[^\n]*\n?[^\n]*10\.00', r'12\.\s*รายช[^\n]*\n?[^\n]*12\.00', r'13\.\s*รายช[^\n]*\n?[^\n]*16\.00', r'14\.\s*รายช[^\n]*\n?[^\n]*30\.00']
    at = [m.start() for p in pat for m in [re.search(p, t)] if m]
    print('list starts', at, file=sys.stderr)
    m = re.search(r'\n\s*15\.\s', t[at[3]:]); at.append(at[3] + (m.start() if m else 20000))
    out = []
    for k, w in enumerate((10, 12, 16, 30)):
        body = t[at[k]:at[k + 1]]
        for n, e in re.findall(r'\((\d+)\)\s*(.*?)(?=\n\s*\(\d+\)|\Z)', body, re.S):
            e = re.sub(r'\n\s*\d+\s*\n', ' ', e); e = re.sub(r'\s+', ' ', e).strip()
            sk = skeleton(e)
            name, _, span = sk.partition('เรมตนจาก')
            start, _, end = span.partition('ถง')
            names = [name.split('(')[0]] + re.findall(r'\((.*?)\)', name)
            out.append(dict(list=11 + k, no=int(n), width=w, start=start, end=end, keys=[x for x in names if len(x) > 3]))
    return out
if __name__ == '__main__':
    r = parse(); json.dump(r, open('data/raw/road_lists.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0)
    from collections import Counter
    print(Counter(x['width'] for x in r), 'without span', [x for x in r if not x['start']][:8])
    for x in r:
        if any(k in x['keys'][0] if x['keys'] else False for k in ('นราธ', 'จนทน', 'รชดาภเษก', 'พระราม', 'สนทรโกษา')): print(x)
