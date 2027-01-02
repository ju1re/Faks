"""Pobere javne tečaje za splošen seznam delnic in skladov ter zapiše out/cene.json.
Seznam je namenoma širok in ne pove, kaj ima kdo v lasti."""
import csv, io, json, sys, time, urllib.request

# ZDA in Nemčija v domači valuti
US = """AAPL MSFT NVDA GOOGL GOOG AMZN META TSLA AVGO ORCL AMD MU MRVL INTC QCOM TXN AMAT LRCX KLAC ARM TSM ASML SNDK SMCI DELL
ADBE CRM NOW PLTR SNOW PANW CRWD NET DDOG SHOP INTU IBM CSCO ANET UBER ABNB BKNG SPOT NFLX DIS CMCSA T VZ TMUS
V MA PYPL AXP JPM BAC WFC GS MS C BLK SCHW SPGI MCO COIN HOOD SOFI BRK-B
LLY NVO UNH JNJ MRK PFE ABBV TMO ISRG AMGN GILD VRTX HIMS COST WMT HD LOW MCD SBUX NKE LULU KO PEP PG PM CMG TGT
CAT DE GE GEV HON BA LMT RTX UPS ETN VRT RKLB XOM CVX NEE CEG VST O PLD LIN FCX NEM SPY VOO VTI QQQ SCHD GLD""".split()
DE = "SAP SIE ALV RHM IFX ADS BMW MBG VOW3 DTE BAS ENR VWCE SXR8 EUNL IS3N EQQQ SXRV EXUS XDWH XDWT QDVE VVSM ZPRV VGEK".split()
# evropske kotacije, preračunane iz druge borze istega papirja: oznaka -> (vir, valuta vira, ime)
DRUGE = {"ASML.AS": ("asml.us", "USD", "ASML Holding"), "VUAA.MI": ("vuaa.uk", "USD", "Vanguard S&P 500 UCITS ETF")}
VALUTE = {"USD": "eurusd", "GBP": "eurgbp", "CHF": "eurchf", "PLN": "eurpln"}
UA = {"User-Agent": "moje-nalozbe/1.0 (osebna raba; github.com/ju1re/Faks)"}


def beri(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return r.read()


def stooq(oznake):
    out = {}
    for i in range(0, len(oznake), 60):
        b = beri("https://stooq.com/q/l/?f=sd2t2cpn&h&e=csv&s=" + "+".join(oznake[i:i + 60])).decode("utf-8", "replace")
        if i == 0:
            print("Stooq:", b[:300].replace("\n", " | "))
        for v in csv.DictReader(io.StringIO(b)):
            try:
                p = float(v["Close"])
                out[v["Symbol"].lower()] = {"p": p, "c": round(p - float(v["Prev"]), 6), "n": (v.get("Name") or v["Symbol"]).title()}
            except (KeyError, ValueError, TypeError):
                pass
        time.sleep(3)
    return out


def razcleni_ljse(besedilo):
    """Uradni opis datoteke BTStecajEUR.txt: vrstice 0020, položaji od 1 naprej."""
    def st(v, a, n):
        t = v[a - 1:a - 1 + n].strip()
        if "," in t:
            t = t.replace(".", "").replace(",", ".")
        try:
            return float(t)
        except ValueError:
            return 0.0
    out = {}
    for v in besedilo.splitlines():
        if v[1:5] != "0020":
            continue
        koda, cena = v[16:24].strip(), st(v, 254, 15) or st(v, 115, 15)
        if koda and cena > 0 and v[11:15].strip() != "B":
            out[koda + ".LJ"] = {"p": cena, "c": st(v, 650, 15), "k": "EUR", "n": v[46:86].strip().title() or koda}
    return out


def ljse():
    for u in ("https://www.ljse.si/datoteke/BTStecajEUR.txt", "https://ljse.si/datoteke/BTStecajEUR.txt"):
        try:
            o = razcleni_ljse(beri(u).decode("cp1250", "replace"))
            if o:
                return o
        except Exception as e:
            print("LJSE", u, e, file=sys.stderr)
    return {}


if __name__ == "__main__":
    lj = ljse()
    print("Ljubljana:", sorted(lj))
    try:
        r = stooq(list(VALUTE.values()) + [x.lower() + ".us" for x in US] + [x.lower() + ".de" for x in DE] + [v[0] for v in DRUGE.values()])
    except Exception as e:
        sys.exit(f"Stooq ni dosegljiv: {e}")
    fx = {v: r[s]["p"] for v, s in VALUTE.items() if s in r}
    q = {x: {**r[x.lower() + ".us"], "k": "USD"} for x in US if x.lower() + ".us" in r}
    q.update({x + ".DE": {**r[x.lower() + ".de"], "k": "EUR"} for x in DE if x.lower() + ".de" in r})
    for o, (vir, k, n) in DRUGE.items():
        if vir in r and k in fx:
            q[o] = {"p": round(r[vir]["p"] / fx[k], 4), "c": round(r[vir]["c"] / fx[k], 4), "k": "EUR", "n": n}
    q.update(lj)
    if len(q) < 20 or "USD" not in fx:
        sys.exit("Premalo tečajev, stari ostanejo.")
    json.dump({"at": int(time.time() * 1000), "fx": fx, "q": q}, open("out/cene.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(q), "tečajev")
