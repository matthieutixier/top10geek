# -*- coding: utf-8 -*-
"""Ajoute les usages de l'univers Maison (robots, TV, audio, photo-vidéo) à src/data.generated.json.

Les usages Maison ne sont pas tous dans _source/data.json : on lit donc les pages générées du site
(classement = ItemList du JSON-LD de la page usage, chiffres = fiche produit), comme _source/pins.py.
À lancer après export_data.py :

  python3 _video/export_data.py && python3 _video/export_maison.py
"""
import html
import json
import re
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SITE = "https://top10geek.fr"
SORTIE = RACINE / "_video" / "src" / "data.generated.json"
DATA = json.loads((RACINE / "_source" / "data.json").read_text(encoding="utf-8"))

# dossier -> (libellé, nom commun, clé de date dans data.json, préfixe de clé, couleur de l'univers, mascotte par défaut)
# Couleurs : accents des palettes THEMES de _source/pins.py (jamais de vert).
FAMILLES = {
    "aspirateur-robot": ("Robots et aspirateurs", "robots et aspirateurs", "robot", "r", "#2563EB", "pose-robot-hub"),
    "tv": ("Téléviseurs", "téléviseurs", "tv", "t", "#EA580C", "pose-tv"),
    "audio": ("Audio", "produits audio", "audio", "a", "#C026D3", "pose-audio-hub"),
    "photo-video": ("Photo et vidéo", "appareils photo et vidéo", "video", "v", "#DC2626", "pose-video-hub"),
}
# Mascotte propre à l'usage : mamie trash pour les robots, papa geek pour TV, audio, photo-vidéo.
POSES = {
    "robots-aspirateurs-laveurs": "pose-robot-laveur", "aspirateurs-balais": "pose-robot-hub", "aspirateurs-balais-laveurs": "pose-robot-balai-laveur",
    "robots-aspirateurs-animaux": "pose-robot-animaux", "petit-prix@aspirateur-robot": "pose-robot-petit-prix",
    "petit-prix@tv": "pose-tv-petit-prix", "petits-formats": "pose-tv-petits-formats", "50-55-pouces": "pose-tv-55", "65-pouces-et-plus": "pose-tv-65",
    "barres-de-son": "pose-tv-barres-son",
    "enceintes-bluetooth": "pose-audio-bt", "ecouteurs-reduction-de-bruit": "pose-audio-anc", "casques-bluetooth": "pose-audio-cas",
    "ecouteurs-open-ear": "pose-audio-open", "casques-gaming": "pose-audio-gaming",
    "cameras-de-surveillance": "pose-video-surv", "cameras-sport-360-vlog": "pose-video-sport", "videoprojecteurs": "pose-video-proj",
    "appareils-photo-hybrides-compacts": "pose-video-photo", "drones-camera": "pose-video-drone",
}


def jsonld(h):
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', h, re.S):
        try:
            j = json.loads(m.group(1))
        except ValueError:
            continue
        for n in j.get("@graph", [j]):
            yield n


def txt(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def fiche(url, rang):
    chemin = url.replace(SITE, "").strip("/")
    f = RACINE / chemin / "index.html"
    if not f.exists():
        return None
    h = f.read_text(encoding="utf-8")
    t = html.unescape(re.search(r"<title>(.*?)</title>", h, re.S).group(1))
    nom = re.split(r" (?:—|:) ", t)[0].strip()
    big = re.search(r'class="ps-big"><b>([\d,]+)</b>', h)
    nn = re.search(r"Moyenne de <b>(\d+) notes?</b>", h)
    tests = re.search(r"(\d+) tests? recens", h)
    prix = re.search(r"env\. ([\d   ]+) €", t)
    img = re.search(r'og:image" content="([^"]+)"', h)
    pour = re.search(r'Pour vous si</span><span class="p-fact-v">(.*?)</span>', h, re.S)
    img_rel = img.group(1).replace(SITE + "/", "") if img and "/assets/img/p/" in img.group(1) else None
    if img_rel and not (RACINE / img_rel).exists():
        img_rel = None
    note = float(big.group(1).replace(",", ".")) if big and nn else None
    return dict(rang=rang, id=chemin.split("/")[-1], nom=nom, ref="", badge="", verdict="", fort=txt(pour.group(1)) if pour else "",
                forts=[], faibles=[], img=img_rel, prix=(re.sub(r"\s", " ", prix.group(1)).strip() + " €") if prix else "",
                prixNum=int(re.sub(r"\D", "", prix.group(1))) if prix else None,
                note=note, nnotes=int(nn.group(1)) if nn else 0, ntests=int(tests.group(1)) if tests else 0)


def usages_maison():
    res = []
    for fam, (flabel, noun, dkey, pre, couleur, masc) in FAMILLES.items():
        dates = DATA.get("familles", {}).get(dkey, {})
        for d in sorted((RACINE / fam).iterdir()):
            f = d / "index.html"
            if not f.is_file():
                continue
            h = f.read_text(encoding="utf-8")
            il = [n for n in jsonld(h) if n.get("@type") == "ItemList"]
            cr = [n for n in jsonld(h) if n.get("@type") == "BreadcrumbList"]
            if not il or not cr or len(cr[0]["itemListElement"]) != 3:
                continue
            label = html.unescape(cr[0]["itemListElement"][2]["name"])
            h1 = txt(re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S).group(1))
            items = sorted(il[0]["itemListElement"], key=lambda e: e["position"])
            top = [p for p in (fiche(e.get("url") or e.get("item", {}).get("url", ""), e["position"]) for e in items[:10]) if p]
            res.append(dict(famille=fam, familleLabel=flabel, noun=noun, mascotte=POSES.get(f"{d.name}@{fam}", POSES.get(d.name, masc)),
                            cle=f"{pre}-{d.name}", slug=d.name, label=label, couleur=couleur, badge="", titre3=re.sub(r"^Les (?:10 )?meilleur", "Les 3 meilleur", h1),
                            titre10=h1, prixDate=dates.get("prix_date", DATA.get("prix_date", "")), maj=dates.get("date", ""), top=top,
                            univers="maison"))
    return res


if __name__ == "__main__":
    data = json.loads(SORTIE.read_text(encoding="utf-8"))
    data["usages"] = [u for u in data["usages"] if u.get("univers") != "maison"] + usages_maison()
    noms = {f["slug"] for f in data["familles"]}
    data["familles"] += [dict(slug=k, label=v[0], noun=v[1], mascotte=v[5]) for k, v in FAMILLES.items() if k not in noms]
    SORTIE.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    m = [u for u in data["usages"] if u.get("univers") == "maison"]
    print(f"{len(m)} usages Maison ajoutés -> {SORTIE.relative_to(RACINE)}")
    for u in m:
        print(f"  {u['cle']:34} {u['mascotte']:26} {len(u['top'])} produits  {u['titre10']}")
