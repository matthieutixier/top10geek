// Format « Duel » (Maison, 06/12/2026) : 1080x1920, 17,5 s.
// Accroche dès la 1re seconde (constat du 12/11 : on décroche dans les 2 premières secondes) :
// le produit le plus cher face à un moins cher du même classement, puis les notes presse, puis le top 3.
// Le duel est calculé depuis le classement du site (aucune donnée ajoutée) : voir choisirDuel().
import React from 'react';
import {AbsoluteFill, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT, Produit, Usage, attendreLesPolices, virgule} from './theme';

export const FPS_DUEL = 30;
const DUEL = 255; // accroche (0-105) puis révélation des notes
const TOP = 180;
const FIN = 90;
export const DUREE_DUEL = DUEL + TOP + FIN;

const NUIT = '#14121F';
const sansVert = (c: string) => (c.toUpperCase() === '#1F9E6E' ? '#7C3AED' : c);
const prixNum = (p: Produit) => Number(String(p.prix).replace(/\D/g, '')) || 0;
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ')} €`;

/** Le plus fort écart de prix entre deux produits notés (3 notes ou plus) dont le moins cher a une note au moins égale. */
export const choisirDuel = (u: Usage): {cher: Produit; malin: Produit} | null => {
  const ps = u.top.filter((p) => p.note !== null && p.nnotes >= 3 && prixNum(p) > 0);
  let best: {r: number; cher: Produit; malin: Produit} | null = null;
  for (const a of ps) for (const b of ps) {
    if (prixNum(b) < prixNum(a) && (b.note as number) >= (a.note as number)) {
      const r = prixNum(a) / prixNum(b);
      if (!best || r > best.r) best = {r, cher: a, malin: b};
    }
  }
  return best ? {cher: best.cher, malin: best.malin} : null;
};

const accroche = (cher: Produit, malin: Produit) => {
  const r = prixNum(cher) / prixNum(malin);
  return r >= 1.9 ? `${virgule(r).replace(',0', '')} fois plus cher…` : `${euros(prixNum(cher) - prixNum(malin))} de plus…`;
};
const verdict = (cher: Produit, malin: Produit) =>
  (malin.note as number) - (cher.note as number) >= 0.3
    ? 'Le moins cher est mieux noté'
    : (malin.note as number) > (cher.note as number)
      ? 'Le moins cher fait même un peu mieux'
      : 'Même note, pour bien moins cher';

const Fond: React.FC<{couleur: string}> = ({couleur}) => (
  <AbsoluteFill style={{background: NUIT}}>
    <AbsoluteFill style={{background: `radial-gradient(circle at 50% 30%, ${sansVert(couleur)}AA 0%, ${sansVert(couleur)}33 45%, transparent 75%)`}} />
    <AbsoluteFill style={{backgroundImage: 'radial-gradient(#FFFFFF14 2px, transparent 2px)', backgroundSize: '30px 30px'}} />
    <div style={{position: 'absolute', left: 0, bottom: 0, width: 1080, height: 22, background: C.accent}} />
  </AbsoluteFill>
);

const Pastille: React.FC<{children: React.ReactNode; fond?: string; couleur?: string; taille?: number}> = ({children, fond = C.accent, couleur = C.white, taille = 30}) => (
  <span style={{display: 'inline-block', background: fond, color: couleur, fontFamily: FONT.mono, fontWeight: 500, fontSize: taille, letterSpacing: 2,
    textTransform: 'uppercase', padding: '10px 22px', borderRadius: 999}}>{children}</span>
);

