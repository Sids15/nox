/**
 * With shared spaces, the app can read teammates' things in spaces it's part of. Personal pages
 * (Tasks, Notes, Ideas, Resources, Inbox, Insights, widgets, reminders) show only your own things —
 * plus shared tasks assigned to you. A row not saved yet has no owner set; it's yours.
 */
export function isMine(row: { user_id: string }, me: string | null): boolean {
  return !row.user_id || row.user_id === me;
}

export function isMyTask(row: { user_id: string; assignee_id?: string | null }, me: string | null): boolean {
  return isMine(row, me) || (!!me && row.assignee_id === me);
}
