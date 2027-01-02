"""Pripravi šifrirano stanje za aplikacijo. Zaklene z javnim ključem iz kljuc.json; odklene ga le geslo lastnice.
Raba: python3 sifriraj.py MAPA
MAPA vsebuje apps, holdings, years, history, state (.jsonl, vrstice {"id","data"}) in po želji ibkr.json (odprte pozicije)."""
import base64, json, os, sys, time
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

TU = os.path.dirname(os.path.abspath(__file__))
EUR = {"ASML": "ASML.AS", "PRX": "PRX.AS", "ADYEN": "ADYEN.AS", "INGA": "INGA.AS", "VUAA": "VUAA.MI", "IWDA": "IWDA.AS", "VHYL": "VHYL.AS",
       "MC": "MC.PA", "OR": "OR.PA", "RMS": "RMS.PA", "AIR": "AIR.PA", "TTE": "TTE.PA", "SU": "SU.PA", "RACE": "RACE.MI", "UCG": "UCG.MI", "ENEL": "ENEL.MI", "ITX": "ITX.MC"}


def oznaka(h):
    s = h["sym"].replace(" ", "-")
    if h.get("ex") == "LJSE":
        return s + ".LJ"
    return {"EUR": EUR.get(s, s + ".DE"), "GBP": s + ".L", "GBX": s + ".L", "CHF": s + ".SW"}.get(h["cur"], s)


def beri(mapa, ime):
    p = os.path.join(mapa, ime + ".jsonl")
    if not os.path.exists(p):
        sys.exit("Manjka " + p)
    return {d["id"]: d["data"] for d in (json.loads(v) for v in open(p, encoding="utf-8") if v.lstrip().startswith("{")) if "id" in d and "data" in d}


def main(mapa):
    apps, hold, years, hist, state = (beri(mapa, x) for x in ("apps", "holdings", "years", "history", "state"))
    if not apps or not hold:
        sys.exit("Ni aplikacij ali delnic, nič ne objavim.")
    live = state.get("live", {"prices": {}, "fx": {}, "at": 0})
    cene = dict(live.get("prices", {}))
    ib = next((i for i, a in apps.items() if a.get("ibkr")), None)
    pot = os.path.join(mapa, "ibkr.json")
    if ib and os.path.exists(pot):
        poz = json.load(open(pot, encoding="utf-8")).get("positions") or []
        if poz:
            zdaj = set()
            for p in poz:
                if not p.get("position") or p.get("asset_class", "STK") not in ("STK", "FUND", "ETF"):
                    continue
                k = "ib%s" % p["contract_id"]
                zdaj.add(k)
                sym, _, ex = p["contract_description"].partition(" @")
                h = hold.setdefault(k, {"sym": sym, "name": sym, "conid": p["contract_id"], "ex": ex or "SMART", "cur": p["currency"], "sector": "Nerazporejeno"})
                h.update(app=ib, qty=p["position"], avg=p["average_price"])
                cene.setdefault(str(p["contract_id"]), {"p": p["market_price"], "c": 0})
            for k in [k for k, h in hold.items() if h["app"] == ib and k.startswith("ib") and k not in zdaj]:
                del hold[k]
    docs, nove = {}, {}
    for i, a in apps.items():
        docs["apps/" + i] = {**a, "ibkr": False}
    for i, h in hold.items():
        h, c = dict(h), cene.get(str(h.get("conid")))
        if h.get("conid"):
            h["conid"] = oznaka(h)
            h["ex"] = "SMART"
            if c:
                nove[h["conid"]] = c
                h["man"] = c["p"]
        docs["holdings/" + i] = h
    docs.update({"years/" + i: y for i, y in years.items()})
    docs.update({"history/" + i: y for i, y in hist.items()})
    docs["state/live"] = {"at": live.get("at", 0), "fx": live.get("fx", {}), "prices": nove}
    b = lambda x: base64.b64encode(x).decode()
    pub = serialization.load_der_public_key(base64.b64decode(json.load(open(os.path.join(TU, "kljuc.json")))["pub"]))
    k, iv = AESGCM.generate_key(256), os.urandom(12)
    data = AESGCM(k).encrypt(iv, json.dumps({"at": int(time.time() * 1000), "docs": docs}, ensure_ascii=False).encode(), None)
    k = pub.encrypt(k, padding.OAEP(padding.MGF1(hashes.SHA256()), hashes.SHA256(), None))
    json.dump({"k": b(k), "iv": b(iv), "data": b(data)}, open(os.path.join(TU, "podatki.json"), "w"))
    print("Šifrirano:", len(hold), "pozicij,", len(apps), "aplikacije")


if __name__ == "__main__":
    main(sys.argv[1])
