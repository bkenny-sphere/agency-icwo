import { useDirectory } from '@/api/queries';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Picks a platform user (owner assignment, etc.) from the sphere directory. */
export function UserSelect({
  value,
  onChange,
  placeholder = 'Assign owner…',
}: {
  value: string | null;
  onChange: (userId: string | null) => void;
  placeholder?: string;
}) {
  const { data: users = [] } = useDirectory();
  return (
    <Select
      value={value ?? '__none__'}
      onValueChange={(v) => onChange(v === '__none__' ? null : v)}
    >
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__none__">Unassigned</SelectItem>
        {users.map((u) => (
          <SelectItem key={u.id} value={u.id}>
            {u.firstName} {u.lastName} {u.email ? `· ${u.email}` : ''}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
