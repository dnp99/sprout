export interface NotificationSettings {
  configured: boolean;
  publicKey: string | null;
  groupActivity: boolean;
  weeklyReminder: boolean;
  bankActivity: boolean;
  /** Whether this person can use bank sync, and so has a use for `bankActivity`. */
  bankSync: boolean;
  timeZone: string;
  subscribed: boolean;
}
