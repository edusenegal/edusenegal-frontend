import { request, sessionContext } from '@/api/client';
import { fetchSchoolClasses } from '@/api/context';
import type { ApiGroupType, ApiMessageType, DiscussionGroupResponseDto, GroupMemberDto, MessageResponseDto } from '@/types/api';
import type { MessagingPort } from '@/services/ports';
import type { DiscussionGroup, GroupKind, GroupMember, GroupMessage, MessageKind } from '@/types/domain';

const GROUP_KIND_FROM_API: Record<ApiGroupType, GroupKind> = {
  CLASS_GROUP: 'classe',
  STAFF_DIRECTOR: 'personnel',
  PARENT_TEACHER: 'parents',
  CUSTOM: 'personnalise',
};
const MESSAGE_KIND_TO_API: Record<MessageKind, ApiMessageType> = {
  texte: 'TEXT',
  fichier: 'FILE',
  annonce: 'ANNOUNCEMENT',
};

function fromGroupResponse(dto: DiscussionGroupResponseDto): DiscussionGroup {
  return {
    id: dto.id,
    nom: dto.name,
    type: GROUP_KIND_FROM_API[dto.type] ?? 'personnalise',
    nombreMembres: dto.memberCount,
    nonLus: dto.unreadCount,
    dernierMessageLe: dto.lastMessageAt,
    jeSuisAdmin: dto.admin,
    archive: dto.archived,
    bloque: dto.blocked ?? false,
  };
}

export function fromMessageResponse(dto: MessageResponseDto): GroupMessage {
  const kindFromApi: Record<string, MessageKind> = { TEXT: 'texte', FILE: 'fichier', ANNOUNCEMENT: 'annonce' };
  return {
    id: dto.id,
    auteurId: dto.senderId,
    auteurNom: dto.senderName,
    auteurPhotoUrl: dto.senderPhotoUrl ?? null,
    contenu: dto.content,
    type: kindFromApi[dto.type] ?? 'texte',
    fichierUrl: dto.fileUrl,
    fichierNom: dto.fileName,
    envoyeLe: dto.sentAt,
    luParMoi: dto.readBy.includes(sessionContext().userId),
  };
}

/** Groupes de discussion et messagerie — `messaging-service`, `/api/v1/groups`. */
export function createMessagingApi(): MessagingPort {
  return {
    /**
     * `GET /groups/my?classId=` ne fait pas que lire : côté backend il
     * appelle `ensureClassGroup` qui (re)synchronise l'appartenance du
     * groupe de la classe (élèves + professeur·e) avant de répondre
     * (`MessagingServiceImpl#getUserGroups`), mais renvoie déjà la liste
     * complète des groupes de l'utilisateur, pas seulement celui de la
     * classe. On appelle donc cette route une fois par classe enseignée
     * (best-effort — un échec isolé ne doit pas casser la liste), puis on
     * refait un appel simple sans `classId` pour le résultat final, au cas
     * où la dernière réponse "sync" daterait d'avant la création d'un
     * groupe non lié à une classe enseignée.
     */
    async myGroups(): Promise<DiscussionGroup[]> {
      const { schoolId, userId } = sessionContext();
      let myClassIds: string[] = [];
      try {
        const classes = await fetchSchoolClasses(schoolId);
        myClassIds = classes.filter((c) => c.teacherIds.includes(userId)).map((c) => c.id);
      } catch {
        myClassIds = [];
      }
      await Promise.all(
        myClassIds.map((classId) =>
          request<DiscussionGroupResponseDto[]>('/api/v1/groups/my', { query: { schoolId, classId } }).catch(
            () => undefined,
          ),
        ),
      );
      const data = await request<DiscussionGroupResponseDto[]>('/api/v1/groups/my', { query: { schoolId } });
      // Défensif : un corps vide/objet (repli backend) ne doit pas casser la
      // page messagerie via `.map`.
      const dtos = Array.isArray(data) ? data : [];
      return dtos.map(fromGroupResponse);
    },

    async messages(groupId, page = 0, size = 30): Promise<GroupMessage[]> {
      const dtos = await request<MessageResponseDto[]>(`/api/v1/groups/${encodeURIComponent(groupId)}/messages`, {
        query: { page, size },
      });
      return dtos.map(fromMessageResponse);
    },

    async send(groupId, input): Promise<GroupMessage> {
      const formData = new FormData();
      formData.append('type', MESSAGE_KIND_TO_API[input.type]);
      if (input.contenu) {
        formData.append('content', input.contenu);
      }
      if (input.fichier) {
        formData.append('file', input.fichier);
      }
      const dto = await request<MessageResponseDto>(`/api/v1/groups/${encodeURIComponent(groupId)}/messages`, {
        method: 'POST',
        formData,
      });
      return fromMessageResponse(dto);
    },

    async markRead(groupId): Promise<void> {
      await request<void>(`/api/v1/groups/${encodeURIComponent(groupId)}/messages/read`, { method: 'PUT' });
    },

    async members(groupId): Promise<GroupMember[]> {
      const dtos = await request<GroupMemberDto[]>(`/api/v1/groups/${encodeURIComponent(groupId)}/members`);
      return dtos.map((m) => ({
        userId: m.userId,
        nom: m.name,
        photoUrl: m.photoUrl ?? null,
        admin: m.admin,
        bloque: m.blocked,
      }));
    },

    async blockMember(groupId, userId): Promise<void> {
      await request<void>(
        `/api/v1/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}/block`,
        { method: 'POST' },
      );
    },

    async unblockMember(groupId, userId): Promise<void> {
      await request<void>(
        `/api/v1/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}/block`,
        { method: 'DELETE' },
      );
    },

    async removeMember(groupId, userId): Promise<void> {
      await request<void>(
        `/api/v1/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}`,
        { method: 'DELETE' },
      );
    },
  };
}