const Carte: React.FC<{p: Produit; x: number; entree: number; revele: number; gagne: boolean; etiquette: string}> = ({p, x, entree, revele, gagne, etiquette}) => {
  const note = (p.note as number) * Math.min(1, revele * 1.15);
  return (
    <div style={{position: 'absolute', left: x, top: 640, width: 455, transform: `translateY(${(1 - entree) * 900}px) rotate(${(1 - entree) * (x < 500 ? -6 : 6)}deg)`}}>
      <div style={{background: C.white, borderRadius: 28, padding: 22, border: `6px solid ${gagne && revele > 0.99 ? C.highlight : C.white}`,
        boxShadow: gagne && revele > 0.99 ? `0 0 60px ${C.highlight}AA` : '0 20px 50px rgba(0,0,0,.45)'}}>
        <div style={{fontFamily: FONT.mono, fontWeight: 500, fontSize: 24, color: C.muted, textTransform: 'uppercase', letterSpacing: 2}}>{etiquette}</div>
        <div style={{height: 330, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '10px 0'}}>
          {p.img ? <Img src={staticFile(p.img)} style={{maxWidth: 400, maxHeight: 320, objectFit: 'contain'}} /> : null}
        </div>
        <div style={{fontFamily: FONT.title, fontWeight: 800, fontSize: 46, lineHeight: 1.05, color: C.ink, height: 100, letterSpacing: -1}}>{p.nom}</div>
        <div style={{fontFamily: FONT.title, fontWeight: 800, fontSize: 64, color: C.accent, marginTop: 8}}>env. {p.prix}</div>
      </div>
      <div style={{marginTop: 26, opacity: revele > 0 ? 1 : 0, display: 'flex', alignItems: 'center', gap: 18}}>
        <div style={{background: gagne ? C.highlight : C.white, color: C.ink, borderRadius: 22, padding: '6px 24px', fontFamily: FONT.title, fontWeight: 800, fontSize: 96, lineHeight: 1}}>
          {virgule(note)}<span style={{fontSize: 40, color: C.muted}}>/10</span>
        </div>
        <div style={{fontFamily: FONT.body, fontWeight: 700, fontSize: 28, color: C.white, lineHeight: 1.25}}>
          note presse<br /><span style={{opacity: 0.75}}>{p.nnotes} notes · {p.ntests} tests</span>
        </div>
      </div>
    </div>
  );
};

