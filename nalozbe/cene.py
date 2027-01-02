"""Pobere javne tečaje za splošen seznam delnic in skladov ter zapiše out/cene.json.
Seznam je namenoma širok in ne pove, kaj ima kdo v lasti."""
import json, sys, time, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

SIMBOLI = """AAPL MSFT NVDA GOOGL GOOG AMZN META TSLA AVGO ORCL AMD MU MRVL INTC QCOM TXN AMAT LRCX KLAC ARM TSM ASML SNDK SMCI DELL
ADBE CRM NOW PLTR SNOW PANW CRWD NET DDOG SHOP INTU IBM CSCO ANET UBER ABNB BKNG SPOT NFLX DIS CMCSA T VZ TMUS
V MA PYPL AXP JPM BAC WFC GS MS C BLK SCHW SPGI MCO COIN HOOD SOFI BRK-B
LLY NVO UNH JNJ MRK PFE ABBV TMO ISRG AMGN GILD VRTX HIMS
COST WMT HD LOW MCD SBUX NKE LULU KO PEP PG PM CMG TGT
CAT DE GE GEV HON BA LMT RTX UPS ETN VRT RKLB
XOM CVX NEE CEG VST O PLD LIN FCX NEM
SAP.DE SIE.DE ALV.DE RHM.DE IFX.DE ADS.DE BMW.DE MBG.DE VOW3.DE DTE.DE BAS.DE ENR.DE ASML.AS PRX.AS ADYEN.AS INGA.AS
MC.PA OR.PA RMS.PA AIR.PA TTE.PA SAN.PA SU.PA RACE.MI UCG.MI ENEL.MI ITX.MC SAN.MC NESN.SW ROG.SW NOVN.SW
SHEL.L AZN.L HSBA.L BA.L RR.L
VUAA.MI VWCE.DE SXR8.DE EUNL.DE IWDA.AS IS3N.DE EQQQ.DE SXRV.DE EXUS.DE XDWH.DE XDWT.DE QDVE.DE VVSM.DE ZPRV.DE VGEK.DE VHYL.AS SPY VOO VTI QQQ SCHD GLD
BTC-EUR ETH-EUR SOL-EUR""".split()
VALUTE = {"USD": "EURUSD=X", "GBP": "EURGBP=X", "CHF": "EURCHF=X", "PLN": "EURPLN=X"}
# če tečajnice Ljubljanske borze ni, se vzame druga borza, kjer kotira isto podjetje
NADOMESTEK = {"KRKG.LJ": "KRK.WA"}
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"}


def beri(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
        return r.read()


def yahoo(s):
    nap = None
    for i in range(3):
        try:
            m = json.loads(beri(f"https://query{1 + i % 2}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(s)}?range=1d&interval=1d"))["chart"]["result"][0]["meta"]
            p, prej = m["regularMarketPrice"], m.get("chartPreviousClose") or m.get("previousClose")
            k = {"GBp": "GBX"}.get(m["currency"], m["currency"])
            return s, {"p": p, "c": round(p - prej, 6) if prej else 0, "k": k, "n": m.get("longName") or m.get("shortName") or s}
        except Exception as e:
            nap = e
            time.sleep(1.5 * (i + 1))
    print("napaka", s, nap, file=sys.stderr)
    return s, None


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
    with ThreadPoolExecutor(5) as ex:
        q = {s: v for s, v in ex.map(yahoo, SIMBOLI) if v}
        fx = {v: r["p"] for v, (_, r) in zip(VALUTE, ex.map(yahoo, VALUTE.values())) if r}
    lj = ljse()
    for s, n in NADOMESTEK.items():
        if s not in lj:
            r = yahoo(n)[1]
            if r and fx.get(r["k"]):
                lj[s] = {"p": round(r["p"] / fx[r["k"]], 2), "c": round(r["c"] / fx[r["k"]], 2), "k": "EUR", "n": r["n"]}
    q.update(lj)
    if len(q) < 20 or "USD" not in fx:
        sys.exit("Premalo tečajev, stari ostanejo.")
    json.dump({"at": int(time.time() * 1000), "fx": fx, "q": q}, open("out/cene.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(q), "tečajev, Ljubljana:", sorted(lj))
