import {
  aiSummaryStatuses,
  deliveryStatuses,
  devicePlatforms,
  genders,
  locationQualities,
  notificationChannels,
  reportEventTypes,
  reportStatuses,
  reportUrgencies,
  userRoles,
  userStatuses,
} from "@fkdm/shared";
import { pgEnum } from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", userRoles);
export const userStatus = pgEnum("user_status", userStatuses);
export const gender = pgEnum("gender", genders);

export const reportStatus = pgEnum("report_status", reportStatuses);
export const reportUrgency = pgEnum("report_urgency", reportUrgencies);
export const locationQuality = pgEnum("location_quality", locationQualities);
export const reportEventType = pgEnum("report_event_type", reportEventTypes);

export const notificationChannel = pgEnum("notification_channel", notificationChannels);
export const deliveryStatus = pgEnum("delivery_status", deliveryStatuses);
export const aiSummaryStatus = pgEnum("ai_summary_status", aiSummaryStatuses);
export const devicePlatform = pgEnum("device_platform", devicePlatforms);
