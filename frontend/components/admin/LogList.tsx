import { dayLabel, dateTime, time } from '@/lib/format';
import { describeLog } from '@/lib/logs';
import type { LogEntry } from '@/lib/types';

export default function LogList({ logs, showIp = false }: { logs: LogEntry[]; showIp?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {logs.map((log) => {
        const { icon: Icon, tag, text, alert } = describeLog(log);
        const today = dayLabel(log.createdAt) === 'امروز';
        return (
          <li key={log.id} className="flex items-center gap-3 py-3.5 sm:gap-4">
            <span className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-2xl ${alert ? 'bg-selected text-accent' : 'bg-field'}`}>
              <Icon size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">
                {log.user?.displayName || log.user?.username || <bdi>{String(log.meta.username ?? 'ناشناس')}</bdi>}
              </p>
              <p className="text-sm leading-6 text-muted [overflow-wrap:anywhere]">
                {text}
                {showIp && log.ip !== 'unknown' && (
                  <>
                    {' '}
                    <bdi className="text-xs opacity-80" dir="ltr">
                      ({log.ip.replace('::ffff:', '')})
                    </bdi>
                  </>
                )}
              </p>
            </div>
            <span className={`chip max-sm:hidden ${alert ? '!bg-selected text-accent' : ''}`}>{tag}</span>
            <time dateTime={log.createdAt} title={dateTime(log.createdAt)} className="shrink-0 text-sm text-muted">
              {today ? time(log.createdAt) : dayLabel(log.createdAt)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
