'use client'
import { useState } from 'react'

/* Champ mot de passe avec un bouton « œil » pour afficher ou masquer la saisie
   (décision lot 3 : un seul champ mot de passe, avec œil). Utilisé par la connexion
   Super Admin (GardeSA) et la connexion Pro. */
export default function ChampMotDePasse({ value, onChange, style, onKeyDown, autoComplete = 'current-password', placeholder, required }: {
  value: string
  onChange: (v: string) => void
  style?: React.CSSProperties
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  autoComplete?: string
  placeholder?: string
  required?: boolean
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div style={{ position: 'relative' }}>
      <input
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        required={required}
        onChange={e => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        style={{ ...style, paddingRight: 52 }}
      />
      <button
        type="button"
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        aria-pressed={visible}
        style={{ position: 'absolute', right: 2, top: 0, width: 46, height: 46, border: 'none', background: 'none', cursor: 'pointer', color: '#5a6071', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
  )
}
