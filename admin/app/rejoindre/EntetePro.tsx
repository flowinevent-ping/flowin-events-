'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { CHARTE_PRO as C } from '@/lib/charte'

/** « Se connecter » seulement si personne n'est connecte ; sinon « Mon espace » (13/12, audit de recette). */
export default function EntetePro() {
  const [connecte, setConnecte] = useState<boolean | null>(null)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setConnecte(!!data.session), () => setConnecte(false))
  }, [])
  if (connecte === null) return <span style={{ width: 90 }} />
  return connecte
    ? <Link href="/pro" style={{ fontSize: 13, fontWeight: 800, color: C.accent, textDecoration: 'none' }}>Mon espace</Link>
    : <Link href="/pro/connexion?retour=%2Frejoindre" style={{ fontSize: 13, fontWeight: 800, color: C.accent, textDecoration: 'none' }}>Se connecter</Link>
}