const Duel: React.FC<{u: Usage; cher: Produit; malin: Produit}> = ({u, cher, malin}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const titre = spring({frame: f, fps, config: {damping: 14}});
  const c1 = spring({frame: f - 2, fps, config: {damping: 13}});
  const c2 = spring({frame: f - 8, fps, config: {damping: 13}});
  const revele = interpolate(f, [110, 150], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const vd = spring({frame: f - 160, fps, config: {damping: 12}});
  const masc = spring({frame: f - 20, fps, config: {damping: 12}});
  const sortie = interpolate(f, [DUEL - 10, DUEL], [1, 0], {extrapolateLeft: 'clamp'});
  // le moins cher à gauche quand il est aussi le mieux classé, sinon le plus cher à gauche
  return (
    <AbsoluteFill style={{opacity: sortie}}>
      <div style={{position: 'absolute', left: 60, top: 90, opacity: titre}}>
        <Pastille taille={u.label.length > 22 ? 24 : 30}>Top 10 Geek · {u.label}</Pastille>
      </div>
      <div style={{position: 'absolute', left: 60, right: 60, top: 190, fontFamily: FONT.title, fontWeight: 800, fontSize: 104, lineHeight: 1.0, color: C.white,
        letterSpacing: -2, transform: `translateY(${(1 - titre) * -40}px)`, opacity: titre}}>
        {accroche(cher, malin)}<br /><span style={{color: C.highlight}}>pour une meilleure note ?</span>
      </div>
      <Carte p={cher} x={50} entree={c1} revele={revele} gagne={false} etiquette="le plus cher" />
      <Carte p={malin} x={575} entree={c2} revele={revele} gagne etiquette="le moins cher" />
      <div style={{position: 'absolute', left: 505, top: 860, width: 70, textAlign: 'center', fontFamily: FONT.title, fontWeight: 800, fontSize: 64, color: C.white, opacity: c2}}>vs</div>
      <Img src={staticFile(`assets/img/${u.mascotte}.webp`)} style={{position: 'absolute', right: 20, bottom: 40, height: 380,
        transform: `translateY(${(1 - masc) * 400}px)`, filter: 'drop-shadow(0 8px 18px rgba(0,0,0,.5))'}} />
      <div style={{position: 'absolute', left: 60, width: 640, top: 1470, transform: `scale(${vd})`, transformOrigin: 'left center'}}>
        <div style={{display: 'inline-block', background: C.highlight, color: C.ink, fontFamily: FONT.title, fontWeight: 800, fontSize: 56, lineHeight: 1.08,
          padding: '18px 30px', borderRadius: 20, transform: 'rotate(-2deg)'}}>
          Verdict de la presse :<br />{verdict(cher, malin)}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Top3: React.FC<{u: Usage}> = ({u}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = spring({frame: f, fps, config: {damping: 14}});
  const sortie = interpolate(f, [TOP - 10, TOP], [1, 0], {extrapolateLeft: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: sortie}}>
      <div style={{position: 'absolute', left: 60, right: 60, top: 110, opacity: t}}>
        <Pastille fond={C.white} couleur={C.ink}>Et le podium ?</Pastille>
        <div style={{fontFamily: FONT.title, fontWeight: 800, fontSize: 88, lineHeight: 1.02, color: C.white, marginTop: 28, letterSpacing: -2}}>{u.titre3.replace(/ en 2026$/, '')}</div>
        <div style={{fontFamily: FONT.mono, fontWeight: 500, fontSize: 28, color: C.white, opacity: 0.7, marginTop: 14}}>selon les tests de la presse</div>
      </div>
      {u.top.slice(0, 3).map((p, i) => {
        const e = spring({frame: f - 12 - i * 10, fps, config: {damping: 14}});
        return (
          <div key={p.id} style={{position: 'absolute', left: 60, right: 60, top: 560 + i * 330, height: 290, background: C.white, borderRadius: 28,
            display: 'flex', alignItems: 'center', gap: 26, padding: '0 30px', transform: `translateX(${(1 - e) * 1100}px)`}}>
            <div style={{fontFamily: FONT.title, fontWeight: 800, fontSize: 120, color: sansVert(u.couleur), width: 90, textAlign: 'center'}}>{p.rang}</div>
            <div style={{width: 230, height: 230, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              {p.img ? <Img src={staticFile(p.img)} style={{maxWidth: 230, maxHeight: 230, objectFit: 'contain'}} /> : null}
            </div>
            <div style={{flex: 1}}>
              <div style={{fontFamily: FONT.title, fontWeight: 800, fontSize: 48, lineHeight: 1.05, color: C.ink, letterSpacing: -1}}>{p.nom}</div>
              <div style={{fontFamily: FONT.body, fontWeight: 700, fontSize: 30, color: C.muted, marginTop: 10}}>
                {p.note !== null ? <><span style={{color: C.ink, fontSize: 44, fontWeight: 800}}>{virgule(p.note)}</span>/10 · {p.nnotes} notes</> : 'testé, sans note'}
                {p.prix ? ` · env. ${p.prix}` : ''}
              </div>
            </div>
          </div>
        );
      })}
      <Img src={staticFile(`assets/img/${u.mascotte}.webp`)} style={{position: 'absolute', right: 30, bottom: 30, height: 300, opacity: t,
        filter: 'drop-shadow(0 8px 18px rgba(0,0,0,.5))'}} />
    </AbsoluteFill>
  );
};

const Fin: React.FC<{u: Usage}> = ({u}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f, fps, config: {damping: 13}});
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 60, right: 60, top: 200, opacity: s, transform: `translateY(${(1 - s) * 60}px)`}}>
        <Pastille>Les 10 en détail</Pastille>
        <div style={{fontFamily: FONT.title, fontWeight: 800, fontSize: 104, lineHeight: 1.03, color: C.white, marginTop: 36, letterSpacing: -2}}>
          Tous les tests,<br />résumés<br />pour vous.
        </div>
        <div style={{fontFamily: FONT.body, fontWeight: 700, fontSize: 46, lineHeight: 1.25, color: C.white, marginTop: 40}}>
          Retrouvez-nous sur <span style={{color: C.highlight}}>top10geek.fr</span><br />pour en savoir plus.
        </div>
        <div style={{fontFamily: FONT.mono, fontWeight: 500, fontSize: 32, color: C.white, opacity: 0.75, marginTop: 22}}>top10geek.fr/{u.famille}/{u.slug}</div>
      </div>
      <Img src={staticFile(`assets/img/${u.mascotte}.webp`)} style={{position: 'absolute', right: 40, bottom: 150, height: 720, transform: `scale(${s})`, transformOrigin: 'bottom'}} />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: 60, fontFamily: FONT.body, fontWeight: 600, fontSize: 24, color: C.white, opacity: 0.7}}>
        Notes presse sur 10 : moyenne des tests publiés, sources sur le site. Prix indicatifs, {u.prixDate}.
      </div>
    </AbsoluteFill>
  );
};

export const TopDuel: React.FC<{usage: Usage}> = ({usage}) => {
  attendreLesPolices();
  const d = choisirDuel(usage);
  return (
    <AbsoluteFill>
      <Fond couleur={usage.couleur} />
      {d ? <Sequence from={0} durationInFrames={DUEL}><Duel u={usage} cher={d.cher} malin={d.malin} /></Sequence> : null}
      <Sequence from={d ? DUEL : 0} durationInFrames={TOP}><Top3 u={usage} /></Sequence>
      <Sequence from={(d ? DUEL : 0) + TOP} durationInFrames={FIN}><Fin u={usage} /></Sequence>
    </AbsoluteFill>
  );
};
