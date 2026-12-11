'use client'

/**
 * COMMERCIAL › DIFFUSION (09/12/2026) : e-mail « <Prénom>, ton compte Flowin est prêt » + PDF personnel,
 * pour les participants d'un événement. Liste, aperçu, PDF, puis envoi par paquets (11/12/2026).
 * ENVOI : la fonction supabase/functions/envoi-compte-pret décide de tout (qui reçoit, quoi, garde-fou). Tant
 * qu'elle ne répond pas « actif » (secret posé par Romain), le bouton reste verrouillé. La page ne fait
 * qu'enchaîner des appels de 20 e-mails au plus, jusqu'à la taille du paquet choisi, avec arrêt possible.
 * Données lues dans le navigateur avec la session SA.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { PageHeader } from '@/components/dashboard/DashboardUI'
import SessionSAExpiree from '@/components/dashboard/SessionSAExpiree'
import { fetchCrmProDetail } from '@/lib/crmPro'
import {
  trierDestinataires, htmlEmail, pdfCompte, objetEmail, lienCompte, nomPdf, type Tri,
  PRO_ORGANISATEUR, NOM_EVENEMENT, JETON_APERCU, EXPEDITEUR, CAMPAGNE_COMPTE_PRET,
} from '@/lib/compteParticipant'
import { appelerEnvoi, TAILLES_PAQUET, type ReponseEnvoi, type EtatEnvoi } from '@/lib/envoiComptePret'

const PAR_PAGE = 6
type Vue = 'liste' | 'email' | 'pdf'

/* eslint-disable @typescript-eslint/no-explicit-any */
async function chargerJsPdf(): Promise<any> {
  const w = window as any
  if (!w.jspdf?.jsPDF) {
    await new Promise<void>((ok, ko) => {
      const s = document.createElement('script')
      s.src = '/nds/vendor/jspdf.umd.min.js'; s.onload = () => ok(); s.onerror = () => ko(new Error('PDF indisponible'))
      document.head.appendChild(s)
    })
  }
  return w.jspdf.jsPDF
}

