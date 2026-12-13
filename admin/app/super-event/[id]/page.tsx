import { supabase } from '@/lib/supabase'
import FicheSuperEvent from './FicheSuperEvent'

export const revalidate = 60

/** Fiche « Découvre le super event » : route stable /super-event/[id] (carte commune, profil, e-mails). */
export default async function Page({ params }: { params: { id: string } }) {
  const se = await supabase.from('super_events').select('id,nom,description,date_d,date_f,logo_url').eq('id', params.id).maybeSingle()
  if (!se.data) {
    return <div style={{ display: 'flex', minHeight: '100dvh', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui', color: '#5a6071', flexDirection: 'column', gap: 12 }}>
      Super event introuvable.<a href="/super-event" style={{ color: '#2746A6', fontWeight: 800 }}>Voir les super events</a></div>
  }
  const ev = await supabase.from('events').select('id,nom,lat,lng,adresse,categorie,horaires,photo_url,couleur,module,gain_immediat,gain_ticket').eq('super_event_id', params.id).neq('status', 'pending').order('nom')
  return <FicheSuperEvent se={se.data} stations={(ev.data ?? []).filter(e => !/^\s*(test|gabarit)/i.test(e.nom || ''))} />
}
