import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PARTNER_TRANSITIONS, PartnerApplicationStatus, canTransition } from '@kheddar/shared';

export interface Application {
  id: string;
  kind: 'MERCHANT' | 'COURIER';
  status: PartnerApplicationStatus;
  payload: Record<string, unknown>;
  history: { from: PartnerApplicationStatus | null; to: PartnerApplicationStatus; actor: string; note?: string; at: string }[];
}

/** Dossiers d'approbation commerçant/livreur. Stockage mémoire en attendant Prisma. */
@Injectable()
export class PartnersService {
  private readonly apps = new Map<string, Application>();

  create(kind: Application['kind'], payload: Record<string, unknown>, actor: string): Application {
    const app: Application = {
      id: randomUUID(), kind, status: 'DRAFT', payload,
      history: [{ from: null, to: 'DRAFT', actor, at: new Date().toISOString() }],
    };
    this.apps.set(app.id, app);
    return app;
  }

  get(id: string): Application {
    const a = this.apps.get(id);
    if (!a) throw new NotFoundException();
    return a;
  }

  list(status?: PartnerApplicationStatus): Application[] {
    return [...this.apps.values()].filter((a) => !status || a.status === status);
  }

  transition(id: string, to: PartnerApplicationStatus, actor: string, note?: string): Application {
    const a = this.get(id);
    if (!canTransition(PARTNER_TRANSITIONS, a.status, to)) {
      throw new BadRequestException(`Transition interdite : ${a.status} -> ${to}`);
    }
    if ((to === 'NEEDS_CORRECTION' || to === 'REJECTED') && !note) {
      throw new BadRequestException('Un motif est obligatoire');
    }
    a.history.push({ from: a.status, to, actor, note, at: new Date().toISOString() });
    a.status = to;
    return a;
  }
}
