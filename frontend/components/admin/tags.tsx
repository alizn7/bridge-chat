export function RoleTag({ role }: { role: string }) {
  return role === 'ADMIN' ? <span className="chip !bg-selected text-accent">ادمین</span> : <span className="chip">کاربر</span>;
}
export function StateTag({ active }: { active: boolean }) {
  return <span className={`chip ${active ? 'text-good' : ''}`}>{active ? 'فعال' : 'غیرفعال'}</span>;
}
