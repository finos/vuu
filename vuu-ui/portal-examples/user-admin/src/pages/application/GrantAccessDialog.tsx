import {
  Button,
  Dialog,
  DialogActions,
  DialogCloseButton,
  DialogContent,
  DialogHeader,
  Tag,
  Text,
} from "@salt-ds/core";
import { useNotifications } from "@vuu-ui/vuu-notifications";
import { useCallback, useMemo, useState } from "react";
import { AppAvatar } from "../../components/admin-ui/AdminUi";
import {
  CHANGE_STATUS,
  UserAccessPicker,
} from "../../components/user-access-picker/UserAccessPicker";
import {
  accessGroups,
  grantsAccess,
  leastPrivilegedGroup,
  type Memberships,
  type PendingGroups,
  pendingGroupOperations,
  pendingGroupsFor,
  setGroupsFor,
  undoGroupsFor,
  userChange,
} from "../../data/admin-plans";
import {
  describeFailure,
  runOperations,
  useAdminRpc,
} from "../../data/admin-rpc";
import type { ApplicationDetails } from "../../data/applications";
import {
  type UserSummary,
  useApplicationUserList,
  useUserSearch,
  userName,
} from "../../data/useApplicationUsers";

const classBase = "vuuAdminApplication";

export interface GrantAccessDialogProps {
  entry: ApplicationDetails;
  memberships: Memberships;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

const GrantAccessContent = ({
  entry,
  memberships,
  onClose,
}: {
  entry: ApplicationDetails;
  memberships: Memberships;
  onClose: () => void;
}) => {
  const rpc = useAdminRpc();
  const { showNotification } = useNotifications();
  const withAccess = useApplicationUserList(entry);
  const everyone = useUserSearch("");
  // Users added to, or removed from, those who already have access.
  const [added, setAdded] = useState<ReadonlyMap<string, UserSummary>>(
    new Map(),
  );
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState<PendingGroups>(new Map());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const users = useMemo(() => {
    const byId = new Map<string, UserSummary>();
    for (const user of [
      ...everyone.users,
      ...withAccess.users,
      ...added.values(),
    ])
      byId.set(user.userId, user);
    return [...byId.values()];
  }, [added, everyone.users, withAccess.users]);
  const enabledUsers = useMemo(
    () => [
      ...withAccess.users.filter(
        ({ userId }) => !removed.has(userId) && !added.has(userId),
      ),
      ...added.values(),
    ],
    [added, removed, withAccess.users],
  );

  const groupsOf = useCallback(
    (userId: string) => pendingGroupsFor(userId, pending, memberships),
    [memberships, pending],
  );
  const changeOf = useCallback(
    (userId: string) => userChange(entry, userId, pending, memberships),
    [entry, memberships, pending],
  );
  const operations = useMemo(
    () =>
      pendingGroupOperations(
        entry,
        users.filter(({ userId }) => pending.has(userId)),
        pending,
        memberships,
      ),
    [entry, memberships, pending, users],
  );
  const counts = (["new", "updated", "revoked"] as const)
    .map((change) => ({
      change,
      count: [...pending.keys()].filter((id) => changeOf(id) === change).length,
    }))
    .filter(({ count }) => count > 0);
  // Users this dialog adds or changes must end up with access.
  const withoutAccess = enabledUsers.filter(
    ({ userId }) =>
      (added.has(userId) || pending.has(userId)) &&
      !grantsAccess(entry, groupsOf(userId)),
  );

  const add = useCallback(
    (user: UserSummary) => {
      if (removed.has(user.userId)) {
        setRemoved(new Set([...removed].filter((id) => id !== user.userId)));
        setPending(undoGroupsFor(user.userId, pending));
        return;
      }
      setAdded(new Map(added).set(user.userId, user));
      const group = leastPrivilegedGroup(entry);
      setPending(
        setGroupsFor(
          user.userId,
          group ? [group.groupId] : [],
          pending,
          memberships,
        ),
      );
    },
    [added, entry, memberships, pending, removed],
  );

  const remove = useCallback(
    (user: UserSummary) => {
      if (added.has(user.userId)) {
        const next = new Map(added);
        next.delete(user.userId);
        setAdded(next);
        setPending(undoGroupsFor(user.userId, pending));
        return;
      }
      setRemoved(new Set(removed).add(user.userId));
      setPending(setGroupsFor(user.userId, [], pending, memberships));
    },
    [added, memberships, pending, removed],
  );

  const changeGroups = useCallback(
    (user: UserSummary, groupIds: string[]) =>
      setPending(setGroupsFor(user.userId, groupIds, pending, memberships)),
    [memberships, pending],
  );

  const save = async () => {
    setSaving(true);
    const result = await runOperations(rpc, operations);
    setSaving(false);
    if (result.failed) {
      setError(describeFailure(result));
      return;
    }
    showNotification({
      type: "toast",
      status: "success",
      header: "Users saved",
      content: `${counts
        .map(
          ({ change, count }) =>
            `${count} ${CHANGE_STATUS[change].label.toLowerCase()}`,
        )
        .join(", ")} for ${entry.application.title}.`,
    });
    onClose();
  };

  const loadError = withAccess.error ?? everyone.error;

  return (
    <>
      <DialogHeader
        description="Add users from the lower list. Choose each enabled user's groups, which set their roles. Changes are kept until you save."
        header={
          <span className={`${classBase}-dialogTitle`}>
            <AppAvatar application={entry.application} size={1.25} />
            Manage users of {entry.application.title}
          </span>
        }
      />
      <DialogContent className={`${classBase}-grant`}>
        {accessGroups(entry).length === 0 ? (
          <p role="alert">
            {entry.application.title} has no group that grants access. Create
            one on the Groups &amp; roles tab first.
          </p>
        ) : null}
        {loadError ? <p role="alert">{loadError}</p> : null}
        {withAccess.loading || everyone.loading ? (
          <Text role="status" color="secondary">
            Loading users...
          </Text>
        ) : null}
        <UserAccessPicker
          changeOf={changeOf}
          disabled={saving}
          enabledUsers={enabledUsers}
          entry={entry}
          groupsOf={groupsOf}
          onAdd={add}
          onGroupsChange={changeGroups}
          onRemove={remove}
          users={users}
        />
        {error ? <p role="alert">{error}</p> : null}
      </DialogContent>
      <DialogActions>
        <span className={`${classBase}-grantSummary`} aria-live="polite">
          {withoutAccess.length > 0 ? (
            <Text color="error">
              Choose a group that grants access for{" "}
              {withoutAccess.map(userName).join(", ")}.
            </Text>
          ) : counts.length > 0 ? (
            counts.map(({ change, count }) => (
              <Tag category={CHANGE_STATUS[change].category} key={change}>
                {count} {CHANGE_STATUS[change].label.toLowerCase()}
              </Tag>
            ))
          ) : (
            <Text color="secondary">No changes yet.</Text>
          )}
        </span>
        <Button disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button
          disabled={
            saving || operations.length === 0 || withoutAccess.length > 0
          }
          onClick={() => void save()}
          sentiment="accented"
        >
          {saving ? "Saving..." : "Save changes"}
        </Button>
      </DialogActions>
      <DialogCloseButton onClick={onClose} />
    </>
  );
};

/** Adds users to the application or changes the groups of existing ones. */
export const GrantAccessDialog = ({
  entry,
  memberships,
  onOpenChange,
  open,
}: GrantAccessDialogProps) => (
  <Dialog
    className={`${classBase}-grantDialog`}
    onOpenChange={onOpenChange}
    open={open}
    size="large"
  >
    {open ? (
      <GrantAccessContent
        entry={entry}
        memberships={memberships}
        onClose={() => onOpenChange(false)}
      />
    ) : null}
  </Dialog>
);
