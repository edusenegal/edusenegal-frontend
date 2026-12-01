import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useServices } from '@/hooks/useServices';
import styles from './GlobalSearch.module.css';

function norm(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

interface Hit {
  key: string;
  to: string;
  label: string;
  sub?: string;
  group: string;
}

/**
 * Recherche globale de la Topbar : élèves (recherche serveur sur toute l'école),
 * classes, enseignants et personnel (filtrés côté client). Chaque résultat mène
 * à la fiche correspondante.
 */
export function GlobalSearch() {
  const { students, classes, teachers, personnel } = useServices();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const active = debounced.length >= 2;

  const studentsQuery = useQuery({
    queryKey: ['search-students', debounced],
    queryFn: () => students.listPage({ page: 0, size: 6, search: debounced }),
    enabled: active,
  });
  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => classes.list(), enabled: active });
  const teachersQuery = useQuery({ queryKey: ['teachers'], queryFn: () => teachers.list(), enabled: active });
  const personnelQuery = useQuery({ queryKey: ['personnel'], queryFn: () => personnel.list(), enabled: active });

  const groups = useMemo<[string, Hit[]][]>(() => {
    if (!active) return [];
    const n = norm(debounced);
    const hits: Hit[] = [];
    for (const s of studentsQuery.data?.items ?? [])
      hits.push({ key: 'e' + s.id, to: `/eleves/${s.id}`, label: `${s.prenom} ${s.nom}`, sub: s.classe, group: 'Élèves' });
    for (const c of (classesQuery.data ?? []).filter((c) => norm(c.name).includes(n)).slice(0, 5))
      hits.push({ key: 'c' + c.id, to: `/classes/${c.id}`, label: c.name, sub: `${c.effectif}/${c.capacite} élèves`, group: 'Classes' });
    for (const t of (teachersQuery.data ?? []).filter((t) => norm(t.nom).includes(n)).slice(0, 5))
      hits.push({ key: 't' + t.id, to: `/enseignants/${t.id}`, label: t.nom, sub: 'Enseignant', group: 'Enseignants' });
    for (const m of (personnelQuery.data ?? []).filter((m) => norm(`${m.prenom} ${m.nom} ${m.role}`).includes(n)).slice(0, 5))
      hits.push({ key: 'p' + m.id, to: '/personnel', label: `${m.prenom} ${m.nom}`, sub: m.role, group: 'Personnel' });

    const map = new Map<string, Hit[]>();
    for (const h of hits) {
      const arr = map.get(h.group);
      if (arr) arr.push(h);
      else map.set(h.group, [h]);
    }
    return [...map.entries()];
  }, [active, debounced, studentsQuery.data, classesQuery.data, teachersQuery.data, personnelQuery.data]);

  const count = groups.reduce((acc, [, items]) => acc + items.length, 0);
  const loading =
    active && (studentsQuery.isLoading || classesQuery.isLoading || teachersQuery.isLoading || personnelQuery.isLoading);

  function go(to: string) {
    setOpen(false);
    setQ('');
    setDebounced('');
    navigate(to);
  }

  return (
    <div className={styles.wrap} ref={ref}>
      <div className={styles.box}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.2-3.2" />
        </svg>
        <input
          type="search"
          value={q}
          placeholder="Rechercher un élève, une classe, un enseignant…"
          aria-label="Rechercher"
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              (e.target as HTMLInputElement).blur();
            }
          }}
        />
      </div>

      {open && active ? (
        <div className={styles.panel}>
          {loading ? (
            <div className={styles.state}>Recherche…</div>
          ) : count === 0 ? (
            <div className={styles.state}>Aucun résultat pour « {debounced} »</div>
          ) : (
            groups.map(([g, items]) => (
              <div key={g} className={styles.group}>
                <div className={styles.groupLabel}>{g}</div>
                {items.map((h) => (
                  <button key={h.key} type="button" className={styles.item} onClick={() => go(h.to)}>
                    <span className={styles.itemLabel}>{h.label}</span>
                    {h.sub ? <span className={styles.itemSub}>{h.sub}</span> : null}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
