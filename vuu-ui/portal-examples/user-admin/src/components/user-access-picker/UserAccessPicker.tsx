import { Avatar, Button, ComboBox, Option, Tag, Text } from "@salt-ds/core";
import { applyHighlighting } from "@vuu-ui/vuu-table";
import {
  Icon,
  IconButton,
  type ItemDescriptor,
  ItemPicker,
  type ItemPickerProps,
} from "@vuu-ui/vuu-ui-controls";
import cx from "clsx";
import {
  type ChangeEvent,
  type ComponentProps,
  createContext,
  type MouseEventHandler,
  type SyntheticEvent,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  grantsAccess,
  groupDisplayName,
  roleLabel,
  rolesGrantedBy,
  type UserChange,
} from "../../data/admin-plans";
import type { ApplicationDetails } from "../../data/applications";
import { type UserSummary, userName } from "../../data/useApplicationUsers";

import "./UserAccessPicker.css";

const classBase = "vuuUserAccessPicker";

type SelectedListItemProps = ComponentProps<
  NonNullable<ItemPickerProps["SelectedListItem"]>
>;
type AvailableListItemProps = ComponentProps<
  NonNullable<ItemPickerProps["AvailableListItem"]>
>;

export const CHANGE_STATUS: Record<
  Exclude<UserChange, "unchanged">,
  { category: number; label: string }
> = {
  new: { category: 1, label: "Granted" },
  revoked: { category: 7, label: "Revoked" },
  updated: { category: 3, label: "Updated" },
};

interface UserAccessContextValue {
  changeOf: (userId: string) => UserChange;
  disabled: boolean;
  entry: ApplicationDetails;
  groupsOf: (userId: string) => ReadonlySet<string>;
  onGroupsChange: (user: UserSummary, groupIds: string[]) => void;
  users: ReadonlyMap<string, UserSummary>;
}

const UserAccessContext = createContext<UserAccessContextValue | null>(null);

const useUserAccess = (userId: string) => {
  const context = useContext(UserAccessContext);
  if (!context) {
    throw Error("[UserAccessPicker] list item rendered outside the picker");
  }
  const user = context.users.get(userId);
  if (!user) throw Error(`[UserAccessPicker] no user '${userId}'`);
  return { ...context, user };
};

const UserLabel = ({
  searchPattern,
  user,
}: {
  searchPattern: Lowercase<string>;
  user: UserSummary;
}) => (
  <span className={`${classBase}-user`}>
    <Avatar aria-hidden name={userName(user)} size={1} />
    <span className="vuuAdminUi-stack">
      <strong>{applyHighlighting(userName(user), searchPattern)}</strong>
      <Text color="secondary" styleAs="label">
        {applyHighlighting(
          [user.username, user.email].filter(Boolean).join(" · "),
          searchPattern,
        )}
      </Text>
    </span>
  </span>
);

const StatusTag = ({ change }: { change: UserChange }) =>
  change === "unchanged" ? null : (
    <Tag
      category={CHANGE_STATUS[change].category}
      className={`${classBase}-status`}
    >
      {CHANGE_STATUS[change].label}
    </Tag>
  );

const stopOptionEvent = (event: SyntheticEvent) => event.stopPropagation();

/** The groups, and so the application roles, of one enabled user. */
const GroupsComboBox = ({ user }: { user: UserSummary }) => {
  const { disabled, entry, groupsOf, onGroupsChange } = useUserAccess(
    user.userId,
  );
  const [text, setText] = useState("");
  const prefix = entry.application.groupPrefix;
  const groupIds = groupsOf(user.userId);
  const selected = entry.groups
    .filter(({ groupId }) => groupIds.has(groupId))
    .map(({ groupId }) => groupId);
  const names = useMemo(
    () =>
      new Map(
        entry.groups.map(({ groupId, groupName }) => [
          groupId,
          groupDisplayName(groupName, prefix),
        ]),
      ),
    [entry.groups, prefix],
  );
  const roles = rolesGrantedBy(entry, groupIds).map((role) =>
    roleLabel(entry, role),
  );

  return (
    // The list option must not see clicks and keys meant for the combo box.
    <span
      className={`${classBase}-groups`}
      onClick={stopOptionEvent}
      onKeyDown={stopOptionEvent}
      onMouseDown={stopOptionEvent}
      onPointerDown={stopOptionEvent}
    >
      <ComboBox<string>
        bordered
        disabled={disabled}
        inputProps={{ "aria-label": `Groups of ${userName(user)}` }}
        multiselect
        onChange={(event: ChangeEvent<HTMLInputElement>) =>
          setText(event.target.value)
        }
        onSelectionChange={(_event: SyntheticEvent, groupIds: string[]) => {
          setText("");
          onGroupsChange(user, groupIds);
        }}
        placeholder="Choose groups"
        selected={selected}
        truncate
        value={text}
        valueToString={(groupId) => names.get(groupId) ?? groupId}
      >
        {entry.groups.map((group) => (
          <Option key={group.groupId} value={group.groupId}>
            <span className="vuuAdminUi-stack">
              {names.get(group.groupId)}
              <Text color="secondary" styleAs="label">
                {group.hasAccessRole
                  ? rolesGrantedBy(entry, [group.groupId])
                      .map((role) => roleLabel(entry, role))
                      .join(", ") || "Access only"
                  : "No access role"}
              </Text>
            </span>
          </Option>
        ))}
      </ComboBox>
      {grantsAccess(entry, groupIds) ? (
        <Text color="secondary" styleAs="label">
          {roles.length > 0 ? `Roles: ${roles.join(", ")}` : "Access only"}
        </Text>
      ) : (
        <Text color="error" styleAs="label">
          Choose a group that grants access.
        </Text>
      )}
    </span>
  );
};

