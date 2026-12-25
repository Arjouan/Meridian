import { currentUser } from '@/lib/read';
import { permissionsOf } from '@/lib/roles';

/** Tells viewers why they see no buttons to add or change anything. */
export async function ViewOnly() {
  const user = await currentUser();
  if (!user || permissionsOf(user.role).edit) return null;
  return (
    <p className="view-only">
      View only. To change records, ask an administrator for editor access.
    </p>
  );
}