export default function Page() {
  const [tri, setTri] = useState<Tri | null>(null)
  const [erreur, setErreur] = useState('')
  const [sansSession, setSansSession] = useState(false)
  const [vue, setVue] = useState<Vue>('liste')
  const [page, setPage] = useState(0)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const [qrSvg, setQrSvg] = useState('')
  const [pdfMsg, setPdfMsg] = useState('')
  /* Envoi par paquets */
  const [fn, setFn] = useState<ReponseEnvoi | null>(null)
  const [etat, setEtat] = useState<EtatEnvoi | null>(null)
  const [taille, setTaille] = useState<number>(TAILLES_PAQUET[0])
  const [confirme, setConfirme] = useState(false)
  const [cours, setCours] = useState<{ total: number; envoyes: number; erreurs: number } | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [bilan, setBilan] = useState('')
  const arret = useRef(false)

  useEffect(() => {
    fetchCrmProDetail(PRO_ORGANISATEUR, { sa: true }).then(r => {
      if (r.sansSession) { setSansSession(true); return }
      if (r.erreur) { setErreur(r.erreur); return }
      setTri(trierDestinataires(r.contacts))
    }).catch(e => setErreur(String(e?.message ?? e)))
  }, [])

  const retenus = useMemo(() => tri?.retenus ?? [], [tri])
  const ids = useMemo(() => retenus.map(x => x.joueur_id), [retenus])

  /* État de la fonction d'envoi (mode à blanc : rien ne part). */
  useEffect(() => {
    if (!tri) return
    let vivant = true
    appelerEnvoi(CAMPAGNE_COMPTE_PRET, 'etat', ids).then(r => { if (vivant) { setFn(r); setEtat(r.etat ?? null) } })
    return () => { vivant = false }
  }, [tri, ids])

  const actif = !!fn && fn.ok && fn.actif && !!etat
  const restants = etat ? etat.a_envoyer : 0
  const aEnvoyer = Math.min(taille, restants)
  /* Nom de l'événement : celui de la base dès que la fonction répond, sinon celui de l'aperçu. */
  const ev = etat && etat.nom_evenement && etat.liaison ? { nom: etat.nom_evenement, liaison: etat.liaison } : null

  async function envoyerPaquet() {
    const total = aEnvoyer
    if (!actif || total <= 0 || enCours) return
    setConfirme(false); setBilan(''); arret.current = false; setEnCours(true)
    let envoyes = 0, erreurs = 0, fin = ''
    setCours({ total, envoyes, erreurs })
    while (envoyes + erreurs < total) {
      if (arret.current) { fin = 'Arrêté'; break }
      const r = await appelerEnvoi(CAMPAGNE_COMPTE_PRET, 'envoyer', ids, Math.min(fn?.lot || 20, total - envoyes - erreurs))
      if (r.etat) setEtat(r.etat)
      envoyes += r.envoyes; erreurs += r.erreurs
      setCours({ total, envoyes, erreurs })
      if (!r.ok) { fin = 'Interrompu : ' + (r.raison || 'fonction indisponible'); break }
      if (r.plafond) { fin = 'Plafond du jour atteint'; break }
      if (r.skipped) { fin = 'Interrompu : ' + (r.raison || 'envoi désactivé'); setFn(r); break }
      if (r.envoyes + r.erreurs === 0) break
    }
    setBilan(`${fin || 'Paquet terminé'} : ${envoyes} ${envoyes > 1 ? 'envoyés' : 'envoyé'}${erreurs ? `, ${erreurs} ${erreurs > 1 ? 'erreurs' : 'erreur'}` : ''}.`)
    setEnCours(false)
  }

  async function envoyerTest() {
    if (!actif || enCours) return
    setEnCours(true); setBilan(''); setCours(null)
    const r = await appelerEnvoi(CAMPAGNE_COMPTE_PRET, 'test', ids)
    setBilan(r.ok && r.envoyes === 1 ? 'Test envoyé à la boîte Flowin.' : 'Test non envoyé' + (r.raison ? ' : ' + r.raison : '.'))
    setEnCours(false)
  }
  const filtres = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? retenus.filter(d => (d.prenom + ' ' + d.nom + ' ' + d.email + ' ' + d.tel).toLowerCase().indexOf(t) >= 0) : retenus
  }, [retenus, q])
  const nbPages = Math.max(1, Math.ceil(filtres.length / PAR_PAGE))
  const pageSure = Math.min(page, nbPages - 1)
  const visibles = filtres.slice(pageSure * PAR_PAGE, pageSure * PAR_PAGE + PAR_PAGE)
  const d = retenus[Math.min(sel, Math.max(0, retenus.length - 1))]
  const url = lienCompte(JETON_APERCU)

  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1B3A5C', light: '#ffffff' } }).then(setQrSvg).catch(() => setQrSvg(''))
  }, [url])

  const ouvrir = (joueurId: string, v: Vue) => { const i = retenus.findIndex(x => x.joueur_id === joueurId); if (i >= 0) { setSel(i); setVue(v) } }

  async function telechargerPdf() {
    if (!d) return
    setPdfMsg('')
    try {
      const J = await chargerJsPdf()
      const qr = QRCode.create(url, { errorCorrectionLevel: 'M' })
      const buf = pdfCompte(J, d, url, { size: qr.modules.size, get: (x, y) => !!qr.modules.get(y, x) }, true)
      const lien = URL.createObjectURL(new Blob([buf], { type: 'application/pdf' }))
      const a = document.createElement('a'); a.href = lien; a.download = nomPdf
      document.body.appendChild(a); a.click(); document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(lien), 2000)
    } catch (e) { setPdfMsg(e instanceof Error ? e.message : 'PDF indisponible') }
  }

  const pastille = (cle: string, n: number, t: string, fond: string, coul: string) => (
    <span data-compteur={cle} style={{ flex: 1, minWidth: 0, textAlign: 'center', padding: '8px 4px', borderRadius: 14, background: fond, color: coul, fontSize: 12.5, lineHeight: 1.2 }}>
      <b style={{ display: 'block', fontSize: 18 }}>{n}</b>{t}
    </span>
  )
  const pct = cours && cours.total > 0 ? Math.min(100, Math.round(((cours.envoyes + cours.erreurs) / cours.total) * 100)) : 0
  const onglet = (v: Vue, t: string) => (
    <button type="button" onClick={() => setVue(v)} aria-pressed={vue === v} data-onglet={v}
      style={{ flex: 1, minHeight: 44, borderRadius: 22, border: 'none', fontWeight: 800, fontSize: 14, cursor: 'pointer', background: vue === v ? '#1B3A5C' : '#EEE9E2', color: vue === v ? '#fff' : '#1B3A5C' }}>{t}</button>
  )
  const fleche = (t: string, onClick: () => void, off: boolean, label: string) => (
    <button type="button" onClick={onClick} disabled={off} aria-label={label}
      style={{ width: 44, height: 44, borderRadius: 22, border: '1.5px solid #E2DED8', background: '#fff', fontSize: 18, fontWeight: 800, color: off ? '#C9C3BA' : '#1B3A5C', cursor: off ? 'default' : 'pointer' }}>{t}</button>
  )
  const navDest = d && (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
      {fleche('‹', () => setSel(Math.max(0, sel - 1)), sel <= 0, 'Destinataire précédent')}
      <div style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
        <div style={{ fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{`${d.prenom} ${d.nom}`.trim()}</div>
        <div style={{ fontSize: 12, color: '#5B6B7C' }}>{sel + 1} / {retenus.length}</div>
      </div>
      {fleche('›', () => setSel(Math.min(retenus.length - 1, sel + 1)), sel >= retenus.length - 1, 'Destinataire suivant')}
    </div>
  )

  return (
    <div data-page="diffusion-compte" style={{ maxWidth: 720 }}>
      <PageHeader title="Diffusion" subtitle={`« Ton compte Flowin est prêt » · ${ev ? ev.nom : NOM_EVENEMENT}`} />

      {sansSession && <SessionSAExpiree />}
      {erreur && <div role="alert" className="sa-alert warn texte" style={{ marginBottom: 12 }}>Liste indisponible : {erreur}</div>}
      {!tri && !erreur && !sansSession && <div style={{ padding: 20, color: '#5B6B7C' }}>Chargement des participants…</div>}

      {tri && (<>
        <div data-decompte style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <span style={{ padding: '8px 14px', borderRadius: 18, background: '#1B3A5C', color: '#fff', fontWeight: 800 }}>{retenus.length} destinataires</span>
          <span style={{ padding: '8px 12px', borderRadius: 18, background: '#EEE9E2', fontSize: 13 }}>{tri.total} participants</span>
          <span style={{ padding: '8px 12px', borderRadius: 18, background: '#EEE9E2', fontSize: 13 }}>{tri.sansConsentement} sans consentement</span>
          <span style={{ padding: '8px 12px', borderRadius: 18, background: '#EEE9E2', fontSize: 13 }}>{tri.sansEmail} sans e-mail</span>
          <span style={{ padding: '8px 12px', borderRadius: 18, background: '#EEE9E2', fontSize: 13 }}>{tri.tests.length} test</span>
          {tri.doublons > 0 && <span style={{ padding: '8px 12px', borderRadius: 18, background: '#EEE9E2', fontSize: 13 }}>{tri.doublons} doublons</span>}
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          {onglet('liste', 'Destinataires')}{onglet('email', 'E-mail')}{onglet('pdf', 'PDF')}
        </div>

        {vue === 'liste' && (
          <div data-vue="liste">
            <input value={q} onChange={e => { setQ(e.target.value); setPage(0) }} placeholder="Rechercher" aria-label="Rechercher un destinataire"
              style={{ width: '100%', boxSizing: 'border-box', minHeight: 44, borderRadius: 12, border: '1.5px solid #E2DED8', padding: '0 14px', fontSize: 15, marginBottom: 10 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {visibles.map(x => (
                <button key={x.joueur_id} type="button" onClick={() => ouvrir(x.joueur_id, 'email')} data-destinataire
                  style={{ textAlign: 'left', background: '#fff', border: '1px solid #E2DED8', borderRadius: 14, padding: '10px 14px', cursor: 'pointer', minHeight: 44 }}>
                  <div style={{ fontWeight: 800, color: '#1B3A5C' }}>{`${x.prenom} ${x.nom}`.trim()}</div>
                  <div style={{ fontSize: 13, color: '#5B6B7C', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.email}{x.tel ? ' · ' + x.tel : ''}</div>
                </button>
              ))}
              {!visibles.length && <div style={{ padding: 16, color: '#5B6B7C' }}>Aucun destinataire.</div>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 10 }}>
              {fleche('‹', () => setPage(Math.max(0, pageSure - 1)), pageSure <= 0, 'Page précédente')}
              <span style={{ fontSize: 13, color: '#5B6B7C' }}>{pageSure + 1} / {nbPages}</span>
              {fleche('›', () => setPage(Math.min(nbPages - 1, pageSure + 1)), pageSure >= nbPages - 1, 'Page suivante')}
            </div>
          </div>
        )}

        {vue === 'email' && d && (
          <div data-vue="email">
            {navDest}
            <div style={{ fontSize: 13, color: '#5B6B7C', lineHeight: 1.5, background: '#fff', border: '1px solid #E2DED8', borderRadius: '14px 14px 0 0', padding: '10px 14px' }}>
              <div><b style={{ color: '#1B3A5C' }}>De</b> {EXPEDITEUR}</div>
              <div><b style={{ color: '#1B3A5C' }}>À</b> {d.email}</div>
              <div data-objet><b style={{ color: '#1B3A5C' }}>Objet</b> {objetEmail(d)}</div>
            </div>
            <iframe title="Aperçu de l'e-mail" srcDoc={htmlEmail(d, JETON_APERCU, ev, fn ? fn.pdf !== false : true)} sandbox=""
              style={{ width: '100%', height: 560, border: '1px solid #E2DED8', borderTop: 'none', borderRadius: '0 0 14px 14px', background: '#F6F3EE', display: 'block' }} />
          </div>
        )}

        {vue === 'pdf' && d && (
          <div data-vue="pdf">
            {navDest}
            <div style={{ background: '#fff', border: '1px solid #E2DED8', borderRadius: 14, padding: 18, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              <div aria-hidden="true" style={{ width: 132, height: 132, flex: 'none' }} dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <div style={{ flex: 1, minWidth: 160, fontSize: 14, lineHeight: 1.5 }}>
                <div style={{ fontWeight: 800, color: '#1B3A5C' }}>{`${d.prenom} ${d.nom}`.trim()}</div>
                <div style={{ color: '#5B6B7C' }}>{d.email}</div>
                <div style={{ color: '#C2410C', fontWeight: 700, marginTop: 6 }}>Aperçu : le lien personnel (30 jours) est créé à l&apos;envoi.</div>
              </div>
            </div>
            <button type="button" onClick={telechargerPdf} data-pdf
              style={{ marginTop: 12, width: '100%', minHeight: 48, borderRadius: 24, border: 'none', background: '#EA580C', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>Télécharger le PDF</button>
            {pdfMsg && <div role="alert" style={{ color: '#B91C1C', marginTop: 8 }}>{pdfMsg}</div>}
          </div>
        )}

        <div data-envoi data-envoi-etat={!fn ? 'attente' : actif ? 'actif' : 'verrouille'} style={{ marginTop: 18, borderTop: '1px solid #E2DED8', paddingTop: 14 }}>
          {!actif && (<>
            <button type="button" disabled aria-disabled="true" data-envoi-verrouille
              style={{ width: '100%', minHeight: 52, borderRadius: 26, border: '1.5px dashed #9AA5B1', background: '#EEF0F3', color: '#5B6B7C', fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'not-allowed' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
              Envoyer le paquet · verrouillé
            </button>
            <div data-envoi-raison style={{ fontSize: 12.5, color: '#5B6B7C', textAlign: 'center', marginTop: 8 }}>
              {!fn ? 'Vérification de l\'envoi…' : fn.sansSession ? 'Connexion Super Admin requise.' : fn.absente ? 'Fonction d\'envoi non installée.' : !fn.ok ? 'Envoi non prêt.' : `Envoi sur le go de Romain. ${restants} ${restants > 1 ? 'partiraient' : 'partirait'}.`}
            </div>
          </>)}

          {actif && etat && (<>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              {pastille('envoyes', etat.envoyes, 'envoyés', '#E7F4EC', '#17603A')}
              {pastille('restants', restants, 'restants', '#EEE9E2', '#1B3A5C')}
              {pastille('erreurs', etat.erreurs + etat.incertains, 'erreurs', etat.erreurs + etat.incertains ? '#FDECEC' : '#EEE9E2', etat.erreurs + etat.incertains ? '#B91C1C' : '#1B3A5C')}
            </div>

            {!enCours && !confirme && (<>
              <div role="group" aria-label="Taille du paquet" style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                {TAILLES_PAQUET.map(n => (
                  <button key={n} type="button" onClick={() => setTaille(n)} aria-pressed={taille === n} data-taille={n}
                    style={{ flex: 1, minHeight: 44, borderRadius: 22, border: 'none', fontWeight: 800, fontSize: 15, cursor: 'pointer', background: taille === n ? '#1B3A5C' : '#EEE9E2', color: taille === n ? '#fff' : '#1B3A5C' }}>{n}</button>
                ))}
              </div>
              <button type="button" onClick={() => setConfirme(true)} disabled={aEnvoyer <= 0} data-envoyer
                style={{ width: '100%', minHeight: 52, borderRadius: 26, border: 'none', background: aEnvoyer > 0 ? '#EA580C' : '#EEF0F3', color: aEnvoyer > 0 ? '#fff' : '#5B6B7C', fontWeight: 800, fontSize: 16, cursor: aEnvoyer > 0 ? 'pointer' : 'not-allowed' }}>
                {aEnvoyer > 0 ? `Envoyer le paquet (${aEnvoyer})` : 'Plus rien à envoyer'}
              </button>
              <button type="button" onClick={envoyerTest} data-test
                style={{ width: '100%', minHeight: 44, marginTop: 8, borderRadius: 22, border: '1.5px solid #E2DED8', background: '#fff', color: '#1B3A5C', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
                M&apos;envoyer un test
              </button>
            </>)}

            {!enCours && confirme && (
              <div role="alertdialog" aria-label="Confirmer l'envoi" data-confirmation style={{ background: '#fff', border: '1.5px solid #EA580C', borderRadius: 16, padding: 14 }}>
                <div style={{ fontWeight: 800, fontSize: 16, color: '#1B3A5C', textAlign: 'center', marginBottom: 12 }}>Envoyer {aEnvoyer} {aEnvoyer > 1 ? 'e-mails' : 'e-mail'} maintenant ?</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => setConfirme(false)} data-annuler
                    style={{ flex: 1, minHeight: 48, borderRadius: 24, border: '1.5px solid #E2DED8', background: '#fff', color: '#1B3A5C', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>Annuler</button>
                  <button type="button" onClick={envoyerPaquet} data-confirmer
                    style={{ flex: 1, minHeight: 48, borderRadius: 24, border: 'none', background: '#EA580C', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>Envoyer {aEnvoyer}</button>
                </div>
              </div>
            )}

            {enCours && cours && (
              <div data-progression>
                <div role="progressbar" aria-valuemin={0} aria-valuemax={cours.total} aria-valuenow={cours.envoyes + cours.erreurs} aria-label="Avancement du paquet"
                  style={{ height: 14, borderRadius: 7, background: '#EEE9E2', overflow: 'hidden' }}>
                  <div style={{ width: pct + '%', height: '100%', background: '#EA580C', transition: 'width .3s' }} />
                </div>
                <div data-avancement style={{ fontSize: 14, fontWeight: 700, color: '#1B3A5C', textAlign: 'center', margin: '8px 0 10px' }}>{cours.envoyes + cours.erreurs} / {cours.total}</div>
                <button type="button" onClick={() => { arret.current = true; setBilan('Arrêt après le lot en cours…') }} data-arret
                  style={{ width: '100%', minHeight: 48, borderRadius: 24, border: '1.5px solid #B91C1C', background: '#fff', color: '#B91C1C', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>Arrêter</button>
              </div>
            )}
            {enCours && !cours && <div style={{ textAlign: 'center', color: '#5B6B7C', fontSize: 14 }}>Envoi du test…</div>}
          </>)}

          {bilan && <div role="status" data-bilan style={{ fontSize: 14, fontWeight: 700, color: '#1B3A5C', textAlign: 'center', marginTop: 10 }}>{bilan}</div>}
        </div>
      </>)}
    </div>
  )
}
