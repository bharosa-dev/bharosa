export async function scheduleLocalReminder(_title: string, _date: Date) {
  console.log('Reminder stub – enable with EAS build later');
  return null;
}
 
export function getUpcomingFromDocs(docs: any[]) {
  const now = new Date();
  const in30 = new Date();
  in30.setDate(now.getDate() + 30);
  return (docs || [])
    .filter((d) => d.expiry_date && new Date(d.expiry_date) <= in30)
    .sort((a, b) => new Date(a.expiry_date).getTime() - new Date(b.expiry_date).getTime());
}
