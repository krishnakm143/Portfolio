import {post, remove} from "../data/api.js";
import {saved} from "../data/saved.js";
import {useAction} from "../data/useAction.js";
import {Button} from "../ui/Button.jsx";
import {Icon} from "../ui/Icon.jsx";
import {useNotice} from "../ui/Notice.jsx";

export function CameToday({row}) {
  const say = useNotice();
  const mark = useAction(async () => {
    const path = `/api/members/${row.id}/attendance`;
    saved(row.cameToday ? await remove(path) : await post(path));
  }, error => say(error.message));
  return (
    <Button className="came" aria-pressed={row.cameToday} aria-label={`${row.name} came today`} busy={mark.busy} busyText="Came today" onClick={mark.run}>
      {row.cameToday && <Icon name="tick" size={18} />}Came today
    </Button>
  );
}
