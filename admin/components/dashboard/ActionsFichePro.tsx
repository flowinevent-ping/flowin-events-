'use client'

/**
 * FICHE PRO (SA) — referentiel 39, 45, 46.
 *   - « Voir son espace » : l espace pro tel que le pro le voit ;
 *   - « Écrire au pro » : email prerempli (Gmail), avec le lien de son espace
 *     et son code de validation ;
 *   - code PIN de validation en caisse, modifiable ici. Seule colonne PIN :
 *     lu et change par lib/pinCommerce.ts (table fermee depuis le 10/12/2026).
 */

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { lirePinCommerce, definirPinCommerce, MESSAGE_PIN_CONNEXION } from '@/lib/pinCommerce'
import { GMAIL_COMPOSE_BASE } from '@/lib/messaging'
import { BASE_CANONIQUE } from '@/lib/qrPermalien'
import type { FlowinPro } from '@/lib/types'
import { Ico } from '@/lib/proicons'

const BASE = BASE_CANONIQUE

export default function ActionsFichePro({ pro }: { pro: FlowinPro }) {
  const [pin, setPin] = useState<string | null>(null)
  const [saisie, setSaisie] = useState('')
  const [edition, setEdition] = useState(false)
  const [etat, setEtat] = useState<'' | 'ok' | 'ko'>('')
  const [msgPin, setMsgPin] = useState('')
  const ptId = pro.partenaire_id ?? null

  useEffect(() => {
    setPin(null); setEdition(false); setEtat(''); setMsgPin('')
    if (!ptId) return
    let vivant = true
    lirePinCommerce(ptId).then(l => {
      if (!vivant) return
      setPin(l.pin)
      setMsgPin(l.etat === 'refuse' ? MESSAGE_PIN_CONNEXION : l.etat === 'erreur' ? 'PIN non chargé' : '')
    })
    return () => { vivant = false }
  }, [ptId])

  /* Lien relatif : l espace s ouvre sur le domaine ou le Super Admin est connecte (sa session y est). */
  const espaceRelatif = `/pro?pro=${encodeURIComponent(pro.id)}`
  const espace = `${BASE}${espaceRelatif}`
  /* 09/12 : pro existant sans acces (Nook, Bergerie, Utile...) : lien a usage unique qui rattache le mot de passe
     cree a CETTE fiche (historique conserve). sql/2026-12-09-invitation-pro.sql. */
  const [invit, setInvit] = useState<{ lien: string; copie: boolean } | null>(null)
  const [invitErr, setInvitErr] = useState('')
  useEffect(() => { setInvit(null); setInvitErr('') }, [pro.id])
  async function lienCreation() {
    setInvitErr('')
    const { data, error } = await supabase.rpc('creer_invitation_pro', { p_pro_id: pro.id })
    if (error || !data) { setInvitErr(/deja son acces/i.test(error?.message ?? '') ? 'Ce pro a déjà son accès.' : /function|schema cache|PGRST202/i.test(error?.message ?? '') ? 'Installation en base à faire.' : 'Lien non créé.'); return }
    const lien = `${BASE}/pro/premiere-fois?invitation=${String(data)}`
    let copie = false
    try { await navigator.clipboard.writeText(lien); copie = true } catch { /* copie manuelle */ }
    setInvit({ lien, copie })
  }
  const lienAcces = invit?.lien ?? espace
  /* Email de bienvenue a la creation/validation d un compte pro -- avant,
     corps vide (2 lignes blanches) entre le salut et le lien. Romain
     (21/10) : « la meme chose pour les autres profils [...] a la
     generation d un nouveau compte [...] la meme chose a chaque fois » --
     meme ton que le texte de relance au gagnant (mail-gagnant.js), ecrit
     une seule fois ici, pour que ce soit toujours le meme texte quel que
     soit le pro. */
  const corps = [
    `Hey, salut${pro.contact ? ` ${pro.contact}` : ''} !`, '',
    'Bienvenue chez Flowin ! Votre espace pro est prêt : vous y retrouverez vos lots, vos gagnants, votre trafic et vos documents.', '',
    invit ? `Créez votre mot de passe (votre historique est conservé) : ${invit.lien}` : `Votre espace Flowin : ${lienAcces}`,
    ...(pin ? [`Votre code de validation des lots en caisse : ${pin}`] : []), '',
    'À bientôt !',
    'L’équipe Flowin',
    'flowinevent@gmail.com · 04 93 59 91 37',
  ].join('\n')
  const gmail = `${GMAIL_COMPOSE_BASE}${pro.email ? `&to=${encodeURIComponent(pro.email)}` : ''}&su=${encodeURIComponent(`Flowin — ${pro.nom}`)}&body=${encodeURIComponent(corps)}`

  async function enregistrer() {
    if (!ptId || !/^\d{4}$/.test(saisie)) { setMsgPin(''); setEtat('ko'); return }
    const refus = await definirPinCommerce(ptId, saisie)
    if (refus) { setMsgPin(refus); setEtat('ko'); return }
    setPin(saisie); setEdition(false); setMsgPin(''); setEtat('ok')
  }

  return (
    <div style={{ margin: '0 20px 14px', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <a className="sa-btn sm" data-voir-espace href={espaceRelatif} target="_blank" rel="noopener noreferrer"><Ico k="user" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Voir son espace</a>
      <a className="sa-btn sm" href={gmail} target="_blank" rel="noopener noreferrer"><Ico k="mail" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Écrire au pro</a>
      {!pro.auth_id && <button className="sa-btn sm" data-lien-creation onClick={lienCreation}><Ico k="link" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Lien de création du compte</button>}
      {pro.auth_id && <span className="sa-muted" style={{ fontSize: 12 }}>Accès créé</span>}
      {!pro.email && <span style={{ fontSize: 11, color: '#B45309' }}>email non renseigné</span>}
      {invitErr && <span style={{ fontSize: 12, color: '#B45309', fontWeight: 700 }}>{invitErr}</span>}
      {invit && (
        <div style={{ flexBasis: '100%', display: 'flex', gap: 6, alignItems: 'center' }}>
          <input className="sa-input" readOnly value={invit.lien} onFocus={e => e.currentTarget.select()} style={{ flex: 1, minWidth: 0, fontSize: 12 }} />
          <span style={{ fontSize: 12, color: '#2f7d4f', fontWeight: 700, whiteSpace: 'nowrap' }}>{invit.copie ? 'Copié' : 'À copier'}</span>
        </div>
      )}
      <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
        <span className="sa-muted">PIN caisse</span>
        {!ptId && <span className="sa-muted">— (pas de fiche commerce)</span>}
        {ptId && !edition && (
          <>
            {msgPin && !pin && etat !== 'ko'
              ? <span data-pin-message style={{ color: '#B45309', fontWeight: 700 }}>{msgPin}</span>
              : <code className="sa-code" style={{ letterSpacing: 3, fontWeight: 800 }}>{pin ?? '—'}</code>}
            <button className="sa-btn sm" onClick={() => { setSaisie(pin ?? ''); setEdition(true); setEtat('') }}>Modifier</button>
          </>
        )}
        {ptId && edition && (
          <>
            <input className="sa-input" style={{ width: 80, letterSpacing: 3, textAlign: 'center' }} inputMode="numeric"
              value={saisie} onChange={e => setSaisie(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="0000" />
            <button className="sa-btn sm primary" disabled={saisie.length !== 4} onClick={enregistrer}>✓</button>
            <button className="sa-btn sm" onClick={() => setEdition(false)}>✕</button>
          </>
        )}
        {etat === 'ok' && <span style={{ color: '#2f7d4f', fontWeight: 700 }}>Enregistré</span>}
        {etat === 'ko' && <span style={{ color: '#B45309', fontWeight: 700 }}>{msgPin || '4 chiffres'}</span>}
      </span>
    </div>
  )
}
