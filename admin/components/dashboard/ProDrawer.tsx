'use client'

import { useState, useMemo, useEffect } from 'react'
import { useDashboard } from '@/contexts/DashboardContext'
import { fetchPro, upsertPro, deletePro } from '@/lib/dashboard'
import { DrawerTabs, FieldRow, SectionHeader } from './DashboardUI'
import { fetchSuperEvents, type SuperEvent } from '@/lib/nds'
import { grouperOperations } from '@/lib/operations'
import { OngletOperationsSA, ONGLETS_FICHE } from '@/components/operations/BlocsOperations'
import type { FlowinPro } from '@/lib/types'
import ActionsFichePro from './ActionsFichePro'
import DroitsPro from './DroitsPro'
import BonsFacturesPro from './BonsFacturesPro'
import { supabase } from '@/lib/supabase'
import { Ico } from '@/lib/proicons'

import { libelleSecteur } from '@/lib/proCreation'
/* Libelles de l onglet Infos : les memes que ceux que le pro remplit dans /pro/compte « Mon entreprise ». */
type ChampPro = { k: keyof FlowinPro; l: string; type?: 'number' | 'date' }
const CHAMPS_ETABLISSEMENT: ChampPro[] = [
  { k: 'nom', l: 'Établissement' }, { k: 'secteur', l: 'Secteur' }, { k: 'adresse', l: 'Adresse' },
  { k: 'code_postal', l: 'Code postal' }, { k: 'ville', l: 'Ville' }, { k: 'siret', l: 'SIRET' },
]
const CHAMPS_ENTREPRISE: ChampPro[] = [
  { k: 'nom_commercial', l: 'Nom commercial (enseigne)' }, { k: 'forme_juridique', l: 'Forme juridique' },
  { k: 'siren', l: 'SIREN' }, { k: 'code_naf', l: 'Code NAF' }, { k: 'activite_naf', l: 'Activité' },
  { k: 'produits_services', l: 'Produits et services' }, { k: 'nb_points_vente', l: 'Nombre de points de vente', type: 'number' },
  { k: 'date_creation_entreprise', l: 'Date de création', type: 'date' },
]
const CHAMPS_CONTACT: ChampPro[] = [
  { k: 'contact', l: 'Nom du contact' }, { k: 'role_contact', l: 'Fonction' }, { k: 'email', l: 'Email' }, { k: 'tel', l: 'Téléphone' },
]
const NR = <span className="sa-muted">Non renseigné</span>
const ou = (v: unknown) => (v === null || v === undefined || String(v).trim() === '' ? NR : String(v))

/** RIB du pro : seulement « renseigné ou non » et les derniers caracteres, jamais l IBAN entier. */
function RibPro({ proId }: { proId: string }) {
  const [etat, setEtat] = useState<'charge' | 'oui' | 'non' | 'ko'>('charge')
  const [fin, setFin] = useState('')
  useEffect(() => {
    let on = true
    setEtat('charge'); setFin('')
    supabase.from('pros_rib').select('iban_masque').eq('pro_id', proId).maybeSingle().then(({ data, error }) => {
      if (!on) return
      if (error) { setEtat('ko'); return }
      if (!data) { setEtat('non'); return }
      setFin(String((data as { iban_masque: string | null }).iban_masque ?? '').replace(/[^A-Za-z0-9]/g, '').slice(-4))
      setEtat('oui')
    })
    return () => { on = false }
  }, [proId])
  return (
    <FieldRow label="RIB" value={
      etat === 'charge' ? '…'
        : etat === 'ko' ? <span className="sa-muted">Lecture impossible</span>
        : etat === 'non' ? NR
        : <span data-rib>Renseigné{fin ? ` (se termine par ${fin})` : ''}</span>
    } />
  )
}

