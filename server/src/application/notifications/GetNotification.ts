import { NotFoundError } from "../../domain/errors.js";
import type {
  Notification,
  NotificationRepository,
} from "../../domain/notification.js";

/**
 * Load one notification by id.
 */
export class GetNotification {
  constructor(private readonly notifications: NotificationRepository) {}

  async execute(id: string): Promise<Notification> {
    const row = await this.notifications.findById(id);
    if (!row) throw new NotFoundError("Notificación no encontrada");
    return row;
  }
}
