/**
 * Super events visibles par le participant (écran « Découvre le super event », 13/12/2026).
 * En cours = date_d <= aujourd'hui <= date_f ; à venir = date_d > aujourd'hui. Les dates décident
 * (le champ status n'est pas fiable). Les opérations de recette (nom commençant par TEST ou Master) sont masquées.
 */
import { supabase } from '@/lib/supabase'

export interface SuperEventListe { id: string; nom: string; date_d: string | null; date_f: string | null; etat: 'en_cours' | 'a_venir'; ville: string | null; nb: number }

export function aujourdhui(): string { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }) }

export function estMasque(nom: string): boolean { return /^\s*(test|master|gabarit)/i.test(nom || '') }

export async function chargerSuperEventsPublics(): Promise<SuperEventListe[]> {
  const j = aujourdhui()
  const se = await supabase.from('super_events').select('id,nom,date_d,date_f').gte('date_f', j).order('date_d')
  const lignes = ((se.data ?? []) as { id: string; nom: string; date_d: string | null; date_f: string | null }[]).filter(s => !estMasque(s.nom))
  if (!lignes.length) return []
  const ev = await supabase.from('events').select('id,nom,super_event_id,pro_id,adresse').in('super_event_id', lignes.map(s => s.id)).neq('status', 'pending')
  const evs = ((ev.data ?? []) as { id: string; nom: string | null; super_event_id: string; pro_id: string | null; adresse: string | null }[]).filter(e => !/^\s*(test|gabarit)/i.test(e.nom || ''))
  const proIds = Array.from(new Set(evs.map(e => e.pro_id).filter(Boolean))) as string[]
  const villes: Record<string, string> = {}
  if (proIds.length) {
    const pr = await supabase.from('pros').select('id,ville').in('id', proIds)
    ;((pr.data ?? []) as { id: string; ville: string | null }[]).forEach(p => { if (p.ville) villes[p.id] = p.ville })
  }
  return lignes.map(s => {
    const mes = evs.filter(e => e.super_event_id === s.id)
    const cnt: Record<string, number> = {}
    mes.forEach(e => { const v = e.pro_id ? villes[e.pro_id] : ''; if (v) cnt[v] = (cnt[v] || 0) + 1 })
    const ville = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || null
    return { id: s.id, nom: s.nom, date_d: s.date_d, date_f: s.date_f, etat: (s.date_d && s.date_d > j ? 'a_venir' : 'en_cours') as 'en_cours' | 'a_venir', ville, nb: mes.length }
  })
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
export function jourLong(d?: string | null): string {
  if (!d) return ''
  const p = d.split('-')
  return p.length < 3 ? '' : parseInt(p[2], 10) + ' ' + (MOIS[parseInt(p[1], 10) - 1] || '')
}
export function periodeLongue(a?: string | null, b?: string | null): string {
  const x = jourLong(a), y = jourLong(b)
  return x && y ? x + ' au ' + y : x || y
}
