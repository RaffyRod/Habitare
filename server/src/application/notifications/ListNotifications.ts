import type {
  Notification,
  NotificationRepository,
} from "../../domain/notification.js";

export type ListNotificationsFilter = {
  periodYear?: number;
  periodMonth?: number;
  kind?: Notification["kind"];
  status?: Notification["status"];
};

/**
 * List saved notifications with optional period/kind filters.
 */
export class ListNotifications {
  constructor(private readonly notifications: NotificationRepository) {}

  async execute(filter: ListNotificationsFilter = {}): Promise<Notification[]> {
    let items = await this.notifications.list();
    if (filter.periodYear !== undefined) {
      items = items.filter((n) => n.periodYear === filter.periodYear);
    }
    if (filter.periodMonth !== undefined) {
      items = items.filter((n) => n.periodMonth === filter.periodMonth);
    }
    if (filter.kind) {
      items = items.filter((n) => n.kind === filter.kind);
    }
    if (filter.status) {
      items = items.filter((n) => n.status === filter.status);
    }
    return items.sort((a, b) => {
      const ay = a.periodYear * 12 + a.periodMonth;
      const by = b.periodYear * 12 + b.periodMonth;
      if (by !== ay) return by - ay;
      return b.issueDate.localeCompare(a.issueDate);
    });
  }
}
