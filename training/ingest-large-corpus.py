#!/usr/bin/env python3
"""Stream local, reviewed table files into aggregate profiles; never retain raw cells.
A manifest is required: JSONL with path, family, domain, partition, source,
license, licenseReviewed:true, containsPersonalData:false. Use actual files, not
generated duplicates. No implicit labels from filenames or source categories.
"""
import argparse, csv, hashlib, json, pathlib, sqlite3, math, re, sys
from collections import Counter
NUM=re.compile(r"^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$",re.I)
DATE=re.compile(r"^\d{4}-\d{2}-\d{2}")
LABELS={"attendance","education","finance","general","healthcare","livelihood","sales","assessment","training","disability"}
def profile(path,limit=2000):
    with path.open(encoding="utf-8-sig",newline="") as f:
        rd=csv.reader(f); headers=next(rd)
        if not 2<=len(headers)<=500: raise ValueError("unsupported column width")
        n=0; stats=[Counter() for _ in headers]; uniques=[set() for _ in headers]
        for row in rd:
            if len(row)!=len(headers): continue
            n+=1
            for i,v in enumerate(row):
                v=v.strip()
                if not v or v.lower() in {"na","n/a","null"}: continue
                s=stats[i];s["filled"]+=1;uniques[i].add(v)
                s["numeric"]+=bool(NUM.fullmatch(v));s["date"]+=bool(DATE.match(v))
                s["binary"]+=v.lower() in {"0","1","yes","no","true","false"}
                s["attendance"]+=v.lower() in {"present","absent","leave","holiday","p","a","l","h"}
            if n>=limit: break
    if not n: raise ValueError("no records")
    cols=[]
    for i,h in enumerate(headers):
        s=stats[i];den=s["filled"] or 1
        cols.append({"name":h,"missing":n-s["filled"],"distinctRatio":len(uniques[i])/den,**{k+"Ratio":s[k]/den for k in ("numeric","date","binary","attendance")}})
    return {"headers":headers,"rowsProfiled":n,"columns":cols}
def main():
    p=argparse.ArgumentParser();p.add_argument("manifest");p.add_argument("output");p.add_argument("--root",required=True);p.add_argument("--target",type=int,default=100000);a=p.parse_args()
    root=pathlib.Path(a.root).resolve();db=sqlite3.connect(a.output)
    db.executescript("CREATE TABLE IF NOT EXISTS profiles(hash TEXT PRIMARY KEY,family TEXT,partition TEXT,domain TEXT,payload TEXT); CREATE TABLE IF NOT EXISTS failures(source TEXT,error TEXT); CREATE INDEX IF NOT EXISTS family_idx ON profiles(family);")
    with open(a.manifest,encoding="utf-8") as manifest:
        for line in manifest:
            if db.execute("SELECT count(*) FROM profiles").fetchone()[0]>=a.target:break
            r={}
            try:
                r=json.loads(line)
                if r.get("licenseReviewed") is not True or r.get("containsPersonalData") is not False or not all(r.get(k) for k in ("source","license","family")):raise ValueError("review missing")
                if r["domain"] not in LABELS or r["partition"] not in {"train","dev","test"}:raise ValueError("invalid label/partition")
                path=(root/r["path"]).resolve()
                if not path.is_relative_to(root) or path.suffix.lower()!=".csv" or path.stat().st_size>25*1024*1024:raise ValueError("unsupported path or size")
                prior=db.execute("SELECT DISTINCT partition FROM profiles WHERE family=?",(r["family"],)).fetchall()
                if prior and any(x[0]!=r["partition"] for x in prior):raise ValueError("family leakage")
                digest=hashlib.sha256(path.read_bytes()).hexdigest()
                if db.execute("SELECT 1 FROM profiles WHERE hash=?",(digest,)).fetchone():continue
                record={**profile(path),"source":r["source"],"license":r["license"],"family":r["family"],"domain":r["domain"],"partition":r["partition"],"sha256":digest}
                db.execute("INSERT INTO profiles VALUES(?,?,?,?,?)",(digest,r["family"],r["partition"],r["domain"],json.dumps(record,ensure_ascii=False)));db.commit()
            except Exception as e:db.execute("INSERT INTO failures VALUES(?,?)",(str(r.get("source","unknown")),str(e)[:300]));db.commit()
    n=db.execute("SELECT count(*) FROM profiles").fetchone()[0]
    print(json.dumps({"actualDistinctFiles":n,"target":a.target,"targetMet":n>=a.target,"failures":db.execute("SELECT count(*) FROM failures").fetchone()[0]}))
    return 0 if n>=a.target else 1
if __name__=="__main__":sys.exit(main())