const EnabledUserItem = ({
  className,
  index: _index,
  item,
  onRemove,
  searchPattern = "",
  ...optionProps
}: SelectedListItemProps) => {
  const { changeOf, disabled, user } = useUserAccess(item.name);
  const handleRemove = useCallback<MouseEventHandler<HTMLButtonElement>>(
    (event) => {
      event.stopPropagation();
      onRemove(event);
    },
    [onRemove],
  );
  return (
    <Option
      {...optionProps}
      className={cx(className, `${classBase}-item`, `${classBase}-enabled`)}
      data-name={item.name}
    >
      <UserLabel searchPattern={searchPattern} user={user} />
      <StatusTag change={changeOf(user.userId)} />
      <IconButton
        aria-label={`Remove ${userName(user)}`}
        appearance="transparent"
        className={`${classBase}-remove`}
        data-embedded
        disabled={disabled}
        icon="cross"
        onClick={handleRemove}
        size={16}
      />
      <GroupsComboBox user={user} />
    </Option>
  );
};

const AvailableUserItem = ({
  className,
  index: _index,
  item,
  onAdd,
  searchPattern = "",
  disabled: disabledProp,
  ...optionProps
}: AvailableListItemProps) => {
  const { changeOf, disabled, user } = useUserAccess(item.name);
  return (
    <Option
      {...optionProps}
      className={cx(className, `${classBase}-item`, `${classBase}-available`)}
      data-name={item.name}
    >
      <UserLabel searchPattern={searchPattern} user={user} />
      <StatusTag change={changeOf(user.userId)} />
      <Button
        aria-label={`Add ${userName(user)}`}
        appearance="bordered"
        className={`${classBase}-add`}
        disabled={disabled || disabledProp}
        onClick={onAdd}
        sentiment="neutral"
      >
        Add
        <Icon name="plus" />
      </Button>
    </Option>
  );
};

/** Name first, so the picker's search and sort work on it. */
const toItem = (user: UserSummary): ItemDescriptor => ({
  label: [userName(user), user.username, user.email].join(" "),
  name: user.userId,
});

export interface UserAccessPickerProps {
  changeOf: (userId: string) => UserChange;
  disabled?: boolean;
  /** Users who can open the application once saved. */
  enabledUsers: readonly UserSummary[];
  entry: ApplicationDetails;
  groupsOf: (userId: string) => ReadonlySet<string>;
  onAdd: (user: UserSummary) => void;
  onGroupsChange: (user: UserSummary, groupIds: string[]) => void;
  onRemove: (user: UserSummary) => void;
  /** Every user that can be listed, enabled or not. */
  users: readonly UserSummary[];
}

/**
 * Enabled users of an application, in name order, each with a combo box of
 * their groups, above the users who can be added.
 */
export const UserAccessPicker = ({
  changeOf,
  disabled = false,
  enabledUsers,
  entry,
  groupsOf,
  onAdd,
  onGroupsChange,
  onRemove,
  users,
}: UserAccessPickerProps) => {
  const userMap = useMemo(
    () => new Map(users.map((user) => [user.userId, user])),
    [users],
  );
  const allItems = useMemo(() => users.map(toItem), [users]);
  const selectedItems = useMemo(
    () =>
      [...enabledUsers]
        .sort((left, right) => userName(left).localeCompare(userName(right)))
        .map(toItem),
    [enabledUsers],
  );

  const handleSelectedItemsChange = useCallback(
    (items: readonly ItemDescriptor[]) => {
      const before = new Set(selectedItems.map(({ name }) => name));
      const after = new Set(items.map(({ name }) => name));
      for (const userId of after) {
        const user = userMap.get(userId);
        if (user && !before.has(userId)) onAdd(user);
      }
      for (const userId of before) {
        const user = userMap.get(userId);
        if (user && !after.has(userId)) onRemove(user);
      }
    },
    [onAdd, onRemove, selectedItems, userMap],
  );

  const context = useMemo(
    () => ({
      changeOf,
      disabled,
      entry,
      groupsOf,
      onGroupsChange,
      users: userMap,
    }),
    [changeOf, disabled, entry, groupsOf, onGroupsChange, userMap],
  );
  const availableCount = allItems.length - selectedItems.length;

  return (
    <UserAccessContext.Provider value={context}>
      <ItemPicker
        AvailableListItem={AvailableUserItem}
        allItems={allItems}
        aria-label="Users"
        availableItemsHeading={`Add users (${availableCount.toLocaleString()})`}
        className={classBase}
        itemTypeName="user"
        onSelectedItemsChange={handleSelectedItemsChange}
        SelectedListItem={EnabledUserItem}
        selectedItems={selectedItems}
        selectedItemsHeading={`Enabled users (${selectedItems.length.toLocaleString()})`}
      />
    </UserAccessContext.Provider>
  );
};
