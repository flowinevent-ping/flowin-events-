'use client'

/**
 * PROFIL DES JOUEURS DU PRO : camemberts Sexe, Tranches d'âge, Ville.
 *
 * Sécurité 10/12/2026 (sql/2026-12-10-fermer-pin-et-stats-joueurs.sql) : pro_joueurs_stats n'est plus
 * exécutable sans session. La lecture se fait donc ICI, dans le navigateur, avec la session du pro (ou le
 * jeton du Super Admin qui ouvre l'espace d'un pro), et plus dans la page serveur.
 * Sans session, ou lecture refusée : un message, jamais des graphiques vides (règle du 08/12).
 *
 * `refs` : pseudonymes des joueurs à garder (ceux des stations affichées, issus de pro_participations_lignes).
 * Rendu en fragment : les cartes prennent place dans la grille de la page.
 */
import { useEffect, useState } from 'react'
import { Camembert } from '@/components/dashboard/Camembert'
import { fetchJoueursStatsPro, MESSAGE_PROFIL_CONNEXION, MESSAGE_PROFIL_REFUS, MESSAGE_PROFIL_ERREUR, type JoueursStatsPro } from '@/lib/pro'
import { CARD, MUTED } from '@/lib/proui'

const TRANCHES = ['-18', '18-25', '26-35', '36-50', '51-65', '65+']

export default function ProfilJoueursPro({ proId, refs }: { proId: string; refs: string[] }) {
  const [res, setRes] = useState<JoueursStatsPro | null>(null)
  useEffect(() => {
    let vivant = true
    setRes(null)
    fetchJoueursStatsPro(proId).then(r => { if (vivant) setRes(r) }).catch(() => { if (vivant) setRes({ joueurs: [], etat: 'erreur' }) })
    return () => { vivant = false }
  }, [proId])

  if (!res) return <div data-profil-joueurs="chargement" style={{ ...CARD, margin: 0, fontSize: 13, ...MUTED }}>Profil des joueurs : chargement…</div>
  if (res.etat !== 'ok') {
    const msg = res.etat === 'sans-session' ? MESSAGE_PROFIL_CONNEXION : res.etat === 'refuse' ? MESSAGE_PROFIL_REFUS : MESSAGE_PROFIL_ERREUR
    return (
      <div data-profil-joueurs={res.etat} style={{ ...CARD, margin: 0, borderLeft: '3px solid #C2410C' }}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>Sexe, âge, ville</div>
        <div style={{ fontSize: 13, ...MUTED, marginTop: 4 }}>{msg}</div>
        {res.etat === 'sans-session' && <a href="/pro/connexion" style={{ display: 'inline-block', marginTop: 10, background: '#C2410C', color: '#fff', borderRadius: 12, padding: '8px 14px', fontWeight: 800, fontSize: 13, textDecoration: 'none' }}>Se connecter</a>}
      </div>
    )
  }

  const garde = new Set(refs)
  const joueurs = (res.joueurs as unknown as { id: string; genre?: string | null; age_tranche?: string | null; ville?: string | null }[]).filter(j => garde.has(j.id))
  const sexeParts = [
    { valeur: 'Femmes', n: joueurs.filter(j => j.genre === 'F').length },
    { valeur: 'Hommes', n: joueurs.filter(j => j.genre === 'H').length },
  ]
  const ageParts = TRANCHES.map(t => ({ valeur: t, n: joueurs.filter(j => j.age_tranche === t).length })).filter(p => p.n > 0)
  /* Ville : 5 premières villes + « Autres » (mêmes joueurs que Sexe et Âge). */
  const villes = new Map<string, number>()
  joueurs.forEach(j => { const v = String(j.ville ?? '').trim(); if (v) villes.set(v, (villes.get(v) ?? 0) + 1) })
  const tri = Array.from(villes.entries()).sort((a, b) => b[1] - a[1])
  const villeParts = tri.slice(0, 5).map(([valeur, n]) => ({ valeur, n }))
  const autres = tri.slice(5).reduce((s, x) => s + x[1], 0)
  if (autres > 0) villeParts.push({ valeur: 'Autres', n: autres })

  return (
    <>
      <Camembert titre="Sexe" parts={sexeParts} unite="joueurs" />
      <Camembert titre="Tranches d'âge" parts={ageParts} unite="joueurs" />
      <Camembert titre="Ville" parts={villeParts} unite="joueurs" />
    </>
  )
}
