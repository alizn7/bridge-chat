import Avatar, { groupAvatars, personAvatars } from '@/components/Avatar';

export default function EmblemPicker({
  value,
  onChange,
  group = false,
  label,
}: {
  value: string | null;
  onChange: (key: string) => void;
  group?: boolean;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2.5">
      {(group ? groupAvatars : personAvatars).map((key, i) => (
        <button
          key={key}
          type="button"
          aria-label={`${label} ${(i + 1).toLocaleString('fa-IR')}`}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`rounded-full p-0.5 ring-[3px] transition hover:scale-105 ${value === key ? 'ring-coral' : 'ring-transparent'}`}
        >
          <Avatar avatar={key} name="" seed={0} group={group} className="block h-12 w-12" />
        </button>
      ))}
    </div>
  );
}
