import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { request, sessionContext } from '@/api/client';
import { listenToGroup } from '@/api/realtime';

interface GroupUnreadDto {
  id: string;
  unreadCount?: number;
  archived?: boolean;
}

/**
 * Total des messages non lus (somme des `unreadCount` renvoyés par
 * `GET /api/v1/groups/my`) — alimente le badge de l'onglet « Messagerie » dans
 * la barre latérale, et le tient à jour EN TEMPS RÉEL.
 *
 * - Clé `['groups', 'mine', 'unread-total']` : entrée de cache distincte de
 *   `['groups', 'mine']` (pas de conflit de forme) mais ENFANT de cette clé.
 *   Les pages de messagerie appellent déjà `invalidateQueries(['groups','mine'])`
 *   à chaque lecture / envoi ; par correspondance de préfixe, ce total est donc
 *   invalidé en même temps et retombe dès qu'on lit un fil.
 * - Abonnement STOMP à TOUS les groupes de l'utilisateur : un message entrant
 *   dans n'importe quel groupe invalide `['groups','mine']` -> le badge monte
 *   instantanément, même quand on n'est pas sur la page de messagerie.
 * - `refetchInterval` de 30 s : filet de sécurité (WS coupé / reconnexion).
 */
export function useUnreadMessages(): number {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['groups', 'mine', 'unread-total'],
    queryFn: async (): Promise<GroupUnreadDto[]> => {
      const { schoolId } = sessionContext();
      // On ne présume RIEN de la forme renvoyée : un corps vide (""), null ou
      // un objet (ex. repli 503 de la gateway) ferait planter le `.filter`
      // plus bas — et comme ce hook vit dans la barre latérale, ça casserait
      // tout l'écran. On ramène donc systématiquement à un tableau.
      const data = await request<unknown>('/api/v1/groups/my', { query: { schoolId } });
      return Array.isArray(data) ? (data as GroupUnreadDto[]) : [];
    },
    refetchInterval: 30000,
  });

  const groups = (Array.isArray(query.data) ? query.data : []).filter(
    (g) => !g.archived,
  );
  const ids = groups.map((g) => g.id);
  const idsKey = ids.join(',');

  useEffect(() => {
    if (ids.length === 0) return;
    const unsubscribes = ids.map((id) =>
      listenToGroup(id, {
        onMessage: () => queryClient.invalidateQueries({ queryKey: ['groups', 'mine'] }),
      }),
    );
    return () => unsubscribes.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  return groups.reduce((sum, g) => sum + (g.unreadCount ?? 0), 0);
}