export default function ProDrawer() {
  const { drawer, closeDrawer, setDrawerTab, pros, setPros, events, openDrawer } = useDashboard()
  const [edit, setEdit] = useState(drawer.edit)
  const [form, setForm] = useState<Partial<FlowinPro>>({})
  const [saving, setSaving] = useState(false)
  const [erreur, setErreur] = useState('')
  useEffect(() => { setErreur('') }, [drawer.id])
  /* Noms des super events, pour grouper les stations. Un pro peut en avoir 33
     reparties sur plusieurs operations : a plat, la liste est illisible. */
  const [supers, setSupers] = useState<SuperEvent[]>([])
  useEffect(() => { fetchSuperEvents().then(setSupers) }, [])

  const pListe = useMemo(() => pros.find(x => x.id === drawer.id), [pros, drawer.id])
  /* Pro absent de la liste chargée : lecture directe avec le jeton SA. */
  const [pDirect, setPDirect] = useState<FlowinPro | null>(null)
  const [pRecherche, setPRecherche] = useState(false)
  useEffect(() => {
    setPDirect(null)
    if (!drawer.id || pListe) return
    let on = true
    setPRecherche(true)
    fetchPro(drawer.id).then(r => { if (on) { setPDirect(r); setPRecherche(false) } })
    return () => { on = false }
  }, [drawer.id, pListe])
  const p = pListe ?? pDirect ?? undefined

  if (!p) return (
    <div className="sa-drawer-empty">
      <button className="sa-drawer-close" onClick={closeDrawer}>×</button>
      <div>{pRecherche ? 'Chargement de la fiche…' : 'Pro introuvable'}</div>
    </div>
  )

  const proEvents = events.filter(e => e.pro_id === p.id)
  const liveEvents = proEvents.filter(e => e.status === 'live')

  function enterEdit() { setForm({ ...p }); setEdit(true) }

  function ff(k: keyof FlowinPro) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(prev => ({ ...prev, [k]: e.target.value }))
  }

  async function save() {
    setSaving(true); setErreur('')
    /* Nombre et date : une saisie vide part en « vide » (null), jamais en texte. */
    const nb = parseInt(String(form.nb_points_vente ?? ''), 10)
    const envoi = { ...form, id: p.id, nb_points_vente: nb > 0 ? nb : null, date_creation_entreprise: form.date_creation_entreprise || null }
    const ok = await upsertPro(envoi)
    setSaving(false)
    if (!ok) { setErreur('Enregistrement impossible. Rien n’a été modifié.'); return }
    setPros(pros.map(x => x.id === p.id ? { ...x, ...envoi } as FlowinPro : x))
    setEdit(false)
  }

  async function del() {
    if (!confirm(`Supprimer le pro « ${p.nom} » ?`)) return
    setErreur('')
    const ok = await deletePro(p.id)
    /* La fiche ne quitte la liste que si la base l a vraiment supprimee. */
    if (!ok) { setErreur('Suppression impossible : ce pro est toujours enregistré.'); return }
    setPros(pros.filter(x => x.id !== p.id))
    closeDrawer()
  }

  /* RIEN A PLAT (Romain, handoff du 14/09). Les six onglets partent de la
     liste des events du pro et affichent un bloc par operation -- super event
     ou event autonome -- trie par date decroissante. Ils ne sont plus delegues
     a PartenaireDrawer, qui filtrait sur UNE fiche partenaire (Charvolin :
     « 0 lot » a cote de « 5 stations »). Ils existent donc pour tous les pros,
     avec ou sans fiche commerce. */
  const operations = grouperOperations(proEvents, supers)
  const nbStations = operations.reduce((n, o) => n + o.stations.length, 0)
  /* Memes onglets que la fiche partenaire rattachee (ONGLETS_FICHE, famille J). */
  /* Onglet « Droits » : ce que le pro peut faire dans son espace (sql/06-droits-pro.sql). */
  const tabs = ONGLETS_FICHE.map(t => ({ id: t.id, label: t.label, badge: t.id === 'events' ? nbStations : undefined })).concat([{ id: 'droits', label: 'Droits', badge: undefined }])
  const ongletActif = ONGLETS_FICHE.find(t => t.id === drawer.tab)?.onglet

  const initials = p.nom.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <>
      <div className="sa-drawer-h">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="sa-avatar">{initials}</div>
          <div>
            <div className="sa-drawer-title"><Ico k="building" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />{p.nom}</div>
            <div className="sa-drawer-sub">{p.ville} · {libelleSecteur(p.secteur, p.tags)}</div>
          </div>
        </div>
        <button className="sa-drawer-close" onClick={closeDrawer}>×</button>
      </div>

      {p.partenaire_id && (
        <div
          onClick={() => openDrawer('partenaire', p.partenaire_id as string, 'infos')}
          style={{ margin: '0 20px 14px', background: 'var(--sa-subtle)', border: '1px solid var(--sa-border)', borderRadius: 10, padding: '10px 14px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <span style={{ fontSize: 12.5, fontWeight: 700 }}><Ico k="handshake" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Fiche partenaire liée — logo, kit com, billets, facture</span>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--sa-accent)' }}>Ouvrir →</span>
        </div>
      )}

      {/* Telephone : zones tactiles de 44 px, onglets en carrousel sans texte coupe, pas de defilement lateral du contenu. */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media (max-width: 640px) {
          .sa-drawer .sa-drawer-tabs { scroll-snap-type: x proximity; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
          .sa-drawer .sa-drawer-tab { min-height: 44px; white-space: nowrap; flex-shrink: 0; scroll-snap-align: start; }
          .sa-drawer .sa-btn, .sa-drawer .sa-drawer-close { min-height: 44px; min-width: 44px; display: inline-flex; align-items: center; justify-content: center; }
          .sa-drawer .sa-drawer-body { overflow-x: hidden; }
          .sa-drawer .sa-field-row { flex-direction: column; gap: 2px; }
          .sa-drawer .sa-field-label { width: auto; }
          .sa-drawer .sa-field-value { font-size: 14px; }
        }
      ` }} />
      <ActionsFichePro pro={p} />

      <DrawerTabs tabs={tabs} active={drawer.tab} onSelect={setDrawerTab} />

      <div className="sa-drawer-body">
        {drawer.tab === 'infos' && !edit && (
          <>
            <FieldRow label="Établissement" value={<strong>{p.nom}</strong>} />
            <FieldRow label="Secteur" value={ou(libelleSecteur(p.secteur, p.tags))} />
            <FieldRow label="Adresse" value={ou(p.adresse)} />
            <FieldRow label="Code postal" value={ou(p.code_postal)} />
            <FieldRow label="Ville" value={ou(p.ville)} />
            <FieldRow label="SIRET" value={p.siret ? <code className="sa-code">{p.siret}</code> : NR} />
            <SectionHeader>Fiche entreprise</SectionHeader>
            {CHAMPS_ENTREPRISE.map(c => (
              <FieldRow key={c.k} label={c.l} value={c.type === 'date' && p[c.k] ? new Date(`${String(p[c.k]).slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR') : ou(p[c.k])} />
            ))}
            <RibPro proId={p.id} />
            <SectionHeader>Contact</SectionHeader>
            <FieldRow label="Nom du contact" value={ou(p.contact)} />
            <FieldRow label="Fonction" value={ou(p.role_contact)} />
            <FieldRow label="Email" value={p.email ? <a href={`mailto:${p.email}`}>{p.email}</a> : NR} />
            <FieldRow label="Téléphone" value={p.tel ? <a href={`tel:${p.tel}`}>{p.tel}</a> : NR} />
            <SectionHeader>Notes</SectionHeader>
            <div className="sa-text-block">{p.notes || NR}</div>
          </>
        )}

        {drawer.tab === 'infos' && edit && (
          <>
            <div className="sa-alert" style={{ background: 'rgba(59,92,196,.08)', border: '1px solid rgba(59,92,196,.2)', color: '#3B5CC4' }}><Ico k="edit" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Mode édition</div>
            {([['', CHAMPS_ETABLISSEMENT], ['Fiche entreprise', CHAMPS_ENTREPRISE], ['Contact', CHAMPS_CONTACT]] as [string, ChampPro[]][]).map(([t, champs]) => (
              <div key={t}>
                {t && <SectionHeader>{t}</SectionHeader>}
                {champs.map(c => (
                  <div key={c.k} className="sa-field">
                    <label className="sa-label">{c.l}</label>
                    <input className="sa-input" type={c.type ?? 'text'} value={String(form[c.k] ?? '')} onChange={ff(c.k)} />
                  </div>
                ))}
              </div>
            ))}
            <div className="sa-field">
              <label className="sa-label">Notes</label>
              <textarea className="sa-input" rows={3} value={form.notes ?? ''} onChange={ff('notes')} />
            </div>
          </>
        )}

        {drawer.tab === 'droits' && <DroitsPro pro={p} />}
        {drawer.tab === 'events' && liveEvents.length > 0 && (
          <div className="sa-alert live">{liveEvents.length} event{liveEvents.length > 1 ? 's' : ''} en cours</div>
        )}
        {drawer.tab === 'qrliens' && (
          <p className="sa-muted" style={{ fontSize: 11.5, marginBottom: 14 }}>
            Généré et publié par vous — le pro n&apos;y accède qu&apos;une fois « Publié » activé.
          </p>
        )}
        {drawer.tab === 'c-contrat' && <BonsFacturesPro proId={p.id} />}
        {ongletActif && drawer.tab !== 'c-contrat' && (
          <OngletOperationsSA
            proId={p.id}
            onglet={ongletActif}
            onStation={id => openDrawer('event', id, 'stats')}
          />
        )}

      </div>

      {erreur && <div role="alert" data-erreur-pro style={{ margin: '0 20px 8px', padding: '9px 12px', borderRadius: 8, background: 'rgba(245,158,11,.13)', color: '#B45309', fontSize: 13, fontWeight: 700 }}>{erreur}</div>}
      <div className="sa-drawer-footer">
        {edit ? (
          <>
            <button className="sa-btn danger-ghost" onClick={del}><Ico k="trash" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Supprimer</button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="sa-btn" onClick={() => setEdit(false)}>Annuler</button>
              <button className="sa-btn primary" onClick={save} disabled={saving}>{saving ? '…' : '✓ Enregistrer'}</button>
            </div>
          </>
        ) : (
          <>
            <button className="sa-btn danger-ghost" onClick={del}><Ico k="trash" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Supprimer</button>
            <button className="sa-btn primary" onClick={enterEdit}><Ico k="edit" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Éditer</button>
          </>
        )}
      </div>
    </>
  )
}

